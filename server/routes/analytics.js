const express = require('express');
const { getDatabase } = require('../database/init');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

// Get comprehensive analytics data
router.get('/', authenticateToken, (req, res) => {
  const { period = 'monthly' } = req.query;
  const db = getDatabase();

  // Get user's monthly salary
  db.get('SELECT monthly_salary FROM users WHERE id = ?', [req.user.userId], (err, user) => {
    if (err) {
      console.error('Database error fetching user:', err);
      return res.status(500).json({ error: 'Database error occurred' });
    }

    if (!user || !user.monthly_salary) {
      return res.status(400).json({ error: 'Monthly salary not set' });
    }

    // Get all categories for the user
    db.all('SELECT * FROM categories WHERE user_id = ? ORDER BY name', [req.user.userId], (err, categories) => {
      if (err) {
        console.error('Database error fetching categories:', err);
        return res.status(500).json({ error: 'Database error occurred' });
      }

      // Get all transactions for the user
      db.all(
        `SELECT t.*, c.name as category_name, c.color as category_color 
         FROM transactions t 
         JOIN categories c ON t.category_id = c.id 
         WHERE t.user_id = ? AND t.status = 'user-confirmed'
         ORDER BY t.created_at DESC`,
        [req.user.userId],
        (err, transactions) => {
          if (err) {
            console.error('Database error fetching transactions:', err);
            return res.status(500).json({ error: 'Database error occurred' });
          }

          // Calculate analytics
          const analytics = calculateAnalytics(categories, transactions, user.monthly_salary, period);
          
          res.json({
            success: true,
            analytics,
            period,
            monthlySalary: user.monthly_salary
          });
        }
      );
    });
  });
});

// Get spending trends for charts
router.get('/trends', authenticateToken, (req, res) => {
  const { period = 'monthly', months = 6 } = req.query;
  const db = getDatabase();

  let dateFilter = '';
  const monthsBack = parseInt(months) || 6;
  
  if (period === 'weekly') {
    dateFilter = `AND t.created_at >= date('now', '-${monthsBack * 4} weeks')`;
  } else if (period === 'yearly') {
    dateFilter = `AND t.created_at >= date('now', '-${monthsBack} years')`;
  } else {
    dateFilter = `AND t.created_at >= date('now', '-${monthsBack} months')`;
  }

  const query = `
    SELECT 
      DATE(t.created_at) as date,
      SUM(t.amount) as daily_spending,
      COUNT(t.id) as transaction_count,
      c.name as category_name,
      c.color as category_color
    FROM transactions t
    JOIN categories c ON t.category_id = c.id
    WHERE t.user_id = ? AND t.status = 'user-confirmed' ${dateFilter}
    GROUP BY DATE(t.created_at), c.id
    ORDER BY t.created_at DESC
  `;

  db.all(query, [req.user.userId], (err, results) => {
    if (err) {
      console.error('Database error fetching trends:', err);
      return res.status(500).json({ error: 'Database error occurred' });
    }

    res.json({
      success: true,
      trends: results,
      period
    });
  });
});

// Get category-wise detailed analytics
router.get('/categories', authenticateToken, (req, res) => {
  const { period = 'monthly' } = req.query;
  const db = getDatabase();

  db.get('SELECT monthly_salary FROM users WHERE id = ?', [req.user.userId], (err, user) => {
    if (err) {
      return res.status(500).json({ error: 'Database error occurred' });
    }

    if (!user || !user.monthly_salary) {
      return res.status(400).json({ error: 'Monthly salary not set' });
    }

    const query = `
      SELECT 
        c.*,
        COALESCE(SUM(t.amount), 0) as total_spent,
        COUNT(t.id) as transaction_count,
        MAX(t.created_at) as last_transaction
      FROM categories c
      LEFT JOIN transactions t ON c.id = t.category_id AND t.status = 'user-confirmed'
      WHERE c.user_id = ?
      GROUP BY c.id
      ORDER BY total_spent DESC
    `;

    db.all(query, [req.user.userId], (err, results) => {
      if (err) {
        console.error('Database error fetching category analytics:', err);
        return res.status(500).json({ error: 'Database error occurred' });
      }

      const categoryAnalytics = results.map(category => {
        const budgetAmount = category.allocation_type === 'percentage' 
          ? (user.monthly_salary * category.allocation_percentage) / 100
          : category.fixed_amount;

        return {
          ...category,
          budget_amount: budgetAmount,
          usage_percentage: budgetAmount > 0 ? (category.total_spent / budgetAmount) * 100 : 0,
          is_overspent: category.total_spent > budgetAmount,
          remaining_budget: Math.max(0, budgetAmount - category.total_spent)
        };
      });

      res.json({
        success: true,
        categories: categoryAnalytics,
        monthlySalary: user.monthly_salary
      });
    });
  });
});

