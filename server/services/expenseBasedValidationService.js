/**
 * Expense-Based Budget Validation Service (Production-Ready)
 * 
 * ENFORCES STRICT RULES:
 * - No uncategorized expenses
 * - No variable expense category without budget
 * - Fixed expenses cannot exceed monthly income
 * - Variable expenses cannot exceed remaining budget
 * - No silent auto-adjustments
 * - Fail safely on missing data
 */

const { getDatabase } = require('../database/init');
const ExpenseBasedBudgetEngine = require('./expenseBasedBudgetEngine');
const FinancialUtils = require('../utils/financial');
const DateUtils = require('../utils/dateUtils');
const logger = require('../utils/logger');

class ExpenseBasedValidationService {
  constructor() {
    this.db = getDatabase();
    this.budgetEngine = new ExpenseBasedBudgetEngine();
  }

  /**
   * Validate fixed expense creation/update
   * @param {number} userId 
   * @param {number} amount 
   * @param {Array} existingFixedExpenses 
   * @returns {Promise<Object>}
   */
  async validateFixedExpense(userId, amount, existingFixedExpenses = []) {
    try {
      logger.debug('Validating fixed expense', { userId, amount });

      // Get monthly income
      const monthlyIncome = await this.budgetEngine.getMonthlyIncome(userId, DateUtils.getCurrentMonth());

      if (monthlyIncome <= 0) {
        return {
          isValid: false,
          error: 'Monthly income must be set before creating fixed expenses',
          code: 'NO_INCOME',
          severity: 'error'
        };
      }

      // Calculate current fixed expenses total
      const currentFixedTotal = existingFixedExpenses.reduce((sum, exp) => 
        FinancialUtils.addMoney(sum, parseFloat(exp.amount || 0)), 0
      );

      const newExpenseAmount = FinancialUtils.roundCurrency(parseFloat(amount));
      const newFixedTotal = FinancialUtils.addMoney(currentFixedTotal, newExpenseAmount);

      // RULE: Fixed expenses cannot exceed monthly income
      if (newFixedTotal > monthlyIncome) {
        return {
          isValid: false,
          error: 'Fixed expenses cannot exceed monthly income',
          code: 'FIXED_EXCEEDS_INCOME',
          severity: 'error',
          details: {
            monthlyIncome: FinancialUtils.roundCurrency(monthlyIncome),
            currentFixedTotal: FinancialUtils.roundCurrency(currentFixedTotal),
            newExpenseAmount,
            newFixedTotal: FinancialUtils.roundCurrency(newFixedTotal),
            excessAmount: FinancialUtils.subtractMoney(newFixedTotal, monthlyIncome)
          }
        };
      }

      const remainingIncome = FinancialUtils.subtractMoney(monthlyIncome, newFixedTotal);
      
      // Warning if fixed expenses are too high (>70% of income)
      const fixedPercentage = FinancialUtils.calculatePercentage(newFixedTotal, monthlyIncome);
      const warning = fixedPercentage > 70 ? 
        `Fixed expenses will be ${fixedPercentage.toFixed(1)}% of income. Consider reducing fixed costs.` : 
        null;

      return {
        isValid: true,
        warning,
        details: {
          monthlyIncome: FinancialUtils.roundCurrency(monthlyIncome),
          currentFixedTotal: FinancialUtils.roundCurrency(currentFixedTotal),
          newExpenseAmount,
          newFixedTotal: FinancialUtils.roundCurrency(newFixedTotal),
          remainingIncome: FinancialUtils.roundCurrency(remainingIncome),
          fixedPercentage: FinancialUtils.roundCurrency(fixedPercentage)
        }
      };
    } catch (error) {
      logger.calculationError('validateFixedExpense', { userId, amount }, error);
      return {
        isValid: false,
        error: error.message,
        code: 'VALIDATION_ERROR',
        severity: 'error'
      };
    }
  }

