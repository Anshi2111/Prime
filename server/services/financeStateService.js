const { getDatabase } = require('../database/init');
const FinancialUtils = require('../utils/financial');
const logger = require('../utils/logger');

/**
 * ──────────────────────── FINANCE STATE SERVICE ────────────────────────
 * 
 * This service provides the single source of truth for all financial calculations.
 * It ensures consistency across all API endpoints and prevents duplicate calculations.
 * 
 * CRITICAL RULES:
 * 1. All percentage budgets are converted to absolute INR amounts immediately
 * 2. All calculations use normalized data from this service
 * 3. No component should perform independent financial calculations
 * 4. All derived values are computed once and cached
 */

class FinanceStateService {
  constructor() {
    this.cache = new Map();
    this.cacheTimeout = 5 * 60 * 1000; // 5 minutes
  }

  /**
   * ──────────────────────── GET COMPLETE FINANCE STATE ────────────────────────
   * Returns the complete normalized financial state for a user
   */
  async getFinanceState(userId) {
    const cacheKey = `finance_state_${userId}`;
    const cached = this.cache.get(cacheKey);
    
    if (cached && (Date.now() - cached.timestamp) < this.cacheTimeout) {
      return cached.data;
    }

    try {
      const db = getDatabase();
      
      // Fetch all financial data in parallel
      const [user, categories, fixedExpenses, transactions] = await Promise.all([
        this.getUserData(db, userId),
        this.getCategoriesData(db, userId),
        this.getFixedExpensesData(db, userId),
        this.getTransactionsData(db, userId)
      ]);

      // Calculate normalized state
      const financeState = this.calculateFinanceState({
        userId,
        monthlyIncome: user.monthly_salary || 0,
        categories,
        fixedExpenses,
        transactions
      });

      // Cache the result
      this.cache.set(cacheKey, {
        data: financeState,
        timestamp: Date.now()
      });

      logger.info('Finance state calculated successfully', {
        userId,
        totalAllocated: financeState.totalAllocated,
        totalSpent: financeState.totalSpent,
        budgetUtilization: financeState.budgetUtilization
      });

      return financeState;

    } catch (error) {
      logger.error('Failed to calculate finance state', {
        userId,
        error: error.message
      });
      throw error;
    }
  }

