const express = require('express');
const { body, validationResult } = require('express-validator');
const { getDatabase } = require('../database/init');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

// Get budget summary
router.get('/summary', authenticateToken, (req, res) => {
  const db = getDatabase();
  
  // Get user salary
  db.get('SELECT monthly_salary FROM users WHERE id = ?', [req.user.userId], (err, user) => {
    if (err) {
      return res.status(500).json({ error: 'Database error' });
    }

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Get categories summary
    db.all(
      `SELECT 
        COUNT(*) as total_categories,
        SUM(CASE WHEN allocation_type = 'percentage' THEN allocation_percentage ELSE 0 END) as total_percentage,
        SUM(CASE WHEN allocation_type = 'fixed' THEN fixed_amount ELSE 0 END) as total_fixed,
        SUM(current_balance) as total_balance
       FROM categories WHERE user_id = ?`,
      [req.user.userId],
      (err, summary) => {
        if (err) {
          return res.status(500).json({ error: 'Database error' });
        }

        const summaryData = summary[0] || {
          total_categories: 0,
          total_percentage: 0,
          total_fixed: 0,
          total_balance: 0
        };

        const monthlySalary = user.monthly_salary || 0;
        const percentageAllocated = (monthlySalary * summaryData.total_percentage) / 100;
        const totalAllocated = percentageAllocated + summaryData.total_fixed;
        const availableBalance = monthlySalary - totalAllocated;

        res.json({
          monthlySalary,
          totalCategories: summaryData.total_categories,
          totalPercentage: summaryData.total_percentage,
          totalFixed: summaryData.total_fixed,
          totalAllocated,
          availableBalance,
          currentBalance: summaryData.total_balance
        });
      }
    );
  });
});

// Create default budget plan
router.post('/create-default', authenticateToken, (req, res) => {
  const db = getDatabase();

  // Check if user has salary set
  db.get('SELECT monthly_salary FROM users WHERE id = ?', [req.user.userId], (err, user) => {
    if (err) {
      console.error('Database error fetching user:', err);
      return res.status(500).json({ error: 'Database error occurred. Please try again.' });
    }

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    if (!user.monthly_salary || user.monthly_salary <= 0) {
      return res.status(400).json({ 
        error: 'Monthly salary must be set and greater than 0 before creating budget plan. Please update your profile first.' 
      });
    }

    // Check if user already has categories
    db.get('SELECT COUNT(*) as count FROM categories WHERE user_id = ?', [req.user.userId], (err, result) => {
      if (err) {
        console.error('Database error checking existing categories:', err);
        return res.status(500).json({ error: 'Database error occurred. Please try again.' });
      }

      if (result.count > 0) {
        return res.status(400).json({ 
          error: 'You already have budget categories. Delete existing categories first or use the recalculate option.' 
        });
      }

      // Create default categories as specified for SmartKharch
      const defaultCategories = [
        { name: 'Food', percentage: 25, color: '#F59E0B' },
        { name: 'Shopping', percentage: 20, color: '#EF4444' },
        { name: 'Savings', percentage: 25, color: '#3B82F6' },
        { name: 'Health', percentage: 10, color: '#10B981' },
        { name: 'Travel', percentage: 15, color: '#8B5CF6' },
        { name: 'Others', percentage: 5, color: '#6B7280' }
      ];

      // Validate total percentage is 100%
      const totalPercentage = defaultCategories.reduce((sum, cat) => sum + cat.percentage, 0);
      if (totalPercentage !== 100) {
        return res.status(500).json({ error: 'Internal error: Default categories do not sum to 100%' });
      }

      let categoriesCreated = 0;
      const createdCategories = [];
      let hasError = false;

      defaultCategories.forEach(category => {
        if (hasError) return;

        const balance = Math.round((user.monthly_salary * category.percentage) / 100);
        
        db.run(
          'INSERT INTO categories (user_id, name, allocation_type, allocation_percentage, current_balance, color, is_default, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, datetime("now"))',
          [req.user.userId, category.name, 'percentage', category.percentage, balance, category.color, true],
          function(err) {
            if (err) {
              console.error('Error creating default category:', err);
              hasError = true;
              return res.status(500).json({ error: `Failed to create category: ${category.name}. Please try again.` });
            }

            createdCategories.push({
              id: this.lastID,
              name: category.name,
              allocation_type: 'percentage',
              allocation_percentage: category.percentage,
              current_balance: balance,
              color: category.color,
              is_default: true
            });

            categoriesCreated++;
            if (categoriesCreated === defaultCategories.length && !hasError) {
              res.status(201).json({
                message: 'Default budget plan created successfully',
                categories: createdCategories,
                totalAllocated: user.monthly_salary,
                availableBalance: 0
              });
            }
          }
        );
      });
    });
  });
});

