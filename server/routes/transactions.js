const express = require('express');
const { getDatabase } = require('../database/init');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

// Get all transactions for user
router.get('/', authenticateToken, (req, res) => {
  const { page = 1, limit = 20, status, categoryId, period } = req.query;
  const offset = (page - 1) * limit;
  const db = getDatabase();

  let query = `
    SELECT t.*, c.name as category_name, c.color as category_color 
    FROM transactions t 
    JOIN categories c ON t.category_id = c.id 
    WHERE t.user_id = ?
  `;
  const params = [req.user.userId];

  // Add period filter
  if (period) {
    let dateFilter = '';
    switch (period) {
      case 'weekly':
        dateFilter = `AND t.created_at >= date('now', '-7 days')`;
        break;
      case 'monthly':
        dateFilter = `AND t.created_at >= date('now', '-1 month')`;
        break;
      case 'yearly':
        dateFilter = `AND t.created_at >= date('now', '-1 year')`;
        break;
      default:
        // No additional filter for 'all' or invalid period
        break;
    }
    if (dateFilter) {
      query += ` ${dateFilter}`;
    }
  }

  // Add other filters
  if (status) {
    query += ' AND t.status = ?';
    params.push(status);
  }

  if (categoryId) {
    query += ' AND t.category_id = ?';
    params.push(categoryId);
  }

  query += ' ORDER BY t.created_at DESC LIMIT ? OFFSET ?';
  params.push(parseInt(limit), parseInt(offset));

  db.all(query, params, (err, transactions) => {
    if (err) {
      console.error('Database error fetching transactions:', err);
      return res.status(500).json({ error: 'Database error occurred' });
    }

    // Get total count for pagination
    let countQuery = 'SELECT COUNT(*) as total FROM transactions WHERE user_id = ?';
    const countParams = [req.user.userId];

    // Apply same period filter to count query
    if (period) {
      let dateFilter = '';
      switch (period) {
        case 'weekly':
          dateFilter = `AND created_at >= date('now', '-7 days')`;
          break;
        case 'monthly':
          dateFilter = `AND created_at >= date('now', '-1 month')`;
          break;
        case 'yearly':
          dateFilter = `AND created_at >= date('now', '-1 year')`;
          break;
      }
      if (dateFilter) {
        countQuery += ` ${dateFilter}`;
      }
    }

    if (status) {
      countQuery += ' AND status = ?';
      countParams.push(status);
    }

    if (categoryId) {
      countQuery += ' AND category_id = ?';
      countParams.push(categoryId);
    }

    db.get(countQuery, countParams, (err, countResult) => {
      if (err) {
        console.error('Database error counting transactions:', err);
        return res.status(500).json({ error: 'Database error occurred' });
      }

      res.json({
        transactions,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total: countResult.total,
          pages: Math.ceil(countResult.total / limit)
        },
        period: period || 'all'
      });
    });
  });
});

// Get transaction by ID
router.get('/:id', authenticateToken, (req, res) => {
  const transactionId = req.params.id;
  const db = getDatabase();

  db.get(
    `SELECT t.*, c.name as category_name, c.color as category_color 
     FROM transactions t 
     JOIN categories c ON t.category_id = c.id 
     WHERE t.id = ? AND t.user_id = ?`,
    [transactionId, req.user.userId],
    (err, transaction) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }

      if (!transaction) {
        return res.status(404).json({ error: 'Transaction not found' });
      }

      res.json({ transaction });
    }
  );
});

// Get spending summary
router.get('/summary/monthly', authenticateToken, (req, res) => {
  const { year, month } = req.query;
  const db = getDatabase();

  let dateFilter = '';
  const params = [req.user.userId];

  if (year && month) {
    dateFilter = `AND strftime('%Y-%m', t.created_at) = ?`;
    params.push(`${year}-${month.padStart(2, '0')}`);
  } else {
    // Current month by default
    dateFilter = `AND strftime('%Y-%m', t.created_at) = strftime('%Y-%m', 'now')`;
  }

  const query = `
    SELECT 
      c.name as category_name,
      c.color as category_color,
      c.allocation_percentage,
      c.current_balance,
      SUM(CASE WHEN t.status = 'success' THEN t.amount ELSE 0 END) as spent_amount,
      COUNT(CASE WHEN t.status = 'success' THEN 1 END) as transaction_count
    FROM categories c
    LEFT JOIN transactions t ON c.id = t.category_id ${dateFilter}
    WHERE c.user_id = ?
    GROUP BY c.id, c.name, c.color, c.allocation_percentage, c.current_balance
    ORDER BY c.created_at ASC
  `;

  db.all(query, params, (err, summary) => {
    if (err) {
      return res.status(500).json({ error: 'Database error' });
    }

    // Calculate totals
    const totalSpent = summary.reduce((sum, cat) => sum + (cat.spent_amount || 0), 0);
    const totalBalance = summary.reduce((sum, cat) => sum + cat.current_balance, 0);
    const totalTransactions = summary.reduce((sum, cat) => sum + cat.transaction_count, 0);

    res.json({
      summary,
      totals: {
        spent: totalSpent,
        balance: totalBalance,
        transactions: totalTransactions
      }
    });
  });
});

module.exports = router;