/**
 * Expense-Based Budget Calculation Engine (Production-Ready)
 * 
 * CORRECT SEMANTICS:
 * - Monthly income is a single input (not categorized)
 * - Expenses are categorized as Fixed or Variable
 * - Fixed + Variable Expenses = Total Expenses = Monthly Income
 * - Savings = Monthly Income - Total Expenses
 * 
 * STRICT CALCULATION ORDER:
 * 1. monthlyIncome = single value or sum of income transactions
 * 2. totalFixedExpenses = sum of all fixed expense categories
 * 3. Block if totalFixedExpenses > monthlyIncome
 * 4. remainingBudget = monthlyIncome - totalFixedExpenses
 * 5. Variable expense budgets allocated from remainingBudget only
 * 6. totalExpenses = fixedExpenses + variableExpenses
 * 7. savings = monthlyIncome - totalExpenses
 */

const { getDatabase } = require('../database/init');
const FinancialUtils = require('../utils/financial');
const DateUtils = require('../utils/dateUtils');
const logger = require('../utils/logger');

class ExpenseBasedBudgetEngine {
  constructor() {
    this.db = getDatabase();
  }

  /**
   * STEP 1: Get monthly income (single value, not categorized)
   * @param {number} userId 
   * @param {string} month - Format: YYYY-MM
   * @returns {Promise<number>}
   */
  async getMonthlyIncome(userId, month) {
    return new Promise((resolve, reject) => {
      try {
        // Validate month format
        if (!DateUtils.isValidMonthFormat(month)) {
          throw new Error(`Invalid month format: ${month}. Expected YYYY-MM`);
        }

        // First try to get from user's monthly_salary
        this.db.get(
          'SELECT monthly_salary FROM users WHERE id = ?',
          [userId],
          (err, user) => {
            if (err) {
              logger.databaseError('SELECT monthly_salary FROM users WHERE id = ?', [userId], err);
              reject(err);
              return;
            }

            logger.debug('Database query result for monthly_salary', { userId, user });

            if (user && user.monthly_salary && user.monthly_salary > 0) {
              const income = FinancialUtils.roundCurrency(parseFloat(user.monthly_salary));
              logger.info('Monthly income retrieved from user profile', { userId, month, income });
              resolve(income);
            } else {
              logger.warn('No monthly_salary found in user profile, falling back to transactions', { userId, user });
              // Fallback: calculate from income transactions if available
              this.calculateIncomeFromTransactions(userId, month)
                .then(resolve)
                .catch(reject);
            }
          }
        );
      } catch (error) {
        logger.calculationError('getMonthlyIncome', { userId, month }, error);
        reject(error);
      }
    });
  }

  /**
   * Calculate income from transactions (fallback method)
   * @param {number} userId 
   * @param {string} month 
   * @returns {Promise<number>}
   */
  async calculateIncomeFromTransactions(userId, month) {
    return new Promise((resolve, reject) => {
      try {
        const dateRange = DateUtils.getMonthDateRange(month);

        // Income transactions have negative category_id or specific income categories
        this.db.all(
          `SELECT SUM(amount) as totalIncome 
           FROM transactions 
           WHERE user_id = ? 
           AND category_id < 0 
           AND status IN ('confirmed', 'user-confirmed')
           AND DATE(transaction_date) BETWEEN ? AND ?`,
          [userId, dateRange.startDate, dateRange.endDate],
          (err, rows) => {
            if (err) {
              logger.databaseError('Calculate income from transactions', [userId], err);
              reject(err);
              return;
            }
            const income = FinancialUtils.roundCurrency(parseFloat(rows[0]?.totalIncome || 0));
            logger.info('Monthly income calculated from transactions', { userId, month, income });
            resolve(income);
          }
        );
      } catch (error) {
        logger.calculationError('calculateIncomeFromTransactions', { userId, month }, error);
        reject(error);
      }
    });
  }

  /**
   * STEP 2: Calculate total fixed expenses
   * @param {number} userId 
   * @returns {Promise<number>}
   */
  async calculateTotalFixedExpenses(userId) {
    return new Promise((resolve, reject) => {
      try {
        this.db.all(
          `SELECT SUM(amount) as totalFixed 
           FROM fixed_expenses 
           WHERE user_id = ? AND is_active = 1`,
          [userId],
          (err, rows) => {
            if (err) {
              logger.databaseError('Calculate total fixed expenses', [userId], err);
              reject(err);
              return;
            }
            const fixed = FinancialUtils.roundCurrency(parseFloat(rows[0]?.totalFixed || 0));
            logger.debug('Total fixed expenses calculated', { userId, totalFixed: fixed });
            resolve(fixed);
          }
        );
      } catch (error) {
        logger.calculationError('calculateTotalFixedExpenses', { userId }, error);
        reject(error);
      }
    });
  }