  /**
   * ──────────────────────── CALCULATE FINANCE STATE ────────────────────────
   * Core calculation engine that normalizes all financial data
   * 
   * CRITICAL RULES:
   * - totalCategories = fixedCount + variableCount
   * - totalAllocated = sum(all category allocated amounts)
   * - totalAllocated MUST equal monthlyIncome
   * - Initial state: totalSpent = 0, categorySpent = 0, remaining = allocated
   * - Fixed expenses are NOT auto-spent
   * - Analytics show: Spent vs Left based on allocated, not income
   */
  calculateFinanceState({ userId, monthlyIncome, categories, fixedExpenses, transactions }) {
    // STEP 1: Normalize variable categories with absolute amounts
    const normalizedCategories = categories.map(category => {
      let allocatedAmount;
      
      if (category.allocation_type === 'percentage') {
        // Convert percentage to absolute INR amount
        allocatedAmount = FinancialUtils.multiplyMoney(monthlyIncome, category.allocation_percentage / 100);
      } else {
        // Keep fixed amount as is
        allocatedAmount = FinancialUtils.roundCurrency(category.fixed_amount || 0);
      }
      
      // Calculate spent amount for this category from transactions
      const spentAmount = transactions
        .filter(txn => txn.category_id === category.id && txn.status === 'user-confirmed')
        .reduce((sum, txn) => sum + FinancialUtils.roundCurrency(txn.amount), 0);
      
      // Calculate remaining amount (allocated - spent)
      const remainingAmount = allocatedAmount - spentAmount;
      
      return {
        id: category.id,
        name: category.name,
        allocatedAmount,
        spentAmount,
        remainingAmount,
        type: 'variable',
        allocation_type: category.allocation_type,
        allocation_percentage: category.allocation_percentage,
        fixed_amount: category.fixed_amount,
        color: category.color,
        created_at: category.created_at,
        updated_at: category.updated_at
      };
    });

    // STEP 2: Normalize fixed expenses (these are categories too, but type='fixed')
    const normalizedFixedExpenses = fixedExpenses.map(expense => ({
      id: expense.id,
      name: expense.category_name,
      allocatedAmount: FinancialUtils.roundCurrency(expense.amount || 0),
      spentAmount: 0, // Fixed expenses are NOT auto-spent
      remainingAmount: FinancialUtils.roundCurrency(expense.amount || 0), // remaining = allocated initially
      type: 'fixed',
      description: expense.description,
      created_at: expense.created_at,
      updated_at: expense.updated_at
    }));

    // STEP 3: Calculate totals according to rules
    const totalFixedAllocated = normalizedFixedExpenses.reduce((sum, exp) => sum + exp.allocatedAmount, 0);
    const totalVariableAllocated = normalizedCategories.reduce((sum, cat) => sum + cat.allocatedAmount, 0);
    
    // RULE: totalAllocated = sum(all category allocated amounts)
    const totalAllocated = totalFixedAllocated + totalVariableAllocated;
    
    // RULE: totalSpent = sum of actual spending (only variable categories can be spent)
    const totalSpent = normalizedCategories.reduce((sum, cat) => sum + cat.spentAmount, 0);
    
    // RULE: remainingBalance = monthlyIncome - totalSpent (NOT totalAllocated - totalSpent)
    const remainingBalance = monthlyIncome - totalSpent;
    
    // RULE: budgetRemaining = (fixed + variable budgets) - totalSpent
    const budgetRemaining = totalAllocated - totalSpent;
    
    // RULE: unallocatedBalance = monthlyIncome - totalAllocated (should be 0 if properly allocated)
    const unallocatedBalance = monthlyIncome - totalAllocated;

    // STEP 4: Time-based calculations (for analytics)
    const timeBasedSpending = this.calculateTimeBasedSpending(transactions);
    
    // STEP 5: Weekly safe spend calculation
    const weeklySafeSpend = this.calculateWeeklySafeSpend(totalVariableAllocated);
    
    // STEP 6: Status calculations
    const isOverBudget = totalSpent > totalVariableAllocated;
    const hasNegativeBalances = normalizedCategories.some(cat => cat.remainingAmount < 0);
    const budgetUtilization = totalVariableAllocated > 0 ? 
      Math.round((totalSpent / totalVariableAllocated) * 100) : 0;

    // STEP 7: Validation checks
    const validationErrors = this.validateFinanceState({
      monthlyIncome,
      totalAllocated,
      categories: normalizedCategories,
      fixedExpenses: normalizedFixedExpenses
    });

    // STEP 8: Combine all categories (fixed + variable) for unified access
    const allCategories = [
      ...normalizedFixedExpenses,
      ...normalizedCategories
    ];

    return {
      userId,
      monthlyIncome: FinancialUtils.roundCurrency(monthlyIncome),
      
      // Normalized data
      categories: normalizedCategories, // Variable categories only
      fixedExpenses: normalizedFixedExpenses, // Fixed categories only
      allCategories, // Combined for unified access
      transactions: transactions.map(txn => ({
        ...txn,
        amount: FinancialUtils.roundCurrency(txn.amount)
      })),
      
      // Core totals (following the rules)
      totalCategories: normalizedFixedExpenses.length + normalizedCategories.length,
      totalAllocated: FinancialUtils.roundCurrency(totalAllocated),
      totalSpent: FinancialUtils.roundCurrency(totalSpent),
      remainingBalance: FinancialUtils.roundCurrency(remainingBalance), // monthlyIncome - totalSpent
      budgetRemaining: FinancialUtils.roundCurrency(budgetRemaining), // totalAllocated - totalSpent
      unallocatedBalance: FinancialUtils.roundCurrency(unallocatedBalance),
      
      // Time-based spending (for analytics)
      ...timeBasedSpending,
      weeklySafeSpend: FinancialUtils.roundCurrency(weeklySafeSpend),
      
      // Status flags
      isOverBudget,
      hasNegativeBalances,
      budgetUtilization,
      
      // Validation
      validationErrors,
      isValid: validationErrors.length === 0,
      
      // Metadata
      lastCalculated: new Date().toISOString(),
      calculationVersion: '2.0.0'
    };
  }