  /**
   * Validate variable expense category creation/update
   * @param {number} userId 
   * @param {Object} categoryData 
   * @param {Array} existingCategories 
   * @returns {Promise<Object>}
   */
  async validateVariableExpenseCategory(userId, categoryData, existingCategories = []) {
    try {
      logger.debug('Validating variable expense category', { userId, categoryData });

      const currentMonth = DateUtils.getCurrentMonth();
      
      // Get monthly income and fixed expenses
      const monthlyIncome = await this.budgetEngine.getMonthlyIncome(userId, currentMonth);
      const totalFixedExpenses = await this.budgetEngine.calculateTotalFixedExpenses(userId);
      const remainingBudget = this.budgetEngine.calculateRemainingBudget(monthlyIncome, totalFixedExpenses);

      // FIXED: Allow zero remaining budget (remainingBudget >= 0 is valid)
      if (remainingBudget < 0) {
        return {
          isValid: false,
          error: 'Fixed expenses exceed monthly income, no budget available for variable categories',
          code: 'FIXED_EXCEEDS_INCOME',
          severity: 'error',
          details: {
            monthlyIncome: FinancialUtils.roundCurrency(monthlyIncome),
            totalFixedExpenses: FinancialUtils.roundCurrency(totalFixedExpenses),
            remainingBudget: FinancialUtils.roundCurrency(remainingBudget)
          }
        };
      }

      // CRITICAL FIX: Allow zero remaining budget for variable categories
      // When remainingBudget === 0, user can still create categories with 0 allocation
      if (remainingBudget === 0) {
        logger.info('Zero remaining budget - allowing category creation with zero allocation', { userId, remainingBudget });
      }

      // Calculate current variable allocations
      let currentVariableAllocation = 0;
      existingCategories.forEach(cat => {
        if (cat.allocation_type === 'percentage') {
          currentVariableAllocation = FinancialUtils.addMoney(
            currentVariableAllocation,
            FinancialUtils.multiplyMoney(remainingBudget, cat.allocation_percentage / 100)
          );
        } else if (cat.allocation_type === 'fixed') {
          currentVariableAllocation = FinancialUtils.addMoney(
            currentVariableAllocation,
            parseFloat(cat.fixed_amount || 0)
          );
        }
      });

      // Calculate new category allocation
      let newCategoryAllocation = 0;
      if (categoryData.allocation_type === 'percentage') {
        newCategoryAllocation = FinancialUtils.multiplyMoney(
          remainingBudget, 
          parseFloat(categoryData.allocation_percentage || 0) / 100
        );
      } else if (categoryData.allocation_type === 'fixed') {
        newCategoryAllocation = FinancialUtils.roundCurrency(parseFloat(categoryData.fixed_amount || 0));
      }

      const totalVariableAllocation = FinancialUtils.addMoney(currentVariableAllocation, newCategoryAllocation);

      // FIXED: Use proper floating-point comparison with tolerance
      const tolerance = 0.01; // 1 cent tolerance
      if (totalVariableAllocation > remainingBudget + tolerance) {
        return {
          isValid: false,
          error: 'Variable expense category allocations exceed remaining budget',
          code: 'VARIABLE_EXCEEDS_REMAINING',
          severity: 'error',
          details: {
            remainingBudget: FinancialUtils.roundCurrency(remainingBudget),
            currentVariableAllocation: FinancialUtils.roundCurrency(currentVariableAllocation),
            newCategoryAllocation: FinancialUtils.roundCurrency(newCategoryAllocation),
            totalVariableAllocation: FinancialUtils.roundCurrency(totalVariableAllocation),
            excessAmount: FinancialUtils.subtractMoney(totalVariableAllocation, remainingBudget),
            tolerance
          }
        };
      }

      return {
        isValid: true,
        details: {
          remainingBudget: FinancialUtils.roundCurrency(remainingBudget),
          currentVariableAllocation: FinancialUtils.roundCurrency(currentVariableAllocation),
          newCategoryAllocation: FinancialUtils.roundCurrency(newCategoryAllocation),
          totalVariableAllocation: FinancialUtils.roundCurrency(totalVariableAllocation),
          availableAfterAllocation: FinancialUtils.subtractMoney(remainingBudget, totalVariableAllocation)
        }
      };
    } catch (error) {
      logger.calculationError('validateVariableExpenseCategory', { userId, categoryData }, error);
      return {
        isValid: false,
        error: error.message,
        code: 'VALIDATION_ERROR',
        severity: 'error'
      };
    }
  }

