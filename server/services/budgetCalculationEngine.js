/**
 * Deterministic Budget Calculation Engine
 * 
 * This service handles ALL budget calculations with strict mathematical accuracy.
 * NO AI is involved in any calculations - only pure JavaScript math.
 * 
 * Calculation Order (STRICT):
 * 1. monthlyIncome = sum(all income transactions for selected month)
 * 2. totalFixedExpenses = sum(all fixed expense categories)
 * 3. remainingBudget = monthlyIncome - totalFixedExpenses
 * 4. Allocate variable category budgets from remainingBudget only
 */

const { getDatabase } = require('../database/init');
const FinancialUtils = require('../utils/financial');
const DateUtils = require('../utils/dateUtils');
const logger = require('../utils/logger');

class BudgetCalculationEngine {
  constructor() {
    this.db = getDatabase();
  }

  /**
   * STEP 1: Calculate actual monthly income from transactions
   * @param {number} userId 
   * @param {string} month - Format: YYYY-MM
   * @returns {Promise<number>}
   */
  async calculateMonthlyIncome(userId, month) {
    return new Promise((resolve, reject) => {
      try {
        // Validate month format
        if (!DateUtils.isValidMonthFormat(month)) {
          throw new Error(`Invalid month format: ${month}. Expected YYYY-MM`);
        }

        const dateRange = DateUtils.getMonthDateRange(month);

        this.db.all(
          `SELECT SUM(amount) as totalIncome 
           FROM transactions 
           WHERE user_id = ? 
           AND category_id < 0 
           AND status = 'confirmed'
           AND DATE(transaction_date) BETWEEN ? AND ?`,
          [userId, dateRange.startDate, dateRange.endDate],
          (err, rows) => {
            if (err) {
              logger.databaseError(
                'SELECT SUM(amount) FROM transactions WHERE user_id = ? AND category_id < 0',
                [userId],
                err
              );
              reject(err);
              return;
            }
            const income = FinancialUtils.roundCurrency(parseFloat(rows[0]?.totalIncome || 0));
            resolve(income);
          }
        );
      } catch (error) {
        logger.calculationError('calculateMonthlyIncome', { userId, month }, error);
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
              logger.databaseError(
                'SELECT SUM(amount) FROM fixed_expenses WHERE user_id = ? AND is_active = 1',
                [userId],
                err
              );
              reject(err);
              return;
            }
            const fixed = FinancialUtils.roundCurrency(parseFloat(rows[0]?.totalFixed || 0));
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
    return FinancialUtils.subtractMoney(monthlyIncome, totalFixedExpenses);
  }

  /**
   * STEP 4: Calculate variable category allocations
   * @param {number} userId 
   * @param {number} remainingBudget 
   * @returns {Promise<Object>}
   */
  async calculateVariableCategoryAllocations(userId, remainingBudget) {
    return new Promise((resolve, reject) => {
      try {
        this.db.all(
          `SELECT id, name, allocation_type, allocation_percentage, fixed_amount, current_balance
           FROM categories 
           WHERE user_id = ?`,
          [userId],
          (err, categories) => {
            if (err) {
              logger.databaseError(
                'SELECT * FROM categories WHERE user_id = ?',
                [userId],
                err
              );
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
                allocationType: category.allocation_type,
                allocationPercentage: category.allocation_percentage,
                fixedAmount: category.fixed_amount,
                allocatedAmount: allocatedAmount,
                currentBalance: FinancialUtils.roundCurrency(category.current_balance)
              };
            });

            resolve({
              categories: allocations,
              totalVariableAllocation,
              isOverAllocated: totalVariableAllocation > remainingBudget
            });
          }
        );
      } catch (error) {
        logger.calculationError('calculateVariableCategoryAllocations', { userId, remainingBudget }, error);
        reject(error);
      }
    });
  }