// Recalculate all category balances
router.post('/recalculate', authenticateToken, (req, res) => {
  const db = getDatabase();

  // Get user salary
  db.get('SELECT monthly_salary FROM users WHERE id = ?', [req.user.userId], (err, user) => {
    if (err) {
      console.error('Database error fetching user:', err);
      return res.status(500).json({ error: 'Database error occurred. Please try again.' });
    }

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    if (!user.monthly_salary || user.monthly_salary <= 0) {
      return res.status(400).json({ error: 'Monthly salary must be set before recalculating budget' });
    }

    // Get all categories
    db.all('SELECT * FROM categories WHERE user_id = ?', [req.user.userId], (err, categories) => {
      if (err) {
        console.error('Database error fetching categories:', err);
        return res.status(500).json({ error: 'Database error occurred. Please try again.' });
      }

      if (categories.length === 0) {
        return res.json({ 
          message: 'No categories found to recalculate. Create some budget categories first.',
          categories: [] 
        });
      }

      // Validate total allocation doesn't exceed 100%
      const totalPercentage = categories
        .filter(cat => cat.allocation_type === 'percentage')
        .reduce((sum, cat) => sum + cat.allocation_percentage, 0);
      
      const totalFixed = categories
        .filter(cat => cat.allocation_type === 'fixed')
        .reduce((sum, cat) => sum + cat.fixed_amount, 0);

      const percentageAmount = (user.monthly_salary * totalPercentage) / 100;
      const totalAllocated = percentageAmount + totalFixed;

      if (totalAllocated > user.monthly_salary) {
        return res.status(400).json({ 
          error: `Total budget allocation (₹${totalAllocated.toLocaleString('en-IN')}) exceeds monthly salary (₹${user.monthly_salary.toLocaleString('en-IN')}). Please adjust your categories.`,
          totalAllocated,
          monthlySalary: user.monthly_salary,
          excess: totalAllocated - user.monthly_salary
        });
      }

      let updatedCount = 0;
      const updatedCategories = [];
      let hasError = false;

      categories.forEach(category => {
        if (hasError) return;

        let newBalance;
        
        if (category.allocation_type === 'percentage') {
          newBalance = Math.round((user.monthly_salary * category.allocation_percentage) / 100);
        } else {
          newBalance = category.fixed_amount;
        }

        // Get spent amount for this category
        db.get(
          'SELECT COALESCE(SUM(amount), 0) as spent FROM transactions WHERE category_id = ? AND status = "user-confirmed"',
          [category.id],
          (err, spentResult) => {
            if (err) {
              console.error('Error calculating spent amount:', err);
              hasError = true;
              return res.status(500).json({ error: 'Failed to calculate spent amounts. Please try again.' });
            }

            const spentAmount = spentResult.spent || 0;
            const finalBalance = Math.max(0, newBalance - spentAmount);

            db.run(
              'UPDATE categories SET current_balance = ?, updated_at = datetime("now") WHERE id = ?',
              [finalBalance, category.id],
              (err) => {
                if (err) {
                  console.error('Error updating category balance:', err);
                  hasError = true;
                  return res.status(500).json({ error: 'Failed to update category balances. Please try again.' });
                }

                updatedCategories.push({
                  ...category,
                  current_balance: finalBalance,
                  allocated_amount: newBalance,
                  spent_amount: spentAmount
                });

                updatedCount++;
                if (updatedCount === categories.length && !hasError) {
                  res.json({
                    message: 'Category balances recalculated successfully',
                    categories: updatedCategories,
                    summary: {
                      totalAllocated,
                      availableBalance: user.monthly_salary - totalAllocated,
                      monthlySalary: user.monthly_salary
                    }
                  });
                }
              }
            );
          }
        );
      });
    });
  });
});

