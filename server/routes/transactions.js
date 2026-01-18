const express = require('express');
const { getDatabase } = require('../database/init');
const { authenticateToken } = require('../middleware/auth');
const BudgetValidationService = require('../services/budgetValidationService');
const FinanceStateService = require('../services/financeStateService');

const router = express.Router();

// Lazy-load validation service
const getValidationService = () => {
  if (!router.validationService) {
    router.validationService = new BudgetValidationService();
  }
  return router.validationService;
};

// Create general transaction
router.post('/', authenticateToken, (req, res) => {
  const { category_id, amount, description, status, payment_method, upi_app, transaction_date } = req.body;
  const userId = req.user.userId;

  if (!category_id || !amount || amount <= 0) {
    return res.status(400).json({ error: 'Category ID and valid amount are required' });
  }

  const db = getDatabase();

  // Verify the category belongs to the user
  db.get(
    'SELECT * FROM categories WHERE id = ? AND user_id = ?',
    [category_id, userId],
    (err, category) => {
      if (err) {
        console.error('Database error fetching category:', err);
        return res.status(500).json({ error: 'Database error occurred' });
      }

      if (!category) {
        return res.status(404).json({ error: 'Category not found' });
      }

      // Create transaction
      db.run(
        `INSERT INTO transactions (user_id, category_id, amount, description, transaction_date, status, payment_method, upi_app) 
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          userId,
          category_id,
          parseFloat(amount),
          description || `Payment for ${category.name}`,
          transaction_date || new Date().toISOString(),
          status || 'user-confirmed',
          payment_method || 'upi',
          upi_app || 'gpay'
        ],
        function(err) {
          if (err) {
            console.error('Database error creating transaction:', err);
            return res.status(500).json({ error: 'Database error occurred' });
          }

          // Invalidate finance state cache
          FinanceStateService.invalidateCache(userId);

          res.json({
            success: true,
            transaction: {
              id: this.lastID,
              category_id,
              amount: parseFloat(amount),
              description: description || `Payment for ${category.name}`,
              status: status || 'user-confirmed',
              created_at: new Date().toISOString()
            }
          });
        }
      );
    }
  );
});

// Record fixed expense transaction
router.post('/fixed-expense', authenticateToken, (req, res) => {
  const { fixedExpenseId, amount, description, paymentMethod, upiApp, transactionDate, status } = req.body;
  const userId = req.user.userId;

  if (!fixedExpenseId || !amount || amount <= 0) {
    return res.status(400).json({ error: 'Fixed expense ID and valid amount are required' });
  }

  const db = getDatabase();

  // First, verify the fixed expense belongs to the user
  db.get(
    'SELECT * FROM fixed_expenses WHERE id = ? AND user_id = ? AND is_active = 1',
    [fixedExpenseId, userId],
    (err, fixedExpense) => {
      if (err) {
        console.error('Database error fetching fixed expense:', err);
        return res.status(500).json({ error: 'Database error occurred' });
      }

      if (!fixedExpense) {
        return res.status(404).json({ error: 'Fixed expense not found' });
      }

      // Create a transaction record for the fixed expense payment
      // We'll use a special category_id format to distinguish fixed expense transactions
      db.run(
        `INSERT INTO transactions (user_id, category_id, amount, description, transaction_date, status, payment_method, upi_app) 
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          userId,
          -1000 - fixedExpenseId, // Special negative ID format for fixed expenses
          parseFloat(amount),
          description || `Payment for ${fixedExpense.category_name}`,
          transactionDate || new Date().toISOString(),
          status || 'user-confirmed',
          paymentMethod || 'upi',
          upiApp || 'gpay'
        ],
        function(err) {
          if (err) {
            console.error('Database error creating fixed expense transaction:', err);
            return res.status(500).json({ error: 'Database error occurred' });
          }

          // Invalidate finance state cache
          FinanceStateService.invalidateCache(userId);

          res.json({
            success: true,
            transaction: {
              id: this.lastID,
              fixedExpenseId,
              amount: parseFloat(amount),
              description: description || `Payment for ${fixedExpense.category_name}`,
              status: status || 'user-confirmed',
              created_at: new Date().toISOString()
            }
          });
        }
      );
    }
  );
});

