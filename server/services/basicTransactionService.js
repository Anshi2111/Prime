const { getDatabase } = require('../database/init');

/**
 * ──────────────────────── BASIC EXPENSE TRANSACTION SERVICE ────────────────────────
 * 
 * Implements a clean, rule-based expense transaction system with:
 * - Monthly income (single value)
 * - Multiple expense categories
 * - Each category has an allocated budget
 * - Transactions are created only from categories
 * - NO fixed expenses and NO auto-deductions
 * 
 * CORE RULES (NON-NEGOTIABLE):
 * 1. A transaction MUST always belong to exactly ONE category
 * 2. A transaction can ONLY be created from a category with sufficient remaining balance
 * 3. Total spent is the SUM of all transaction amounts
 * 4. Category remaining balance is: allocatedAmount − totalSpentInThatCategory
 * 5. No category is selected implicitly or by default
 */

class BasicTransactionService {
  constructor() {
    this.db = null;
  }

  getDatabase() {
    if (!this.db) {
      this.db = getDatabase();
    }
    return this.db;
  }

  /**
   * ──────────────────────── CREATE EXPENSE TRANSACTION ────────────────────────
   * 
   * TRANSACTION FLOW:
   * 1. Validate user authentication
   * 2. Fetch category by categoryId
   * 3. Confirm category belongs to user and active month
   * 4. Calculate remainingBalance
   * 5. If remainingBalance < amount → reject
   * 6. On success: Create transaction record, Update calculations
   */
  async createExpenseTransaction(userId, transactionData) {
    const { categoryId, amount, description, timestamp } = transactionData;

    // Input validation
    if (!categoryId || !amount || amount <= 0) {
      throw new Error('Category ID and valid amount are required');
    }

    if (!userId) {
      throw new Error('User authentication required');
    }

    return new Promise((resolve, reject) => {
      const db = this.getDatabase();
      db.serialize(() => {
        db.run('BEGIN TRANSACTION');

        // STEP 1: Fetch category by categoryId (EXPLICIT - never inferred)
        db.get(
          'SELECT * FROM categories WHERE id = ? AND user_id = ?',
          [categoryId, userId],
          (err, category) => {
            if (err) {
              db.run('ROLLBACK');
              return reject(new Error('Database error occurred'));
            }

            if (!category) {
              db.run('ROLLBACK');
              return reject(new Error('Category not found or does not belong to user'));
            }

            // STEP 2: Get user's monthly income for calculations
            db.get(
              'SELECT monthly_salary FROM users WHERE id = ?',
              [userId],
              (err, user) => {
                if (err) {
                  db.run('ROLLBACK');
                  return reject(new Error('Database error occurred'));
                }

                const monthlyIncome = user?.monthly_salary || 0;
                if (monthlyIncome <= 0) {
                  db.run('ROLLBACK');
                  return reject(new Error('Monthly income not set'));
                }

                // STEP 3: Calculate allocated amount for this category
                let allocatedAmount;
                if (category.allocation_type === 'percentage') {
                  allocatedAmount = Math.round((monthlyIncome * category.allocation_percentage) / 100);
                } else {
                  allocatedAmount = Math.round(category.fixed_amount || 0);
                }

                // STEP 4: Calculate total spent in this category
                db.get(
                  'SELECT COALESCE(SUM(amount), 0) as totalSpent FROM transactions WHERE category_id = ? AND user_id = ? AND status = "user-confirmed"',
                  [categoryId, userId],
                  (err, result) => {
                    if (err) {
                      db.run('ROLLBACK');
                      return reject(new Error('Database error occurred'));
                    }

                    const totalSpentInCategory = result?.totalSpent || 0;
                    const remainingBalance = allocatedAmount - totalSpentInCategory;

                    // STEP 5: Validate sufficient balance
                    if (remainingBalance < amount) {
                      db.run('ROLLBACK');
                      const errorMessage = `Insufficient balance in ${category.name}. Available ₹${remainingBalance.toLocaleString('en-IN')}, Required ₹${amount.toLocaleString('en-IN')}`;
                      return reject(new Error(errorMessage));
                    }

                    // STEP 6: Create transaction record
                    db.run(
                      `INSERT INTO transactions (
                        user_id, 
                        category_id, 
                        amount, 
                        description, 
                        transaction_date, 
                        status, 
                        payment_method,
                        created_at
                      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
                      [
                        userId,
                        categoryId,
                        Math.round(amount * 100) / 100, // Round to 2 decimal places
                        description || `Expense from ${category.name}`,
                        timestamp || new Date().toISOString(),
                        'user-confirmed',
                        'EXPENSE',
                        new Date().toISOString()
                      ],
                      function(err) {
                        if (err) {
                          db.run('ROLLBACK');
                          return reject(new Error('Failed to create transaction'));
                        }

                        const transactionId = this.lastID;
                        const newRemainingBalance = remainingBalance - amount;

                        // STEP 7: Commit transaction
                        db.run('COMMIT', (err) => {
                          if (err) {
                            return reject(new Error('Transaction failed to commit'));
                          }

                          // Return success response
                          resolve({
                            success: true,
                            transaction: {
                              id: transactionId,
                              categoryId,
                              categoryName: category.name,
                              amount: Math.round(amount * 100) / 100,
                              description: description || `Expense from ${category.name}`,
                              status: 'user-confirmed',
                              type: 'EXPENSE',
                              timestamp: timestamp || new Date().toISOString()
                            },
                            balanceUpdate: {
                              previousBalance: remainingBalance,
                              newBalance: newRemainingBalance,
                              amountSpent: amount,
                              totalSpentInCategory: totalSpentInCategory + amount
                            }
                          });
                        });
                      }
                    );
                  }
                );
              }
            );
          }
        );
      });
    });
  }

  /**
   * ──────────────────────── GET CATEGORY FINANCIAL STATE ────────────────────────
   * 
   * Returns the current financial state for a specific category:
   * - allocatedAmount
   * - spentAmount (totalSpentInThatCategory)
   * - remainingAmount (allocatedAmount - spentAmount)
   */
  async getCategoryState(userId, categoryId) {
    return new Promise((resolve, reject) => {
      const db = this.getDatabase();
      // Fetch category
      db.get(
        'SELECT * FROM categories WHERE id = ? AND user_id = ?',
        [categoryId, userId],
        (err, category) => {
          if (err) {
            return reject(new Error('Database error occurred'));
          }

          if (!category) {
            return reject(new Error('Category not found'));
          }

          // Get user's monthly income
          db.get(
            'SELECT monthly_salary FROM users WHERE id = ?',
            [userId],
            (err, user) => {
              if (err) {
                return reject(new Error('Database error occurred'));
              }

              const monthlyIncome = user?.monthly_salary || 0;

              // Calculate allocated amount
              let allocatedAmount;
              if (category.allocation_type === 'percentage') {
                allocatedAmount = Math.round((monthlyIncome * category.allocation_percentage) / 100);
              } else {
                allocatedAmount = Math.round(category.fixed_amount || 0);
              }

              // Calculate spent amount
              db.get(
                'SELECT COALESCE(SUM(amount), 0) as totalSpent FROM transactions WHERE category_id = ? AND user_id = ? AND status = "user-confirmed"',
                [categoryId, userId],
                (err, result) => {
                  if (err) {
                    return reject(new Error('Database error occurred'));
                  }

                  const spentAmount = result?.totalSpent || 0;
                  const remainingAmount = allocatedAmount - spentAmount;

                  resolve({
                    categoryId,
                    categoryName: category.name,
                    allocatedAmount,
                    spentAmount,
                    remainingAmount,
                    monthlyIncome,
                    allocationPercentage: category.allocation_percentage,
                    allocationType: category.allocation_type
                  });
                }
              );
            }
          );
        }
      );
    });
  }

  /**
   * ──────────────────────── GET ALL CATEGORIES STATE ────────────────────────
   * 
   * Returns financial state for all user categories
   */
  async getAllCategoriesState(userId) {
    return new Promise((resolve, reject) => {
      const db = this.getDatabase();
      // Get user's monthly income first
      db.get(
        'SELECT monthly_salary FROM users WHERE id = ?',
        [userId],
        (err, user) => {
          if (err) {
            return reject(new Error('Database error occurred'));
          }

          const monthlyIncome = user?.monthly_salary || 0;

          // Get all categories for user
          db.all(
            'SELECT * FROM categories WHERE user_id = ? ORDER BY created_at ASC',
            [userId],
            (err, categories) => {
              if (err) {
                return reject(new Error('Database error occurred'));
              }

              if (!categories || categories.length === 0) {
                return resolve({
                  monthlyIncome,
                  categories: [],
                  totalAllocated: 0,
                  totalSpent: 0,
                  remainingBalance: monthlyIncome
                });
              }

              // Get spending for all categories
              db.all(
                `SELECT 
                   category_id, 
                   COALESCE(SUM(amount), 0) as totalSpent 
                 FROM transactions 
                 WHERE user_id = ? AND status = "user-confirmed" 
                 GROUP BY category_id`,
                [userId],
                (err, spendingResults) => {
                  if (err) {
                    return reject(new Error('Database error occurred'));
                  }

                  // Create spending lookup
                  const spendingLookup = {};
                  spendingResults.forEach(result => {
                    spendingLookup[result.category_id] = result.totalSpent;
                  });

                  // Calculate state for each category
                  const categoriesState = categories.map(category => {
                    let allocatedAmount;
                    if (category.allocation_type === 'percentage') {
                      allocatedAmount = Math.round((monthlyIncome * category.allocation_percentage) / 100);
                    } else {
                      allocatedAmount = Math.round(category.fixed_amount || 0);
                    }

                    const spentAmount = spendingLookup[category.id] || 0;
                    const remainingAmount = allocatedAmount - spentAmount;

                    return {
                      id: category.id,
                      name: category.name,
                      allocatedAmount,
                      spentAmount,
                      remainingAmount,
                      allocationType: category.allocation_type,
                      allocationPercentage: category.allocation_percentage,
                      fixedAmount: category.fixed_amount,
                      color: category.color,
                      type: 'variable' // All categories are variable in this system
                    };
                  });

                  // Calculate totals
                  const totalAllocated = categoriesState.reduce((sum, cat) => sum + cat.allocatedAmount, 0);
                  const totalSpent = categoriesState.reduce((sum, cat) => sum + cat.spentAmount, 0);
                  const remainingBalance = monthlyIncome - totalSpent;

                  resolve({
                    monthlyIncome,
                    categories: categoriesState,
                    totalAllocated,
                    totalSpent,
                    remainingBalance,
                    isValid: Math.abs(totalAllocated - monthlyIncome) <= 0.01 // Allow 1 cent tolerance
                  });
                }
              );
            }
          );
        }
      );
    });
  }

  /**
   * ──────────────────────── GET TRANSACTIONS FOR CATEGORY ────────────────────────
   */
  async getCategoryTransactions(userId, categoryId, limit = 50) {
    return new Promise((resolve, reject) => {
      const db = this.getDatabase();
      db.all(
        `SELECT * FROM transactions 
         WHERE user_id = ? AND category_id = ? 
         ORDER BY created_at DESC 
         LIMIT ?`,
        [userId, categoryId, limit],
        (err, transactions) => {
          if (err) {
            return reject(new Error('Database error occurred'));
          }

          resolve(transactions || []);
        }
      );
    });
  }

  /**
   * ──────────────────────── VALIDATE PAYMENT BEFORE PROCESSING ────────────────────────
   * 
   * Pre-validates a payment without creating the transaction
   */
  async validatePayment(userId, categoryId, amount) {
    try {
      const categoryState = await this.getCategoryState(userId, categoryId);
      
      if (categoryState.remainingAmount < amount) {
        return {
          isValid: false,
          error: `Insufficient balance in ${categoryState.categoryName}. Available ₹${categoryState.remainingAmount.toLocaleString('en-IN')}, Required ₹${amount.toLocaleString('en-IN')}`,
          availableBalance: categoryState.remainingAmount,
          requestedAmount: amount
        };
      }

      return {
        isValid: true,
        categoryState,
        availableBalance: categoryState.remainingAmount,
        requestedAmount: amount
      };
    } catch (error) {
      return {
        isValid: false,
        error: error.message
      };
    }
  }
}

module.exports = BasicTransactionService;