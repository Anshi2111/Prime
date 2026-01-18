const express = require('express');
const { body, validationResult } = require('express-validator');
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
  body('allocation_type').isIn(['percentage', 'fixed']),
  body('allocation_percentage').optional().isFloat({ min: 0, max: 100 }),
  body('fixed_amount').optional().isFloat({ min: 0 }),
  body('color').optional().isHexColor()
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const { 
    name, 
    allocation_type, 
    allocation_percentage = 0, 
    fixed_amount = 0, 
    color = '#3B82F6' 
  } = req.body;
  const db = getDatabase();
  const validationService = getValidationService();

  try {
    // Validate allocation values
    if (allocation_type === 'percentage' && !allocation_percentage) {
      return res.status(400).json({ error: 'Percentage value is required for percentage-based allocation' });
    }
    
    if (allocation_type === 'fixed' && !fixed_amount) {
      return res.status(400).json({ error: 'Fixed amount is required for fixed-amount allocation' });
    }

    // Get existing categories for validation
    const existingCategories = await new Promise((resolve, reject) => {
      db.all('SELECT * FROM categories WHERE user_id = ?', [req.user.userId], (err, rows) => {
        if (err) reject(err);
        else resolve(rows || []);
      });
    });

    // Validate using expense-based validation service
    const validation = await validationService.validateVariableExpenseCategory(
      req.user.userId,
      { allocation_type, allocation_percentage, fixed_amount },
      existingCategories
    );

    if (!validation.isValid) {
      logger.warn('Variable expense category validation failed', {
        userId: req.user.userId,
        categoryData: { name, allocation_type, allocation_percentage, fixed_amount },
        error: validation.error,
        code: validation.code
      });
      
      return res.status(400).json({ 
        error: validation.error,
        code: validation.code,
        details: validation.details
      });
    }

    // Calculate initial balance using FinancialUtils
    let initialBalance;
    if (allocation_type === 'percentage') {
      const remainingBudget = validation.details.remainingBudget;
      initialBalance = FinancialUtils.multiplyMoney(remainingBudget, allocation_percentage / 100);
    } else {
      initialBalance = FinancialUtils.roundCurrency(fixed_amount);
    }

    // Create category
    const categoryId = await new Promise((resolve, reject) => {
      db.run(
        'INSERT INTO categories (user_id, name, allocation_type, allocation_percentage, fixed_amount, current_balance, color) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [req.user.userId, name, allocation_type, allocation_percentage, fixed_amount, initialBalance, color],
        function(err) {
          if (err) reject(err);
          else resolve(this.lastID);
        }
      );
    });

    logger.info('Variable expense category created successfully', {
      userId: req.user.userId,
      categoryId,
      name,
      allocation_type,
      initialBalance
    });

    res.status(201).json({
      message: 'Category created successfully',
      category: {
        id: categoryId,
        name,
        allocation_type,
        allocation_percentage,
        fixed_amount,
        current_balance: initialBalance,
        color
      },
      validation: {
        warning: validation.warning,
        details: validation.details
      }
    });

  } catch (error) {
    logger.error('Error creating variable expense category', {
      userId: req.user.userId,
      categoryData: { name, allocation_type, allocation_percentage, fixed_amount },
      error: error.message
    });
    
    res.status(500).json({ 
      error: 'Failed to create category',
      details: error.message
    });
  }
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