// Get all transactions for user
router.get('/', authenticateToken, (req, res) => {
  const { page = 1, limit = 20, status, categoryId, period } = req.query;
  const offset = (page - 1) * limit;
  const db = getDatabase();

  let whereClause = 'WHERE t.user_id = ?';
  let queryParams = [req.user.userId];

  // Add filters
  if (status) {
    whereClause += ' AND t.status = ?';
    queryParams.push(status);
  }

  if (categoryId) {
    whereClause += ' AND t.category_id = ?';
    queryParams.push(categoryId);
  }

  if (period) {
    const now = new Date();
    let startDate;
    
    switch (period) {
      case 'week':
        startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        break;
      case 'month':
        startDate = new Date(now.getFullYear(), now.getMonth(), 1);
        break;
      case 'year':
        startDate = new Date(now.getFullYear(), 0, 1);
        break;
    }
    
    if (startDate) {
      whereClause += ' AND t.created_at >= ?';
      queryParams.push(startDate.toISOString());
    }
  }

  const query = `
    SELECT 
      t.*,
      CASE 
        WHEN t.category_id < 0 THEN fe.category_name
        ELSE c.name 
      END as category_name,
      CASE 
        WHEN t.category_id < 0 THEN '#EF4444'
        ELSE c.color 
      END as category_color
    FROM transactions t
    LEFT JOIN categories c ON t.category_id = c.id AND t.category_id > 0
    LEFT JOIN fixed_expenses fe ON (-1000 - t.category_id) = fe.id AND t.category_id < 0
    ${whereClause}
    ORDER BY t.created_at DESC
    LIMIT ? OFFSET ?
  `;

  queryParams.push(parseInt(limit), parseInt(offset));

  db.all(query, queryParams, (err, transactions) => {
    if (err) {
      console.error('Database error fetching transactions:', err);
      return res.status(500).json({ error: 'Database error occurred' });
    }

    // Get total count for pagination
    const countQuery = `
      SELECT COUNT(*) as total
      FROM transactions t
      ${whereClause}
    `;

    db.get(countQuery, queryParams.slice(0, -2), (err, countResult) => {
      if (err) {
        console.error('Database error counting transactions:', err);
        return res.status(500).json({ error: 'Database error occurred' });
      }

      const total = countResult.total;
      const totalPages = Math.ceil(total / limit);

      res.json({
        transactions,
        pagination: {
          currentPage: parseInt(page),
          totalPages,
          totalItems: total,
          itemsPerPage: parseInt(limit),
          hasNextPage: page < totalPages,
          hasPrevPage: page > 1
        }
      });
    });
  });
});

// Get transaction by ID
router.get('/:id', authenticateToken, (req, res) => {
  const transactionId = req.params.id;
  const db = getDatabase();

  db.get(
    'SELECT * FROM transactions WHERE id = ? AND user_id = ?',
    [transactionId, req.user.userId],
    (err, transaction) => {
      if (err) {
        console.error('Database error fetching transaction:', err);
        return res.status(500).json({ error: 'Database error occurred' });
      }

      if (!transaction) {
        return res.status(404).json({ error: 'Transaction not found' });
      }

      res.json({ transaction });
    }
  );
});

// Delete transaction
router.delete('/:id', authenticateToken, (req, res) => {
  const transactionId = req.params.id;
  const db = getDatabase();

  db.run(
    'DELETE FROM transactions WHERE id = ? AND user_id = ?',
    [transactionId, req.user.userId],
    function(err) {
      if (err) {
        console.error('Database error deleting transaction:', err);
        return res.status(500).json({ error: 'Database error occurred' });
      }

      if (this.changes === 0) {
        return res.status(404).json({ error: 'Transaction not found' });
      }

      // Invalidate finance state cache
      FinanceStateService.invalidateCache(req.user.userId);

      res.json({ 
        success: true,
        message: 'Transaction deleted successfully' 
      });
    }
  );
});

module.exports = router;