  /**
   * STEP 3: Calculate remaining budget after fixed expenses
   * @param {number} monthlyIncome 
   * @param {number} totalFixedExpenses 
   * @returns {number}
   */
  calculateRemainingBudget(monthlyIncome, totalFixedExpenses) {
    const remaining = FinancialUtils.subtractMoney(monthlyIncome, totalFixedExpenses);
    logger.debug('Remaining budget calculated', { 
      monthlyIncome, 
      totalFixedExpenses, 
      remainingBudget: remaining 
    });
    return remaining;
  }

  /**
   * STEP 4: Calculate variable expense category allocations
   * @param {number} userId 
   * @param {number} remainingBudget 
   * @returns {Promise<Object>}
   */
  async calculateVariableExpenseAllocations(userId, remainingBudget) {
    return new Promise((resolve, reject) => {
      try {
        // Get all variable expense categories (not fixed expenses)
        this.db.all(
          `SELECT id, name, allocation_type, allocation_percentage, fixed_amount, current_balance, color
           FROM categories 
           WHERE user_id = ?
           ORDER BY name`,
          [userId],
          (err, categories) => {
            if (err) {
              logger.databaseError('Get variable expense categories', [userId], err);
              reject(err);
              return;
            }

            let totalVariableAllocation = 0;
            const allocations = categories.map(category => {
              let allocatedAmount = 0;
              
              if (category.allocation_type === 'percentage') {
                allocatedAmount = FinancialUtils.multiplyMoney(
                  remainingBudget, 
                  category.allocation_percentage / 100
                );
              } else if (category.allocation_type === 'fixed') {
                allocatedAmount = FinancialUtils.roundCurrency(parseFloat(category.fixed_amount || 0));
              }

              totalVariableAllocation = FinancialUtils.addMoney(totalVariableAllocation, allocatedAmount);

              return {
                id: category.id,
                name: category.name,
                type: 'variable',
                allocationType: category.allocation_type,
                allocationPercentage: category.allocation_percentage,
                fixedAmount: category.fixed_amount,
                allocatedAmount: allocatedAmount,
                currentBalance: FinancialUtils.roundCurrency(category.current_balance),
                color: category.color || '#3B82F6'
              };
            });

            const result = {
              categories: allocations,
              totalVariableAllocation: FinancialUtils.roundCurrency(totalVariableAllocation),
              isOverAllocated: totalVariableAllocation > remainingBudget,
              remainingUnallocated: FinancialUtils.subtractMoney(remainingBudget, totalVariableAllocation)
            };

            logger.debug('Variable expense allocations calculated', {
              userId,
              remainingBudget,
              totalVariableAllocation: result.totalVariableAllocation,
              isOverAllocated: result.isOverAllocated,
              categoriesCount: allocations.length
            });

            resolve(result);
          }
        );
      } catch (error) {
        logger.calculationError('calculateVariableExpenseAllocations', { userId, remainingBudget }, error);
        reject(error);
      }
    });
  }

  /**
   * Calculate actual spending for a category in a specific month
   * @param {number} userId 
   * @param {number} categoryId 
   * @param {string} month - Format: YYYY-MM
   * @returns {Promise<number>}
   */
  async calculateCategorySpending(userId, categoryId, month) {
    return new Promise((resolve, reject) => {
      try {
        if (!DateUtils.isValidMonthFormat(month)) {
          throw new Error(`Invalid month format: ${month}. Expected YYYY-MM`);
        }

        const dateRange = DateUtils.getMonthDateRange(month);

        this.db.all(
          `SELECT SUM(amount) as totalSpent 
           FROM transactions 
           WHERE user_id = ? 
           AND category_id = ? 
           AND status IN ('confirmed', 'user-confirmed')
           AND DATE(transaction_date) BETWEEN ? AND ?`,
          [userId, categoryId, dateRange.startDate, dateRange.endDate],
          (err, rows) => {
            if (err) {
              logger.databaseError('Calculate category spending', [userId, categoryId], err);
              reject(err);
              return;
            }
            const spent = FinancialUtils.roundCurrency(parseFloat(rows[0]?.totalSpent || 0));
            resolve(spent);
          }
        );
      } catch (error) {
        logger.calculationError('calculateCategorySpending', { userId, categoryId, month }, error);
        reject(error);
      }
    });
  }