  /**
   * Validate expense transaction before creation
   * @param {number} userId 
   * @param {Object} transactionData 
   * @returns {Promise<Object>}
   */
  async validateExpenseTransaction(userId, transactionData) {
    try {
      const { categoryId, amount, transactionDate, description } = transactionData;

      logger.debug('Validating expense transaction', { userId, categoryId, amount });

      // RULE: No transaction without category
      if (!categoryId || categoryId <= 0) {
        return {
          isValid: false,
          error: 'Expense transaction must have a valid category',
          code: 'NO_CATEGORY',
          severity: 'error'
        };
      }

      // RULE: Amount must be positive
      if (!amount || parseFloat(amount) <= 0) {
        return {
          isValid: false,
          error: 'Expense transaction amount must be positive',
          code: 'INVALID_AMOUNT',
          severity: 'error'
        };
      }

      // Check if category exists and belongs to user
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
          error: 'Expense category not found or does not belong to user',
          code: 'INVALID_CATEGORY',
          severity: 'error'
        };
      }

      // RULE: No variable expense category without budget
      if (category.current_balance <= 0) {
        return {
          isValid: false,
          error: 'Variable expense category has no available budget',
          code: 'NO_BUDGET',
          severity: 'error',
          details: {
            categoryName: category.name,
            currentBalance: FinancialUtils.roundCurrency(category.current_balance)
          }
        };
      }

      // Validate against category budget
      const month = transactionDate ? DateUtils.getMonthFromDate(transactionDate) : DateUtils.getCurrentMonth();
      const validation = await this.budgetEngine.validateExpenseTransaction(
        userId, 
        categoryId, 
        parseFloat(amount), 
        month
      );

