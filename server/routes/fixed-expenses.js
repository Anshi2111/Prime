const express = require('express');
const { getDatabase } = require('../database/init');
const { authenticateToken } = require('../middleware/auth');
const ExpenseBasedValidationService = require('../services/expenseBasedValidationService');
const FinancialUtils = require('../utils/financial');
const logger = require('../utils/logger');

const router = express.Router();

// Lazy-load validation service
const getValidationService = () => {
  if (!router.validationService) {
    router.validationService = new ExpenseBasedValidationService();
  }
  return router.validationService;
};

// Get all fixed expenses for user
router.get('/', authenticateToken, (req, res) => {
  const db = getDatabase();
  const userId = req.user.userId;

  db.all(
    'SELECT * FROM fixed_expenses WHERE user_id = ? AND is_active = 1 ORDER BY created_at ASC',
    [userId],
    (err, expenses) => {
      if (err) {
        console.error('Database error fetching fixed expenses:', err);
        return res.status(500).json({ error: 'Database error occurred' });
      }

      // Calculate totals
      const totalFixedExpenses = expenses.reduce((sum, exp) => sum + parseFloat(exp.amount), 0);

      res.json({
        expenses,
        summary: {
          totalFixedExpenses,
          count: expenses.length
        }
      });
    }
  );
});

// Create new fixed expense
router.post('/', authenticateToken, async (req, res) => {
  const { categoryName, amount, description } = req.body;
  const userId = req.user.userId;

  if (!categoryName || !amount || amount <= 0) {
    return res.status(400).json({ error: 'Category name and valid amount are required' });
  }

  const db = getDatabase();
  const validationService = getValidationService();

  try {
    // Get existing fixed expenses for validation
    const existingFixedExpenses = await new Promise((resolve, reject) => {
      db.all(
        'SELECT * FROM fixed_expenses WHERE user_id = ? AND is_active = 1',
        [userId],
        (err, rows) => {
          if (err) reject(err);
          else resolve(rows || []);
        }
      );
    });

    // Validate using expense-based validation service
    const validation = await validationService.validateFixedExpense(
      userId,
      amount,
      existingFixedExpenses
    );

    if (!validation.isValid) {
      logger.warn('Fixed expense validation failed', {
        userId,
        categoryName,
        amount,
        error: validation.error,
        code: validation.code
      });
      
      return res.status(400).json({ 
        error: validation.error,
        code: validation.code,
        details: validation.details
      });
    }

    // Create fixed expense with proper financial precision
    const expenseAmount = FinancialUtils.roundCurrency(parseFloat(amount));
    
    const expenseId = await new Promise((resolve, reject) => {
      db.run(
        `INSERT INTO fixed_expenses (user_id, category_name, amount, description) 
         VALUES (?, ?, ?, ?)`,
        [userId, categoryName, expenseAmount, description || ''],
        function(err) {
          if (err) reject(err);
          else resolve(this.lastID);
        }
      );
    });

    logger.info('Fixed expense created successfully', {
      userId,
      expenseId,
      categoryName,
      amount: expenseAmount
    });

    res.status(201).json({
      message: 'Fixed expense created successfully',
      expenseId,
      validation: {
        warning: validation.warning,
        details: validation.details
      }
    });

  } catch (error) {
    logger.error('Error creating fixed expense', {
      userId,
      categoryName,
      amount,
      error: error.message
    });
    
    res.status(500).json({ 
      error: 'Failed to create fixed expense',
      details: error.message
    });
  }
});

// Update fixed expense
router.put('/:id', authenticateToken, (req, res) => {
  const { categoryName, amount, description } = req.body;
  const expenseId = req.params.id;
  const userId = req.user.userId;

  if (!categoryName || !amount || amount <= 0) {
    return res.status(400).json({ error: 'Category name and valid amount are required' });
  }

  const db = getDatabase();

  db.run(
    `UPDATE fixed_expenses 
     SET category_name = ?, amount = ?, description = ?, updated_at = CURRENT_TIMESTAMP 
     WHERE id = ? AND user_id = ?`,
    [categoryName, parseFloat(amount), description || '', expenseId, userId],
    function(err) {
      if (err) {
        console.error('Database error updating fixed expense:', err);
        return res.status(500).json({ error: 'Failed to update fixed expense' });
      }

      if (this.changes === 0) {
        return res.status(404).json({ error: 'Fixed expense not found' });
      }

      res.json({ message: 'Fixed expense updated successfully' });
    }
  );
});

// Delete fixed expense (soft delete)
router.delete('/:id', authenticateToken, (req, res) => {
  const expenseId = req.params.id;
  const userId = req.user.userId;
  const db = getDatabase();

  db.run(
    'UPDATE fixed_expenses SET is_active = 0, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND user_id = ?',
    [expenseId, userId],
    function(err) {
      if (err) {
        console.error('Database error deleting fixed expense:', err);
        return res.status(500).json({ error: 'Failed to delete fixed expense' });
      }

      if (this.changes === 0) {
        return res.status(404).json({ error: 'Fixed expense not found' });
      }

      res.json({ message: 'Fixed expense deleted successfully' });
    }
  );
});