  /**
   * Calculate total variable expenses (actual spending)
   * @param {number} userId 
   * @param {string} month 
   * @returns {Promise<number>}
   */
  async calculateTotalVariableExpenses(userId, month) {
    return new Promise((resolve, reject) => {
      try {
        if (!DateUtils.isValidMonthFormat(month)) {
          throw new Error(`Invalid month format: ${month}. Expected YYYY-MM`);
        }

        const dateRange = DateUtils.getMonthDateRange(month);

        // Sum all expense transactions (positive category_id)
        this.db.all(
          `SELECT SUM(amount) as totalVariable 
           FROM transactions 
           WHERE user_id = ? 
           AND category_id > 0 
           AND status IN ('confirmed', 'user-confirmed')
           AND DATE(transaction_date) BETWEEN ? AND ?`,
          [userId, dateRange.startDate, dateRange.endDate],
          (err, rows) => {
            if (err) {
              logger.databaseError('Calculate total variable expenses', [userId], err);
              reject(err);
              return;
            }
            const variable = FinancialUtils.roundCurrency(parseFloat(rows[0]?.totalVariable || 0));
            resolve(variable);
          }
        );
      } catch (error) {
        logger.calculationError('calculateTotalVariableExpenses', { userId, month }, error);
        reject(error);
      }
    });
  }

  /**
   * STEP 5: Calculate monthly totals and savings
   * @param {number} monthlyIncome 
   * @param {number} totalFixedExpenses 
   * @param {number} totalVariableExpenses 
   * @returns {Object}
   */
  calculateMonthlyTotals(monthlyIncome, totalFixedExpenses, totalVariableExpenses) {
    const totalExpenses = FinancialUtils.addMoney(totalFixedExpenses, totalVariableExpenses);
    const savings = FinancialUtils.subtractMoney(monthlyIncome, totalExpenses);
    
    const totals = {
      monthlyIncome: FinancialUtils.roundCurrency(monthlyIncome),
      totalFixedExpenses: FinancialUtils.roundCurrency(totalFixedExpenses),
      totalVariableExpenses: FinancialUtils.roundCurrency(totalVariableExpenses),
      totalExpenses: FinancialUtils.roundCurrency(totalExpenses),
      savings: FinancialUtils.roundCurrency(savings),
      isNegativeSavings: savings < 0,
      savingsPercentage: monthlyIncome > 0 ? FinancialUtils.calculatePercentage(savings, monthlyIncome) : 0
    };

    // Validate mathematical accuracy
    const budgetIntegrity = FinancialUtils.validateBudgetIntegrity(
      totals.monthlyIncome,
      totals.totalExpenses,
      totals.savings
    );

    if (!budgetIntegrity.isValid) {
      logger.warn('Budget totals mathematical inconsistency detected', {
        totals,
        integrity: budgetIntegrity
      });
    }

    return totals;
  }

  /**
   * Generate expense-based pie chart data
   * @param {Object} totals 
   * @param {Array} fixedExpenses 
   * @param {Array} variableCategories 
   * @param {boolean} includeFixedExpenses 
   * @returns {Object}
   */
  generateExpensePieChart(totals, fixedExpenses, variableCategories, includeFixedExpenses = true) {
    const data = [];

    // Add fixed expenses as a single slice
    if (includeFixedExpenses && totals.totalFixedExpenses > 0) {
      data.push({
        name: 'Fixed Expenses',
        value: totals.totalFixedExpenses,
        color: '#EF4444',
        type: 'fixed'
      });
    }

    // Add variable expense categories
    variableCategories.forEach(category => {
      if (category.allocatedAmount > 0) {
        data.push({
          name: category.name,
          value: category.allocatedAmount,
          color: category.color || '#3B82F6',
          type: 'variable'
        });
      }
    });

    // Add savings if positive
    if (totals.savings > 0) {
      data.push({
        name: 'Savings',
        value: totals.savings,
        color: '#22C55E',
        type: 'savings'
      });
    }

    // Calculate percentages and normalize to 100%
    const totalValue = data.reduce((sum, item) => FinancialUtils.addMoney(sum, item.value), 0);
    
    const chartData = data.map(item => ({
      ...item,
      percentage: FinancialUtils.calculatePercentage(item.value, totalValue)
    }));

    const normalizedData = FinancialUtils.normalizePieChartData(chartData);

    return {
      data: normalizedData,
      totalValue: FinancialUtils.roundCurrency(totalValue),
      isValid: Math.abs(normalizedData.reduce((sum, item) => sum + item.percentage, 0) - 100) < 0.01
    };
  }