// Validate budget allocation
router.post('/validate', authenticateToken, [
  body('categories').isArray().withMessage('Categories must be an array'),
  body('categories.*.name').notEmpty().withMessage('Category name is required'),
  body('categories.*.allocation_type').isIn(['percentage', 'fixed']).withMessage('Invalid allocation type'),
  body('categories.*.allocation_percentage').optional().isFloat({ min: 0, max: 100 }).withMessage('Percentage must be between 0 and 100'),
  body('categories.*.fixed_amount').optional().isFloat({ min: 0 }).withMessage('Fixed amount must be positive')
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ 
      error: 'Validation failed',
      details: errors.array().map(err => err.msg)
    });
  }

  const { categories } = req.body;
  const db = getDatabase();

  // Get user salary
  db.get('SELECT monthly_salary FROM users WHERE id = ?', [req.user.userId], (err, user) => {
    if (err) {
      return res.status(500).json({ error: 'Database error occurred' });
    }

    if (!user || !user.monthly_salary) {
      return res.status(400).json({ error: 'Monthly salary must be set before validating budget' });
    }

    // Calculate totals
    let totalPercentage = 0;
    let totalFixed = 0;
    const validationErrors = [];

    categories.forEach((category, index) => {
      if (category.allocation_type === 'percentage') {
        if (!category.allocation_percentage && category.allocation_percentage !== 0) {
          validationErrors.push(`Category ${index + 1}: Percentage allocation is required`);
        } else {
          totalPercentage += category.allocation_percentage;
        }
      } else if (category.allocation_type === 'fixed') {
        if (!category.fixed_amount && category.fixed_amount !== 0) {
          validationErrors.push(`Category ${index + 1}: Fixed amount is required`);
        } else {
          totalFixed += category.fixed_amount;
        }
      }
    });

    if (validationErrors.length > 0) {
      return res.status(400).json({ 
        error: 'Category validation failed',
        details: validationErrors
      });
    }

    // Check if total allocation exceeds salary
    if (totalPercentage > 100) {
      return res.status(400).json({ 
        error: `Total percentage allocation (${totalPercentage}%) exceeds 100%`,
        totalPercentage,
        excess: totalPercentage - 100
      });
    }

    const percentageAmount = (user.monthly_salary * totalPercentage) / 100;
    const totalAllocated = percentageAmount + totalFixed;

    if (totalAllocated > user.monthly_salary) {
      return res.status(400).json({ 
        error: `Total budget allocation (₹${totalAllocated.toLocaleString('en-IN')}) exceeds monthly salary (₹${user.monthly_salary.toLocaleString('en-IN')})`,
        totalAllocated,
        monthlySalary: user.monthly_salary,
        excess: totalAllocated - user.monthly_salary,
        breakdown: {
          percentageAmount,
          fixedAmount: totalFixed,
          totalPercentage
        }
      });
    }

    // Validation passed
    res.json({
      valid: true,
      message: 'Budget allocation is valid',
      summary: {
        totalPercentage,
        totalFixed,
        percentageAmount,
        totalAllocated,
        availableBalance: user.monthly_salary - totalAllocated,
        monthlySalary: user.monthly_salary
      }
    });
  });
});

module.exports = router;