  /**
   * Calculate category spending for a specific month
   * @param {number} userId 
   * @param {number} categoryId 
   * @param {string} month - Format: YYYY-MM
   * @returns {Promise<number>}
   */
  async calculateCategorySpent(userId, categoryId, month) {
    return new Promise((resolve, reject) => {
      try {
        // Validate month format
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
              logger.databaseError(
                'SELECT SUM(amount) FROM transactions WHERE user_id = ? AND category_id = ?',
                [userId, categoryId],
                err
              );
              reject(err);
              return;
            }
            const spent = FinancialUtils.roundCurrency(parseFloat(rows[0]?.totalSpent || 0));
            resolve(spent);
          }
        );
      } catch (error) {
        logger.calculationError('calculateCategorySpent', { userId, categoryId, month }, error);
        reject(error);
      }
    });
  }

  /**
   * Calculate monthly totals and savings
   * @param {number} monthlyIncome 
   * @param {number} totalFixedExpenses 
   * @param {number} totalVariableExpenses 
   * @returns {Object}
   */
  calculateMonthlyTotals(monthlyIncome, totalFixedExpenses, totalVariableExpenses) {
    const totalExpenses = FinancialUtils.addMoney(totalFixedExpenses, totalVariableExpenses);
    const savings = FinancialUtils.subtractMoney(monthlyIncome, totalExpenses);
    
    return {
      monthlyIncome: FinancialUtils.roundCurrency(monthlyIncome),
      totalFixedExpenses: FinancialUtils.roundCurrency(totalFixedExpenses),
      totalVariableExpenses: FinancialUtils.roundCurrency(totalVariableExpenses),
      totalExpenses: FinancialUtils.roundCurrency(totalExpenses),
      savings: FinancialUtils.roundCurrency(savings),
      isNegativeSavings: savings < 0,
      savingsPercentage: monthlyIncome > 0 ? FinancialUtils.calculatePercentage(savings, monthlyIncome) : 0
    };
  }

  /**
   * Calculate month-to-month comparison for categories
   * @param {number} userId 
   * @param {string} currentMonth - Format: YYYY-MM
   * @param {string} previousMonth - Format: YYYY-MM
   * @returns {Promise<Array>}
   */
  async calculateMonthToMonthComparison(userId, currentMonth, previousMonth) {
    return new Promise(async (resolve, reject) => {
      try {
        this.db.all(
          `SELECT id, name FROM categories WHERE user_id = ?`,
          [userId],
          async (err, categories) => {
            if (err) {
              reject(err);
              return;
            }

            const comparisons = [];
            
            for (const category of categories) {
              const currentSpent = await this.calculateCategorySpent(userId, category.id, currentMonth);
              const previousSpent = await this.calculateCategorySpent(userId, category.id, previousMonth);
              
              const delta = currentSpent - previousSpent;
              const percentageChange = previousSpent > 0 ? (delta / previousSpent) * 100 : null;
              
              comparisons.push({
                categoryId: category.id,
                categoryName: category.name,
                currentMonth: currentSpent,
                previousMonth: previousSpent,
                delta: delta,
                percentageChange: percentageChange,
                isNewSpending: previousSpent === 0 && currentSpent > 0,
                trend: delta > 0 ? 'increased' : delta < 0 ? 'decreased' : 'unchanged'
              });
            }

            resolve(comparisons);
          }
        );
      } catch (error) {
        reject(error);
      }
    });
  }

  /**
   * Generate pie chart data that always sums to 100%
   * @param {Object} totals 
   * @param {Array} categories 
   * @param {boolean} includeFixedExpenses 
   * @returns {Object}
   */
  generatePieChartData(totals, categories, includeFixedExpenses = true) {
    const data = [];
    let totalForChart = 0;

    if (includeFixedExpenses && totals.totalFixedExpenses > 0) {
      data.push({
        name: 'Fixed Expenses',
        value: totals.totalFixedExpenses,
        color: '#EF4444'
      });
      totalForChart = FinancialUtils.addMoney(totalForChart, totals.totalFixedExpenses);
    }

    // Add variable categories
    categories.forEach(category => {
      if (category.allocatedAmount > 0) {
        data.push({
          name: category.name,
          value: category.allocatedAmount,
          color: category.color || '#3B82F6'
        });
        totalForChart = FinancialUtils.addMoney(totalForChart, category.allocatedAmount);
      }
    });

    // Add savings if positive
    if (totals.savings > 0) {
      data.push({
        name: 'Savings',
        value: totals.savings,
        color: '#22C55E'
      });
      totalForChart = FinancialUtils.addMoney(totalForChart, totals.savings);
    }

    // Calculate percentages using FinancialUtils
    const chartData = data.map(item => ({
      ...item,
      percentage: FinancialUtils.calculatePercentage(item.value, totalForChart)
    }));

    // Normalize to ensure exactly 100%
    const normalizedData = FinancialUtils.normalizePieChartData(chartData);

    return {
      data: normalizedData,
      totalValue: FinancialUtils.roundCurrency(totalForChart),
      isValid: Math.abs(normalizedData.reduce((sum, item) => sum + item.percentage, 0) - 100) < 0.01
    };
  }

  /**
   * Validate transaction against category budget
   * @param {number} userId 
   * @param {number} categoryId 
   * @param {number} transactionAmount 
   * @param {string} month 
   * @returns {Promise<Object>}
   */
  async validateTransaction(userId, categoryId, transactionAmount, month) {
    try {
      // Get category details
      const category = await new Promise((resolve, reject) => {
        this.db.get(
          `SELECT * FROM categories WHERE id = ? AND user_id = ?`,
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
          error: 'Category not found',
          canProceed: false
        };
      }

      // Calculate current spending for the month
      const currentSpent = await this.calculateCategorySpent(userId, categoryId, month);
      const remainingBudget = category.current_balance - currentSpent;
      const wouldExceedBudget = transactionAmount > remainingBudget;

      return {
        isValid: !wouldExceedBudget,
        categoryName: category.name,
        currentSpent,
        categoryBudget: category.current_balance,
        remainingBudget,
        transactionAmount,
        wouldExceedBy: wouldExceedBudget ? transactionAmount - remainingBudget : 0,
        canProceed: true, // Allow with warning
        warning: wouldExceedBudget ? `This transaction would exceed your ${category.name} budget by ₹${(transactionAmount - remainingBudget).toFixed(2)}` : null
      };
    } catch (error) {
      return {
        isValid: false,
        error: error.message,
        canProceed: false
      };
    }
  }

  /**
   * Complete budget calculation for a user and month
   * @param {number} userId 
   * @param {string} month - Format: YYYY-MM
   * @returns {Promise<Object>}
   */
  async calculateCompleteBudget(userId, month) {
    try {
      // STEP 1: Calculate monthly income
      const monthlyIncome = await this.calculateMonthlyIncome(userId, month);

      // STEP 2: Calculate total fixed expenses
      const totalFixedExpenses = await this.calculateTotalFixedExpenses(userId);

      // STEP 3: Calculate remaining budget
      const remainingBudget = this.calculateRemainingBudget(monthlyIncome, totalFixedExpenses);

      // Validation: Fixed expenses cannot exceed income
      if (totalFixedExpenses > monthlyIncome) {
        return {
          isValid: false,
          error: 'Fixed expenses exceed monthly income',
          monthlyIncome,
          totalFixedExpenses,
          deficit: totalFixedExpenses - monthlyIncome
        };
      }

      // STEP 4: Calculate variable category allocations
      const variableAllocations = await this.calculateVariableCategoryAllocations(userId, remainingBudget);

      // Validation: Variable allocations cannot exceed remaining budget
      if (variableAllocations.isOverAllocated) {
        return {
          isValid: false,
          error: 'Variable category allocations exceed remaining budget',
          monthlyIncome,
          totalFixedExpenses,
          remainingBudget,
          totalVariableAllocation: variableAllocations.totalVariableAllocation,
          overAllocation: variableAllocations.totalVariableAllocation - remainingBudget
        };
      }

      // Calculate monthly totals
      const totals = this.calculateMonthlyTotals(
        monthlyIncome,
        totalFixedExpenses,
        variableAllocations.totalVariableAllocation
      );

      // Generate pie chart data
      const pieChartWithFixed = this.generatePieChartData(totals, variableAllocations.categories, true);
      const pieChartWithoutFixed = this.generatePieChartData(totals, variableAllocations.categories, false);

      return {
        isValid: true,
        month,
        income: {
          monthlyIncome,
          sources: [] // Will be populated separately if needed
        },
        expenses: {
          totalFixedExpenses,
          totalVariableExpenses: variableAllocations.totalVariableAllocation,
          totalExpenses: totals.totalExpenses,
          categories: variableAllocations.categories
        },
        budget: {
          remainingBudget,
          isOverAllocated: false,
          utilizationPercentage: monthlyIncome > 0 ? (totals.totalExpenses / monthlyIncome) * 100 : 0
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
        calculatedAt: new Date().toISOString()
      };
    } catch (error) {
      return {
        isValid: false,
        error: error.message,
        calculatedAt: new Date().toISOString()
      };
    }
  }
}

module.exports = BudgetCalculationEngine;