  /**
   * ──────────────────────── TIME-BASED SPENDING CALCULATIONS ────────────────────────
   */
  calculateTimeBasedSpending(transactions) {
    const now = new Date();
    const startOfWeek = new Date(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay());
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const startOfYear = new Date(now.getFullYear(), 0, 1);
    
    const confirmedTransactions = transactions.filter(txn => txn.status === 'user-confirmed');
    
    const weeklySpent = confirmedTransactions
      .filter(txn => new Date(txn.created_at) >= startOfWeek)
      .reduce((sum, txn) => sum + FinancialUtils.roundCurrency(txn.amount), 0);
    
    const monthlySpent = confirmedTransactions
      .filter(txn => new Date(txn.created_at) >= startOfMonth)
      .reduce((sum, txn) => sum + FinancialUtils.roundCurrency(txn.amount), 0);
    
    const yearlySpent = confirmedTransactions
      .filter(txn => new Date(txn.created_at) >= startOfYear)
      .reduce((sum, txn) => sum + FinancialUtils.roundCurrency(txn.amount), 0);

    return {
      weeklySpent: FinancialUtils.roundCurrency(weeklySpent),
      monthlySpent: FinancialUtils.roundCurrency(monthlySpent),
      yearlySpent: FinancialUtils.roundCurrency(yearlySpent)
    };
  }

  /**
   * ──────────────────────── WEEKLY SAFE SPEND CALCULATION ────────────────────────
   */
  calculateWeeklySafeSpend(totalVariableAllocated) {
    const now = new Date();
    const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    const weeksInMonth = Math.ceil(daysInMonth / 7);
    
    return totalVariableAllocated > 0 ? Math.round(totalVariableAllocated / weeksInMonth) : 0;
  }

  /**
   * ──────────────────────── VALIDATION RULES ────────────────────────
   * Enforce the critical finance rules
   */
  validateFinanceState({ monthlyIncome, totalAllocated, categories, fixedExpenses }) {
    const errors = [];

    // RULE 1: totalAllocated MUST equal monthlyIncome
    if (Math.abs(totalAllocated - monthlyIncome) > 0.01) { // Allow 1 cent tolerance for rounding
      errors.push({
        type: 'ALLOCATION_MISMATCH',
        message: `Total allocated (₹${totalAllocated}) must equal monthly income (₹${monthlyIncome})`,
        severity: 'error',
        expected: monthlyIncome,
        actual: totalAllocated,
        difference: totalAllocated - monthlyIncome
      });
    }

    // RULE 2: No category should have negative allocated amount
    [...categories, ...fixedExpenses].forEach(category => {
      if (category.allocatedAmount < 0) {
        errors.push({
          type: 'NEGATIVE_ALLOCATION',
          message: `Category "${category.name}" has negative allocation: ₹${category.allocatedAmount}`,
          severity: 'error',
          categoryId: category.id,
          categoryName: category.name
        });
      }
    });

    // RULE 3: Monthly income should be positive
    if (monthlyIncome <= 0) {
      errors.push({
        type: 'INVALID_INCOME',
        message: `Monthly income must be positive: ₹${monthlyIncome}`,
        severity: 'error'
      });
    }

    // RULE 4: Fixed expenses should not be zero (warning only)
    fixedExpenses.forEach(expense => {
      if (expense.allocatedAmount <= 0) {
        errors.push({
          type: 'INVALID_FIXED_EXPENSE',
          message: `Fixed expense "${expense.name}" has invalid amount: ₹${expense.allocatedAmount}`,
          severity: 'warning',
          categoryId: expense.id,
          categoryName: expense.name
        });
      }
    });

    return errors;
  }

  /**
   * ──────────────────────── PAYMENT VALIDATION ────────────────────────
   */
  async validatePayment(userId, categoryId, amount) {
    const financeState = await this.getFinanceState(userId);
    const category = financeState.categories.find(cat => cat.id === categoryId);
    
    if (!category) {
      return {
        isValid: false,
        error: 'CATEGORY_NOT_FOUND',
        message: 'Category not found'
      };
    }

    if (category.remainingAmount < amount) {
      return {
        isValid: false,
        error: 'INSUFFICIENT_BUDGET',
        message: `Insufficient budget. Available: ₹${category.remainingAmount}, Required: ₹${amount}`,
        availableAmount: category.remainingAmount,
        requestedAmount: amount
      };
    }

    return {
      isValid: true,
      category,
      availableAmount: category.remainingAmount,
      requestedAmount: amount
    };
  }

  /**
   * ──────────────────────── ANALYTICS DATA GENERATION ────────────────────────
   * Generate analytics based on categories.spent and categories.remaining (not income)
   */
  async getAnalyticsData(userId, period = 'monthly') {
    const financeState = await this.getFinanceState(userId);
    
    // Filter transactions by period
    const now = new Date();
    let startDate;
    
    switch (period) {
      case 'weekly':
        startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay());
        break;
      case 'yearly':
        startDate = new Date(now.getFullYear(), 0, 1);
        break;
      default: // monthly
        startDate = new Date(now.getFullYear(), now.getMonth(), 1);
    }
    