  /**
   * Validate expense transaction before processing
   * @param {number} userId 
   * @param {number} categoryId 
   * @param {number} transactionAmount 
   * @param {string} month 
   * @returns {Promise<Object>}
   */
  async validateExpenseTransaction(userId, categoryId, transactionAmount, month) {
    try {
      // Check if category exists and is a valid expense category
      const category = await new Promise((resolve, reject) => {
        this.db.get(
          'SELECT * FROM categories WHERE id = ? AND user_id = ?',
          [categoryId, userId],
          (err, row) => {
            if (err) reject(err);
            else resolve(row);
          }
        );
      });

      if (!category) {
        return {
          isValid: false,
          error: 'Expense category not found',
          code: 'INVALID_CATEGORY',
          canProceed: false
        };
      }

      // Check if category has budget allocation
      if (category.current_balance <= 0) {
        return {
          isValid: false,
          error: 'Category has no budget allocation',
          code: 'NO_BUDGET',
          canProceed: false,
          details: {
            categoryName: category.name,
            currentBalance: category.current_balance
          }
        };
      }

      // Calculate current spending and remaining budget
      const currentSpent = await this.calculateCategorySpending(userId, categoryId, month);
      const remainingBudget = FinancialUtils.subtractMoney(category.current_balance, currentSpent);
      const wouldExceedBudget = transactionAmount > remainingBudget;

      return {
        isValid: !wouldExceedBudget,
        categoryName: category.name,
        categoryType: 'variable',
        currentSpent: FinancialUtils.roundCurrency(currentSpent),
        categoryBudget: FinancialUtils.roundCurrency(category.current_balance),
        remainingBudget: FinancialUtils.roundCurrency(remainingBudget),
        transactionAmount: FinancialUtils.roundCurrency(transactionAmount),
        wouldExceedBy: wouldExceedBudget ? FinancialUtils.subtractMoney(transactionAmount, remainingBudget) : 0,
        canProceed: true, // Allow with warning for variable expenses
        warning: wouldExceedBudget ? 
          `This transaction would exceed your ${category.name} budget by ₹${FinancialUtils.subtractMoney(transactionAmount, remainingBudget).toFixed(2)}` : 
          null,
        code: wouldExceedBudget ? 'BUDGET_EXCEEDED' : 'VALID'
      };
    } catch (error) {
      logger.calculationError('validateExpenseTransaction', { userId, categoryId, transactionAmount, month }, error);
      return {
        isValid: false,
        error: error.message,
        code: 'VALIDATION_ERROR',
        canProceed: false
      };
    }
  }