// Get budget calculation with fixed expenses
router.get('/budget-calculation', authenticateToken, (req, res) => {
  const db = getDatabase();
  const userId = req.user.userId;

  // Get user's monthly salary
  db.get('SELECT monthly_salary FROM users WHERE id = ?', [userId], (err, user) => {
    if (err) {
      console.error('Database error fetching user:', err);
      return res.status(500).json({ error: 'Database error occurred' });
    }

    if (!user || !user.monthly_salary) {
      return res.status(400).json({ error: 'Monthly salary must be set first' });
    }

    // Get fixed expenses
    db.all(
      'SELECT * FROM fixed_expenses WHERE user_id = ? AND is_active = 1',
      [userId],
      (err, fixedExpenses) => {
        if (err) {
          console.error('Database error fetching fixed expenses:', err);
          return res.status(500).json({ error: 'Database error occurred' });
        }

        // Get variable categories
        db.all(
          'SELECT * FROM categories WHERE user_id = ?',
          [userId],
          (err, categories) => {
            if (err) {
              console.error('Database error fetching categories:', err);
              return res.status(500).json({ error: 'Database error occurred' });
            }

            const monthlyIncome = parseFloat(user.monthly_salary);
            const totalFixedExpenses = fixedExpenses.reduce((sum, exp) => sum + parseFloat(exp.amount), 0);
            const remainingBudget = monthlyIncome - totalFixedExpenses;
            
            // Calculate variable expenses allocation
            const variableExpensesAllocated = categories.reduce((sum, cat) => {
              if (cat.allocation_type === 'percentage') {
                return sum + (monthlyIncome * cat.allocation_percentage / 100);
              } else {
                return sum + parseFloat(cat.fixed_amount || 0);
              }
            }, 0);

            const availableForVariableExpenses = Math.max(0, remainingBudget - variableExpensesAllocated);

            res.json({
              monthlyIncome,
              fixedExpenses: fixedExpenses.map(exp => ({
                id: exp.id,
                categoryName: exp.category_name,
                amount: parseFloat(exp.amount),
                description: exp.description
              })),
              totalFixedExpenses,
              remainingBudget,
              variableCategories: categories.map(cat => ({
                id: cat.id,
                name: cat.name,
                allocationType: cat.allocation_type,
                allocationPercentage: cat.allocation_percentage,
                fixedAmount: cat.fixed_amount,
                currentBalance: cat.current_balance,
                color: cat.color
              })),
              variableExpensesAllocated,
              availableForVariableExpenses,
              budgetStatus: {
                isOverBudget: remainingBudget < 0,
                isVariableOverBudget: availableForVariableExpenses < 0,
                utilizationPercentage: monthlyIncome > 0 ? ((totalFixedExpenses + variableExpensesAllocated) / monthlyIncome * 100).toFixed(1) : 0
              }
            });
          }
        );
      }
    );
  });
});

// Create default fixed expenses
router.post('/create-defaults', authenticateToken, (req, res) => {
  const db = getDatabase();
  const userId = req.user.userId;

  // Get user's monthly salary
  db.get('SELECT monthly_salary FROM users WHERE id = ?', [userId], (err, user) => {
    if (err) {
      console.error('Database error fetching user:', err);
      return res.status(500).json({ error: 'Database error occurred' });
    }

    if (!user || !user.monthly_salary) {
      return res.status(400).json({ error: 'Monthly salary must be set first' });
    }

    // Check if user already has fixed expenses
    db.get('SELECT COUNT(*) as count FROM fixed_expenses WHERE user_id = ? AND is_active = 1', [userId], (err, result) => {
      if (err) {
        console.error('Database error checking existing fixed expenses:', err);
        return res.status(500).json({ error: 'Database error occurred' });
      }

      if (result.count > 0) {
        return res.status(400).json({ 
          error: 'You already have fixed expenses. Delete existing ones first or manage them individually.' 
        });
      }

      // Create default fixed expenses (realistic for Indian context)
      const salary = parseFloat(user.monthly_salary);
      const defaultFixedExpenses = [
        { categoryName: 'House Rent', amount: Math.round(salary * 0.25), description: 'Monthly house rent' },
        { categoryName: 'Home Loan EMI', amount: Math.round(salary * 0.15), description: 'Home loan EMI payment' },
        { categoryName: 'Internet & Phone', amount: Math.round(salary * 0.02), description: 'Internet and mobile bills' },
        { categoryName: 'Insurance Premium', amount: Math.round(salary * 0.03), description: 'Life and health insurance' },
        { categoryName: 'Utility Bills', amount: Math.round(salary * 0.05), description: 'Electricity, water, gas bills' }
      ];

      let expensesCreated = 0;
      const createdExpenses = [];
      let hasError = false;

      defaultFixedExpenses.forEach(expense => {
        if (hasError) return;

        db.run(
          'INSERT INTO fixed_expenses (user_id, category_name, amount, description) VALUES (?, ?, ?, ?)',
          [userId, expense.categoryName, expense.amount, expense.description],
          function(err) {
            if (err) {
              console.error('Error creating default fixed expense:', err);
              hasError = true;
              return res.status(500).json({ error: `Failed to create fixed expense: ${expense.categoryName}` });
            }

            createdExpenses.push({
              id: this.lastID,
              categoryName: expense.categoryName,
              amount: expense.amount,
              description: expense.description
            });

            expensesCreated++;
            if (expensesCreated === defaultFixedExpenses.length && !hasError) {
              const totalFixedExpenses = defaultFixedExpenses.reduce((sum, exp) => sum + exp.amount, 0);
              const remainingBudget = salary - totalFixedExpenses;

              res.status(201).json({
                message: 'Default fixed expenses created successfully',
                fixedExpenses: createdExpenses,
                summary: {
                  totalFixedExpenses,
                  remainingBudget,
                  utilizationPercentage: ((totalFixedExpenses / salary) * 100).toFixed(1)
                }
              });
            }
          }
        );
      });
    });
  });
});

module.exports = router;