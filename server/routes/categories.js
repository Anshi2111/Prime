const express = require('express');
const { body, validationResult } = require('express-validator');
const { getDatabase } = require('../database/init');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

// Get all categories for user
router.get('/', authenticateToken, (req, res) => {
  const db = getDatabase();
  
  db.all(
    'SELECT * FROM categories WHERE user_id = ? ORDER BY created_at ASC',
    [req.user.userId],
    (err, categories) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }
      
      res.json({ categories });
    }
  );
});

// Create new category
router.post('/', [
  authenticateToken,
  body('name').trim().isLength({ min: 1, max: 50 }),
  body('allocationType').isIn(['percentage', 'fixed']),
  body('allocationPercentage').optional().isFloat({ min: 0, max: 100 }),
  body('fixedAmount').optional().isFloat({ min: 0 }),
  body('color').optional().isHexColor()
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const { 
    name, 
    allocationType, 
    allocationPercentage = 0, 
    fixedAmount = 0, 
    color = '#3B82F6' 
  } = req.body;
  const db = getDatabase();

  // Validate allocation values
  if (allocationType === 'percentage' && !allocationPercentage) {
    return res.status(400).json({ error: 'Percentage value is required for percentage-based allocation' });
  }
  
  if (allocationType === 'fixed' && !fixedAmount) {
    return res.status(400).json({ error: 'Fixed amount is required for fixed-amount allocation' });
  }

  // Get user's monthly salary and existing allocations
  db.get('SELECT monthly_salary FROM users WHERE id = ?', [req.user.userId], (err, user) => {
    if (err) {
      return res.status(500).json({ error: 'Database error' });
    }

    if (!user || !user.monthly_salary) {
      return res.status(400).json({ error: 'Monthly salary must be set before creating categories' });
    }

    // Check total allocations
    db.get(
      `SELECT 
        SUM(CASE WHEN allocation_type = 'percentage' THEN allocation_percentage ELSE 0 END) as total_percentage,
        SUM(CASE WHEN allocation_type = 'fixed' THEN fixed_amount ELSE 0 END) as total_fixed
       FROM categories WHERE user_id = ?`,
      [req.user.userId],
      (err, result) => {
        if (err) {
          return res.status(500).json({ error: 'Database error' });
        }

        const currentPercentage = result.total_percentage || 0;
        const currentFixed = result.total_fixed || 0;

        // Validate new allocation doesn't exceed limits
        if (allocationType === 'percentage') {
          if (currentPercentage + allocationPercentage > 100) {
            return res.status(400).json({ 
              error: `Total percentage allocation cannot exceed 100%. Current: ${currentPercentage}%` 
            });
          }
        } else {
          const percentageAmount = (user.monthly_salary * currentPercentage) / 100;
          if (percentageAmount + currentFixed + fixedAmount > user.monthly_salary) {
            return res.status(400).json({ 
              error: 'Total allocation cannot exceed monthly salary' 
            });
          }
        }

        // Calculate initial balance
        let initialBalance;
        if (allocationType === 'percentage') {
          initialBalance = (user.monthly_salary * allocationPercentage) / 100;
        } else {
          initialBalance = fixedAmount;
        }

        db.run(
          'INSERT INTO categories (user_id, name, allocation_type, allocation_percentage, fixed_amount, current_balance, color) VALUES (?, ?, ?, ?, ?, ?, ?)',
          [req.user.userId, name, allocationType, allocationPercentage, fixedAmount, initialBalance, color],
          function(err) {
            if (err) {
              return res.status(500).json({ error: 'Failed to create category' });
            }

            res.status(201).json({
              message: 'Category created successfully',
              category: {
                id: this.lastID,
                name,
                allocation_type: allocationType,
                allocation_percentage: allocationPercentage,
                fixed_amount: fixedAmount,
                current_balance: initialBalance,
                color
              }
            });
          }
        );
      }
    );
  });
});

// Update category
router.put('/:id', [
  authenticateToken,
  body('name').optional().trim().isLength({ min: 1, max: 50 }),
  body('allocationPercentage').optional().isFloat({ min: 0, max: 100 }),
  body('color').optional().isHexColor()
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const categoryId = req.params.id;
  const updates = req.body;
  const db = getDatabase();

  // Verify category belongs to user
  db.get(
    'SELECT * FROM categories WHERE id = ? AND user_id = ?',
    [categoryId, req.user.userId],
    (err, category) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }

      if (!category) {
        return res.status(404).json({ error: 'Category not found' });
      }

      // If updating allocation percentage, check total doesn't exceed 100%
      if (updates.allocationPercentage !== undefined) {
        db.get(
          'SELECT SUM(allocation_percentage) as total FROM categories WHERE user_id = ? AND id != ?',
          [req.user.userId, categoryId],
          (err, result) => {
            if (err) {
              return res.status(500).json({ error: 'Database error' });
            }

            const otherCategoriesTotal = result.total || 0;
            if (otherCategoriesTotal + updates.allocationPercentage > 100) {
              return res.status(400).json({ 
                error: 'Total allocation cannot exceed 100%' 
              });
            }

            updateCategory();
          }
        );
      } else {
        updateCategory();
      }

      function updateCategory() {
        const fields = [];
        const values = [];

        Object.keys(updates).forEach(key => {
          if (key === 'name') {
            fields.push('name = ?');
            values.push(updates[key]);
          } else if (key === 'allocationPercentage') {
            fields.push('allocation_percentage = ?');
            values.push(updates[key]);
          } else if (key === 'color') {
            fields.push('color = ?');
            values.push(updates[key]);
          }
        });

        if (fields.length === 0) {
          return res.status(400).json({ error: 'No valid fields to update' });
        }

        fields.push('updated_at = CURRENT_TIMESTAMP');
        values.push(categoryId, req.user.userId);

        db.run(
          `UPDATE categories SET ${fields.join(', ')} WHERE id = ? AND user_id = ?`,
          values,
          function(err) {
            if (err) {
              return res.status(500).json({ error: 'Failed to update category' });
            }

            res.json({ message: 'Category updated successfully' });
          }
        );
      }
    }
  );
});

// Delete category
router.delete('/:id', authenticateToken, (req, res) => {
  const categoryId = req.params.id;
  const db = getDatabase();

  // Check if category has transactions
  db.get(
    'SELECT COUNT(*) as count FROM transactions WHERE category_id = ?',
    [categoryId],
    (err, result) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }

      if (result.count > 0) {
        return res.status(400).json({ 
          error: 'Cannot delete category with existing transactions' 
        });
      }

      // Delete category
      db.run(
        'DELETE FROM categories WHERE id = ? AND user_id = ?',
        [categoryId, req.user.userId],
        function(err) {
          if (err) {
            return res.status(500).json({ error: 'Failed to delete category' });
          }

          if (this.changes === 0) {
            return res.status(404).json({ error: 'Category not found' });
          }

          res.json({ message: 'Category deleted successfully' });
        }
      );
    }
  );
});

module.exports = router;