function calculateAnalytics(categories, transactions, monthlySalary, period) {
  const now = new Date();
  let periodStart;

  // Calculate period start date
  switch (period) {
    case 'weekly':
      periodStart = new Date(now.getTime() - (7 * 24 * 60 * 60 * 1000));
      break;
    case 'yearly':
      periodStart = new Date(now.getFullYear() - 1, now.getMonth(), now.getDate());
      break;
    default: // monthly
      periodStart = new Date(now.getFullYear(), now.getMonth() - 1, now.getDate());
  }

  // Filter transactions for the period
  const periodTransactions = transactions.filter(txn => 
    new Date(txn.created_at) >= periodStart
  );

  // Calculate category spending
  const categorySpending = categories.map(category => {
    const categoryTxns = periodTransactions.filter(txn => txn.category_id === category.id);
    const totalSpent = categoryTxns.reduce((sum, txn) => sum + txn.amount, 0);
    const budgetAmount = category.allocation_type === 'percentage' 
      ? (monthlySalary * category.allocation_percentage) / 100
      : category.fixed_amount;

    return {
      id: category.id,
      name: category.name,
      color: category.color,
      spent: totalSpent,
      budget: budgetAmount,
      percentage: budgetAmount > 0 ? (totalSpent / budgetAmount) * 100 : 0,
      isOverspent: totalSpent > budgetAmount,
      transactions: categoryTxns.length,
      lastTransaction: categoryTxns.length > 0 ? categoryTxns[0].created_at : null
    };
  });

  // Calculate totals
  const totalSpent = periodTransactions.reduce((sum, txn) => sum + txn.amount, 0);
  const totalBudget = categories.reduce((sum, cat) => {
    const budgetAmount = cat.allocation_type === 'percentage' 
      ? (monthlySalary * cat.allocation_percentage) / 100
      : cat.fixed_amount;
    return sum + budgetAmount;
  }, 0);

  // Generate insights
  const insights = [];
  
  // Overspending insights
  const overspentCategories = categorySpending.filter(cat => cat.isOverspent && cat.spent > 0);
  if (overspentCategories.length > 0) {
    const totalOverspent = overspentCategories.reduce((sum, cat) => sum + (cat.spent - cat.budget), 0);
    insights.push({
      type: 'warning',
      title: 'Budget Exceeded',
      message: `${overspentCategories.length} categories exceeded budget by ₹${totalOverspent.toLocaleString('en-IN')} total`,
      categories: overspentCategories.map(cat => cat.name)
    });
  }

  // Savings insights
  const totalSavings = totalBudget - totalSpent;
  if (totalSavings > 0) {
    insights.push({
      type: 'success',
      title: 'Money Saved',
      message: `You saved ₹${totalSavings.toLocaleString('en-IN')} this ${period}`,
      percentage: ((totalSavings / totalBudget) * 100).toFixed(1)
    });
  }

  // Spending pattern insights
  const topSpendingCategory = categorySpending.reduce((max, cat) => 
    cat.spent > max.spent ? cat : max, { spent: 0 }
  );

  if (topSpendingCategory.spent > 0) {
    insights.push({
      type: 'info',
      title: 'Top Spending Category',
      message: `${topSpendingCategory.name} accounts for ${((topSpendingCategory.spent / totalSpent) * 100).toFixed(1)}% of your spending`,
      amount: topSpendingCategory.spent
    });
  }

  return {
    period,
    totalSpent,
    totalBudget,
    totalSavings,
    budgetUtilization: totalBudget > 0 ? (totalSpent / totalBudget) * 100 : 0,
    transactionCount: periodTransactions.length,
    averageTransaction: periodTransactions.length > 0 ? totalSpent / periodTransactions.length : 0,
    categorySpending,
    insights,
    periodStart: periodStart.toISOString(),
    periodEnd: now.toISOString()
  };
}

module.exports = router;