    const periodTransactions = financeState.transactions.filter(txn => 
      new Date(txn.created_at) >= startDate && txn.status === 'user-confirmed'
    );
    
    // ANALYTICS RULE: Show Spent vs Left based on allocated, not income
    const categoryAnalytics = financeState.allCategories.map(category => {
      const categoryTransactions = periodTransactions.filter(txn => txn.category_id === category.id);
      const periodSpent = categoryTransactions.reduce((sum, txn) => sum + txn.amount, 0);
      
      return {
        id: category.id,
        name: category.name,
        type: category.type,
        allocated: category.allocatedAmount, // Show allocated amount
        spent: category.type === 'fixed' ? 0 : category.spentAmount, // Fixed expenses are not spent
        remaining: category.remainingAmount, // Show remaining from allocated
        periodSpent, // Spending in this specific period
        utilization: category.allocatedAmount > 0 ? (category.spentAmount / category.allocatedAmount) * 100 : 0,
        transactionCount: categoryTransactions.length,
        color: category.color,
        isOverspent: category.spentAmount > category.allocatedAmount
      };
    });

    // Separate fixed and variable for different analytics views
    const fixedAnalytics = categoryAnalytics.filter(cat => cat.type === 'fixed');
    const variableAnalytics = categoryAnalytics.filter(cat => cat.type === 'variable');

    return {
      period,
      startDate: startDate.toISOString(),
      endDate: now.toISOString(),
      
      // Core metrics based on allocated amounts, not income
      totalAllocated: financeState.totalAllocated,
      totalSpent: financeState.totalSpent,
      remainingBalance: financeState.remainingBalance, // monthlyIncome - totalSpent
      budgetRemaining: financeState.budgetRemaining, // totalAllocated - totalSpent
      totalTransactions: periodTransactions.length,
      
      // Category breakdown (spent vs left from allocated)
      categoryAnalytics,
      fixedAnalytics,
      variableAnalytics,
      
      // Overall metrics
      budgetUtilization: financeState.budgetUtilization,
      isOverBudget: financeState.isOverBudget,
      unallocatedBalance: financeState.unallocatedBalance,
      
      // Time-based metrics
      weeklySafeSpend: financeState.weeklySafeSpend,
      
      // Raw data for charts (filtered by period)
      transactions: periodTransactions,
      monthlyIncome: financeState.monthlyIncome,
      
      // Validation status
      isValid: financeState.isValid,
      validationErrors: financeState.validationErrors
    };
  }

  /**
   * ──────────────────────── CACHE MANAGEMENT ────────────────────────
   */
  invalidateCache(userId) {
    const cacheKey = `finance_state_${userId}`;
    this.cache.delete(cacheKey);
    logger.info('Finance state cache invalidated', { userId });
  }

  clearAllCache() {
    this.cache.clear();
    logger.info('All finance state cache cleared');
  }

  /**
   * ──────────────────────── DATABASE HELPERS ────────────────────────
   */
  async getUserData(db, userId) {
    return new Promise((resolve, reject) => {
      db.get('SELECT monthly_salary FROM users WHERE id = ?', [userId], (err, user) => {
        if (err) reject(err);
        else resolve(user || { monthly_salary: 0 });
      });
    });
  }

  async getCategoriesData(db, userId) {
    return new Promise((resolve, reject) => {
      db.all('SELECT * FROM categories WHERE user_id = ? ORDER BY created_at ASC', [userId], (err, categories) => {
        if (err) reject(err);
        else resolve(categories || []);
      });
    });
  }

  async getFixedExpensesData(db, userId) {
    return new Promise((resolve, reject) => {
      db.all('SELECT * FROM fixed_expenses WHERE user_id = ? AND is_active = 1 ORDER BY created_at ASC', [userId], (err, expenses) => {
        if (err) reject(err);
        else resolve(expenses || []);
      });
    });
  }

  async getTransactionsData(db, userId) {
    return new Promise((resolve, reject) => {
      db.all('SELECT * FROM transactions WHERE user_id = ? ORDER BY created_at DESC', [userId], (err, transactions) => {
        if (err) reject(err);
        else resolve(transactions || []);
      });
    });
  }
}

module.exports = new FinanceStateService();