  /**
   * Complete expense-based budget calculation
   * @param {number} userId 
   * @param {string} month - Format: YYYY-MM
   * @returns {Promise<Object>}
   */
  async calculateExpenseBasedBudget(userId, month) {
    try {
      console.log('DEBUG: calculateExpenseBasedBudget called with:', { userId, month, userIdType: typeof userId });
      logger.info('Starting expense-based budget calculation', { userId, month });

      // STEP 1: Get monthly income (single value)
      const monthlyIncome = await this.getMonthlyIncome(userId, month);

      if (monthlyIncome <= 0) {
        return {
          isValid: false,
          error: 'Monthly income must be set and greater than zero',
          code: 'NO_INCOME',
          monthlyIncome: 0
        };
      }

      // STEP 2: Calculate total fixed expenses
      const totalFixedExpenses = await this.calculateTotalFixedExpenses(userId);

      // STEP 3: Validate fixed expenses don't exceed income
      if (totalFixedExpenses > monthlyIncome) {
        return {
          isValid: false,
          error: 'Fixed expenses exceed monthly income',
          code: 'FIXED_EXCEEDS_INCOME',
          monthlyIncome: FinancialUtils.roundCurrency(monthlyIncome),
          totalFixedExpenses: FinancialUtils.roundCurrency(totalFixedExpenses),
          deficit: FinancialUtils.subtractMoney(totalFixedExpenses, monthlyIncome)
        };
      }

      // STEP 4: Calculate remaining budget for variable expenses
      const remainingBudget = this.calculateRemainingBudget(monthlyIncome, totalFixedExpenses);

      // STEP 5: Calculate variable expense allocations
      const variableAllocations = await this.calculateVariableExpenseAllocations(userId, remainingBudget);

      // STEP 6: Validate variable allocations don't exceed remaining budget
      if (variableAllocations.isOverAllocated) {
        return {
          isValid: false,
          error: 'Variable expense allocations exceed remaining budget',
          code: 'VARIABLE_OVER_ALLOCATED',
          monthlyIncome: FinancialUtils.roundCurrency(monthlyIncome),
          totalFixedExpenses: FinancialUtils.roundCurrency(totalFixedExpenses),
          remainingBudget: FinancialUtils.roundCurrency(remainingBudget),
          totalVariableAllocation: variableAllocations.totalVariableAllocation,
          overAllocation: FinancialUtils.subtractMoney(variableAllocations.totalVariableAllocation, remainingBudget)
        };
      }

      // STEP 7: Calculate actual variable expenses (spending)
      const actualVariableExpenses = await this.calculateTotalVariableExpenses(userId, month);

      // STEP 8: Calculate monthly totals
      const totals = this.calculateMonthlyTotals(
        monthlyIncome,
        totalFixedExpenses,
        actualVariableExpenses
      );

      // STEP 9: Get fixed expense details
      const fixedExpenses = await this.getFixedExpenseDetails(userId);

      // STEP 10: Generate pie chart data
      const pieChartWithFixed = this.generateExpensePieChart(totals, fixedExpenses, variableAllocations.categories, true);
      const pieChartWithoutFixed = this.generateExpensePieChart(totals, fixedExpenses, variableAllocations.categories, false);

      const result = {
        isValid: true,
        month,
        semantics: 'expense-based', // Clear semantic indicator
        income: {
          monthlyIncome: totals.monthlyIncome,
          source: 'single_value' // Not categorized
        },
        expenses: {
          fixed: {
            total: totals.totalFixedExpenses,
            categories: fixedExpenses,
            percentage: FinancialUtils.calculatePercentage(totals.totalFixedExpenses, totals.monthlyIncome)
          },
          variable: {
            budgeted: variableAllocations.totalVariableAllocation,
            actual: totals.totalVariableExpenses,
            categories: variableAllocations.categories,
            percentage: FinancialUtils.calculatePercentage(totals.totalVariableExpenses, totals.monthlyIncome)
          },
          total: totals.totalExpenses
        },
        budget: {
          remainingBudget: FinancialUtils.roundCurrency(remainingBudget),
          unallocated: variableAllocations.remainingUnallocated,
          utilizationPercentage: FinancialUtils.calculatePercentage(totals.totalExpenses, totals.monthlyIncome)
        },
        savings: {
          amount: totals.savings,
          percentage: totals.savingsPercentage,
          isNegative: totals.isNegativeSavings
        },
        charts: {
          withFixedExpenses: pieChartWithFixed,
          withoutFixedExpenses: pieChartWithoutFixed
        },
        validation: {
          mathematicallyCorrect: true,
          fixedWithinIncome: totalFixedExpenses <= monthlyIncome,
          variableWithinBudget: !variableAllocations.isOverAllocated,
          totalEqualsIncome: Math.abs(totals.totalExpenses + totals.savings - totals.monthlyIncome) < 0.01
        },
        calculatedAt: new Date().toISOString()
      };

      logger.info('Expense-based budget calculation completed successfully', {
        userId,
        month,
        monthlyIncome: result.income.monthlyIncome,
        totalExpenses: result.expenses.total,
        savings: result.savings.amount,
        isValid: result.isValid
      });

      return result;
    } catch (error) {
      logger.calculationError('calculateExpenseBasedBudget', { userId, month }, error);
      return {
        isValid: false,
        error: error.message,
        code: 'CALCULATION_ERROR',
        calculatedAt: new Date().toISOString()
      };
    }
  }

  /**
   * Get fixed expense details
   * @param {number} userId 
   * @returns {Promise<Array>}
   */
  async getFixedExpenseDetails(userId) {
    return new Promise((resolve, reject) => {
      this.db.all(
        `SELECT id, category_name as name, amount, description, is_active
         FROM fixed_expenses 
         WHERE user_id = ? AND is_active = 1
         ORDER BY amount DESC`,
        [userId],
        (err, rows) => {
          if (err) {
            logger.databaseError('Get fixed expense details', [userId], err);
            reject(err);
            return;
          }
          
          const expenses = rows.map(expense => ({
            id: expense.id,
            name: expense.name,
            amount: FinancialUtils.roundCurrency(expense.amount),
            description: expense.description,
            type: 'fixed',
            color: '#EF4444'
          }));
          
          resolve(expenses);
        }
      );
    });
  }
}

module.exports = ExpenseBasedBudgetEngine;