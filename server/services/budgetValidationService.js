/**
 * Budget Validation Service
 * 
 * Enforces strict budget rules and prevents invalid operations:
 * - No transaction without category
 * - No category without budget (except fixed)
 * - No silent auto-adjustments
 * - Fixed expenses cannot exceed income
 * - Variable allocations cannot exceed remaining budget
 */

const { getDatabase } = require('../database/init');
const BudgetCalculationEngine = require('./budgetCalculationEngine');

class BudgetValidationService {
  constructor() {
    this.db = getDatabase();
    this.budgetEngine = new BudgetCalculationEngine();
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
      // Get user's monthly income
      const user = await new Promise((resolve, reject) => {
        this.db.get('SELECT monthly_salary FROM users WHERE id = ?', [userId], (err, row) => {
          if (err) reject(err);
          else resolve(row);
        });
      });

      if (!user || !user.monthly_salary) {
        return {
          isValid: false,
          error: 'Monthly salary must be set before creating fixed expenses',
          code: 'NO_SALARY'
        };
      }

      const monthlyIncome = parseFloat(user.monthly_salary);
      const currentFixedTotal = existingFixedExpenses.reduce((sum, exp) => sum + parseFloat(exp.amount), 0);
      const newFixedTotal = currentFixedTotal + parseFloat(amount);

      if (newFixedTotal > monthlyIncome) {
        return {
          isValid: false,
          error: 'Fixed expenses cannot exceed monthly income',
          code: 'EXCEEDS_INCOME',
          details: {
            monthlyIncome,
            currentFixedTotal,
            newExpenseAmount: parseFloat(amount),
            newFixedTotal,
            excessAmount: newFixedTotal - monthlyIncome
          }
        };
      }

      return {
        isValid: true,
        details: {
          monthlyIncome,
          currentFixedTotal,
          newExpenseAmount: parseFloat(amount),
          newFixedTotal,
          remainingIncome: monthlyIncome - newFixedTotal
        }
      };
    } catch (error) {
      return {
        isValid: false,
        error: error.message,
        code: 'VALIDATION_ERROR'
      };
    }
  }

  /**
   * Validate variable category creation/update
   * @param {number} userId 
   * @param {Object} categoryData 
   * @param {Array} existingCategories 
   * @returns {Promise<Object>}
   */
  async validateVariableCategory(userId, categoryData, existingCategories = []) {
    try {
      // Calculate remaining budget after fixed expenses
      const monthlyIncome = await this.budgetEngine.calculateMonthlyIncome(userId, new Date().toISOString().slice(0, 7));
      const totalFixedExpenses = await this.budgetEngine.calculateTotalFixedExpenses(userId);
      const remainingBudget = this.budgetEngine.calculateRemainingBudget(monthlyIncome, totalFixedExpenses);

      if (remainingBudget <= 0) {
        return {
          isValid: false,
          error: 'No remaining budget available for variable categories',
          code: 'NO_REMAINING_BUDGET',
          details: {
            monthlyIncome,
            totalFixedExpenses,
            remainingBudget
          }
        };
      }

      // Calculate current variable allocation
      let currentVariableAllocation = 0;
      existingCategories.forEach(cat => {
        if (cat.allocation_type === 'percentage') {
          currentVariableAllocation += (remainingBudget * cat.allocation_percentage) / 100;
        } else if (cat.allocation_type === 'fixed') {
          currentVariableAllocation += parseFloat(cat.fixed_amount || 0);
        }
      });

      // Calculate new category allocation
      let newCategoryAllocation = 0;
      if (categoryData.allocation_type === 'percentage') {
        newCategoryAllocation = (remainingBudget * parseFloat(categoryData.allocation_percentage)) / 100;
      } else if (categoryData.allocation_type === 'fixed') {
        newCategoryAllocation = parseFloat(categoryData.fixed_amount || 0);
      }

      const totalVariableAllocation = currentVariableAllocation + newCategoryAllocation;

      if (totalVariableAllocation > remainingBudget) {
        return {
          isValid: false,
          error: 'Variable category allocations exceed remaining budget',
          code: 'EXCEEDS_REMAINING_BUDGET',
          details: {
            remainingBudget,
            currentVariableAllocation,
            newCategoryAllocation,
            totalVariableAllocation,
            excessAmount: totalVariableAllocation - remainingBudget
          }
        };
      }

      return {
        isValid: true,
        details: {
          remainingBudget,
          currentVariableAllocation,
          newCategoryAllocation,
          totalVariableAllocation,
          availableAfterAllocation: remainingBudget - totalVariableAllocation
        }
      };
    } catch (error) {
      return {
        isValid: false,
        error: error.message,
        code: 'VALIDATION_ERROR'
      };
    }
  }

  /**
   * Validate transaction before creation
   * @param {number} userId 
   * @param {Object} transactionData 
   * @returns {Promise<Object>}
   */
  async validateTransaction(userId, transactionData) {
    try {
      const { categoryId, amount, transactionDate } = transactionData;

      // Rule: No transaction without category
      if (!categoryId) {
        return {
          isValid: false,
          error: 'Transaction must have a category',
          code: 'NO_CATEGORY'
        };
      }

      // Rule: Amount must be positive
      if (!amount || parseFloat(amount) <= 0) {
        return {
          isValid: false,
          error: 'Transaction amount must be positive',
          code: 'INVALID_AMOUNT'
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
          error: 'Category not found or does not belong to user',
          code: 'INVALID_CATEGORY'
        };
      }

      // Rule: No category without budget (except fixed expenses)
      if (category.current_balance <= 0) {
        return {
          isValid: false,
          error: 'Category has no available budget',
          code: 'NO_BUDGET',
          details: {
            categoryName: category.name,
            currentBalance: category.current_balance
          }
        };
      }

      // Validate against category budget
      const month = transactionDate ? transactionDate.slice(0, 7) : new Date().toISOString().slice(0, 7);
      const validation = await this.budgetEngine.validateTransaction(userId, categoryId, parseFloat(amount), month);

      return {
        isValid: validation.isValid,
        warning: validation.warning,
        canProceed: validation.canProceed,
        details: validation,
        code: validation.isValid ? 'VALID' : 'BUDGET_EXCEEDED'
      };
    } catch (error) {
      return {
        isValid: false,
        error: error.message,
        code: 'VALIDATION_ERROR'
      };
    }
  }

  /**
   * Validate budget consistency across all components
   * @param {number} userId 
   * @returns {Promise<Object>}
   */
  async validateBudgetConsistency(userId) {
    try {
      const month = new Date().toISOString().slice(0, 7);
      const budgetCalculation = await this.budgetEngine.calculateCompleteBudget(userId, month);

      const issues = [];
      const warnings = [];

      // Check if budget calculation is valid
      if (!budgetCalculation.isValid) {
        issues.push({
          type: 'BUDGET_INVALID',
          message: budgetCalculation.error,
          severity: 'error'
        });
      }

      // Check for negative savings
      if (budgetCalculation.savings && budgetCalculation.savings.isNegative) {
        warnings.push({
          type: 'NEGATIVE_SAVINGS',
          message: `Negative savings: ₹${Math.abs(budgetCalculation.savings.amount).toFixed(2)}`,
          severity: 'warning'
        });
      }

      // Check for over-allocated categories
      if (budgetCalculation.expenses) {
        budgetCalculation.expenses.categories.forEach(category => {
          if (category.allocatedAmount > category.currentBalance + 1000) { // Allow small buffer
            warnings.push({
              type: 'OVER_ALLOCATED_CATEGORY',
              message: `Category "${category.name}" may be over-allocated`,
              severity: 'warning',
              details: {
                categoryName: category.name,
                allocated: category.allocatedAmount,
                balance: category.currentBalance
              }
            });
          }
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

      return {
        isConsistent: issues.length === 0,
        issues,
        warnings,
        summary: {
          totalIssues: issues.length,
          totalWarnings: warnings.length,
          budgetValid: budgetCalculation.isValid
        }
      };
    } catch (error) {
      return {
        isConsistent: false,
        issues: [{
          type: 'VALIDATION_ERROR',
          message: error.message,
          severity: 'error'
        }],
        warnings: [],
        summary: {
          totalIssues: 1,
          totalWarnings: 0,
          budgetValid: false
        }
      };
    }
  }
}

module.exports = BudgetValidationService;