      return {
        isValid: validation.isValid,
        warning: validation.warning,
        canProceed: validation.canProceed,
        details: validation,
        code: validation.code,
        severity: validation.isValid ? 'info' : 'warning'
      };
    } catch (error) {
      logger.calculationError('validateExpenseTransaction', { userId, transactionData }, error);
      return {
        isValid: false,
        error: error.message,
        code: 'VALIDATION_ERROR',
        severity: 'error'
      };
    }
  }

  /**
   * Validate complete expense-based budget consistency
   * @param {number} userId 
   * @param {string} month 
   * @returns {Promise<Object>}
   */
  async validateExpenseBudgetConsistency(userId, month = DateUtils.getCurrentMonth()) {
    try {
      console.log('DEBUG: validateExpenseBudgetConsistency called with:', { userId, month, userIdType: typeof userId });
      logger.info('Validating expense budget consistency', { userId, month });

      const budgetCalculation = await this.budgetEngine.calculateExpenseBasedBudget(userId, month);

      const issues = [];
      const warnings = [];

      // Check if budget calculation is valid
      if (!budgetCalculation.isValid) {
        issues.push({
          type: 'BUDGET_INVALID',
          message: budgetCalculation.error,
          code: budgetCalculation.code,
          severity: 'error'
        });
      }

      if (budgetCalculation.isValid) {
        // Check mathematical consistency
        const totalCheck = FinancialUtils.addMoney(
          budgetCalculation.expenses.total,
          budgetCalculation.savings.amount
        );
        
        if (Math.abs(totalCheck - budgetCalculation.income.monthlyIncome) > 0.01) {
          issues.push({
            type: 'MATHEMATICAL_INCONSISTENCY',
            message: 'Total expenses + savings does not equal monthly income',
            severity: 'error',
            details: {
              monthlyIncome: budgetCalculation.income.monthlyIncome,
              totalExpenses: budgetCalculation.expenses.total,
              savings: budgetCalculation.savings.amount,
              calculatedTotal: totalCheck,
              difference: Math.abs(totalCheck - budgetCalculation.income.monthlyIncome)
            }
          });
        }

        // Check for negative savings
        if (budgetCalculation.savings.isNegative) {
          warnings.push({
            type: 'NEGATIVE_SAVINGS',
            message: `Negative savings: ₹${Math.abs(budgetCalculation.savings.amount).toFixed(2)}`,
            severity: 'warning'
          });
        }

        // Check fixed expense ratio
        const fixedPercentage = budgetCalculation.expenses.fixed.percentage;
        if (fixedPercentage > 70) {
          warnings.push({
            type: 'HIGH_FIXED_EXPENSES',
            message: `Fixed expenses are ${fixedPercentage.toFixed(1)}% of income (recommended: <70%)`,
            severity: 'warning'
          });
        }

        // Check variable expense over-allocation
        if (budgetCalculation.expenses.variable.budgeted > budgetCalculation.budget.remainingBudget) {
          issues.push({
            type: 'VARIABLE_OVER_ALLOCATED',
            message: 'Variable expense budgets exceed remaining budget after fixed expenses',
            severity: 'error'
          });
        }

        // Check pie chart data integrity
        if (budgetCalculation.charts) {
          const withFixed = budgetCalculation.charts.withFixedExpenses;
          const withoutFixed = budgetCalculation.charts.withoutFixedExpenses;

          if (!withFixed.isValid) {
            issues.push({
              type: 'CHART_DATA_INVALID',
              message: 'Pie chart data (with fixed expenses) does not sum to 100%',
              severity: 'error'
            });
          }

          if (!withoutFixed.isValid) {
            issues.push({
              type: 'CHART_DATA_INVALID',
              message: 'Pie chart data (without fixed expenses) does not sum to 100%',
              severity: 'error'
            });
          }
        }
      }

      const result = {
        isConsistent: issues.length === 0,
        issues,
        warnings,
        budgetCalculation: budgetCalculation.isValid ? budgetCalculation : null,
        summary: {
          totalIssues: issues.length,
          totalWarnings: warnings.length,
          budgetValid: budgetCalculation.isValid,
          mathematicallyCorrect: issues.filter(i => i.type === 'MATHEMATICAL_INCONSISTENCY').length === 0,
          semanticallyCorrect: budgetCalculation.semantics === 'expense-based'
        },
        validatedAt: new Date().toISOString()
      };

      logger.info('Expense budget consistency validation completed', {
        userId,
        month,
        isConsistent: result.isConsistent,
        issuesCount: result.summary.totalIssues,
        warningsCount: result.summary.totalWarnings
      });

      return result;
    } catch (error) {
      logger.calculationError('validateExpenseBudgetConsistency', { userId, month }, error);
      return {
        isConsistent: false,
        issues: [{
          type: 'VALIDATION_ERROR',
          message: error.message,
          severity: 'error'
        }],
        warnings: [],
        budgetCalculation: null,
        summary: {
          totalIssues: 1,
          totalWarnings: 0,
          budgetValid: false,
          mathematicallyCorrect: false,
          semanticallyCorrect: false
        },
        validatedAt: new Date().toISOString()
      };
    }
  }

  /**
   * Validate monthly income setting
   * @param {number} userId 
   * @param {number} monthlyIncome 
   * @returns {Promise<Object>}
   */
  async validateMonthlyIncome(userId, monthlyIncome) {
    try {
      const income = FinancialUtils.roundCurrency(parseFloat(monthlyIncome));

      if (income <= 0) {
        return {
          isValid: false,
          error: 'Monthly income must be greater than zero',
          code: 'INVALID_INCOME',
          severity: 'error'
        };
      }

      // Check if there are existing fixed expenses
      const totalFixedExpenses = await this.budgetEngine.calculateTotalFixedExpenses(userId);

      if (totalFixedExpenses > income) {
        return {
          isValid: false,
          error: 'Monthly income is less than existing fixed expenses',
          code: 'INCOME_LESS_THAN_FIXED',
          severity: 'error',
          details: {
            monthlyIncome: income,
            totalFixedExpenses: FinancialUtils.roundCurrency(totalFixedExpenses),
            deficit: FinancialUtils.subtractMoney(totalFixedExpenses, income)
          }
        };
      }

      const remainingBudget = FinancialUtils.subtractMoney(income, totalFixedExpenses);
      const fixedPercentage = totalFixedExpenses > 0 ? FinancialUtils.calculatePercentage(totalFixedExpenses, income) : 0;

      return {
        isValid: true,
        details: {
          monthlyIncome: income,
          totalFixedExpenses: FinancialUtils.roundCurrency(totalFixedExpenses),
          remainingBudget: FinancialUtils.roundCurrency(remainingBudget),
          fixedPercentage: FinancialUtils.roundCurrency(fixedPercentage)
        },
        warning: fixedPercentage > 70 ? 
          `Fixed expenses are ${fixedPercentage.toFixed(1)}% of income. Consider reducing fixed costs.` : 
          null
      };
    } catch (error) {
      logger.calculationError('validateMonthlyIncome', { userId, monthlyIncome }, error);
      return {
        isValid: false,
        error: error.message,
        code: 'VALIDATION_ERROR',
        severity: 'error'
      };
    }
  }
}

module.exports = ExpenseBasedValidationService;