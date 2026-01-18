const express = require('express');
const { body, validationResult } = require('express-validator');
const { authenticateToken } = require('../middleware/auth');
const BasicTransactionService = require('../services/basicTransactionService');

const router = express.Router();
const transactionService = new BasicTransactionService();

/**
 * ──────────────────────── BASIC EXPENSE TRANSACTION API ────────────────────────
 * 
 * Clean, rule-based expense transaction system following strict rules:
 * - Monthly income (single value)
 * - Multiple expense categories
 * - Each category has an allocated budget
 * - Transactions are created only from categories
 * - NO fixed expenses and NO auto-deductions
 */

/**
 * ──────────────────────── CREATE EXPENSE TRANSACTION ────────────────────────
 * 
 * POST /api/basic-transactions/expense
 * 
 * TRANSACTION FLOW:
 * 1. UI sends: categoryId, amount, description (optional), timestamp
 * 2. Backend validation order:
 *    a. Validate user authentication
 *    b. Fetch category by categoryId
 *    c. Confirm category belongs to user and active month
 *    d. Calculate remainingBalance
 *    e. If remainingBalance < amount → reject
 * 3. On success:
 *    - Create transaction record
 *    - Increment category spentAmount
 *    - Update global totalSpent
 *    - Recalculate availableBalance
 */
router.post('/expense', [
  authenticateToken,
  body('categoryId').isInt({ min: 1 }).withMessage('Valid category ID is required'),
  body('amount').isFloat({ min: 0.01, max: 1000000 }).withMessage('Amount must be between ₹0.01 and ₹10,00,000'),
  body('description').optional().trim().isLength({ max: 255 }).withMessage('Description too long'),
  body('timestamp').optional().isISO8601().withMessage('Invalid timestamp format')
], async (req, res) => {
  // Validate input
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ 
      error: 'Validation failed',
      details: errors.array().map(err => err.msg)
    });
  }

  const { categoryId, amount, description, timestamp } = req.body;
  const userId = req.user.userId;

  try {
    // Create expense transaction using the service
    const result = await transactionService.createExpenseTransaction(userId, {
      categoryId,
      amount,
      description,
      timestamp
    });

    res.json({
      success: true,
      message: 'Expense transaction created successfully',
      transaction: result.transaction,
      balanceUpdate: result.balanceUpdate
    });

  } catch (error) {
    console.error('Expense transaction creation failed:', error);
    
    // Return specific error messages for validation failures
    if (error.message.includes('Insufficient balance')) {
      return res.status(400).json({ 
        error: error.message,
        type: 'INSUFFICIENT_BALANCE'
      });
    }
    
    if (error.message.includes('Category not found')) {
      return res.status(404).json({ 
        error: 'Category not found or does not belong to user',
        type: 'CATEGORY_NOT_FOUND'
      });
    }
    
    if (error.message.includes('Monthly income not set')) {
      return res.status(400).json({ 
        error: 'Monthly income not set. Please update your profile.',
        type: 'INCOME_NOT_SET'
      });
    }

    // Generic error for other cases
    res.status(500).json({ 
      error: 'Failed to create expense transaction. Please try again.',
      type: 'TRANSACTION_FAILED'
    });
  }
});

/**
 * ──────────────────────── VALIDATE PAYMENT ────────────────────────
 * 
 * POST /api/basic-transactions/validate-payment
 * 
 * Pre-validates a payment without creating the transaction
 */
router.post('/validate-payment', [
  authenticateToken,
  body('categoryId').isInt({ min: 1 }).withMessage('Valid category ID is required'),
  body('amount').isFloat({ min: 0.01, max: 1000000 }).withMessage('Amount must be between ₹0.01 and ₹10,00,000')
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ 
      error: 'Validation failed',
      details: errors.array().map(err => err.msg)
    });
  }

  const { categoryId, amount } = req.body;
  const userId = req.user.userId;

  try {
    const validation = await transactionService.validatePayment(userId, categoryId, amount);
    
    if (validation.isValid) {
      res.json({
        isValid: true,
        message: 'Payment validation successful',
        categoryState: validation.categoryState,
        availableBalance: validation.availableBalance,
        requestedAmount: validation.requestedAmount
      });
    } else {
      res.status(400).json({
        isValid: false,
        error: validation.error,
        availableBalance: validation.availableBalance,
        requestedAmount: validation.requestedAmount
      });
    }

  } catch (error) {
    console.error('Payment validation failed:', error);
    res.status(500).json({ 
      error: 'Payment validation failed. Please try again.',
      type: 'VALIDATION_FAILED'
    });
  }
});

/**
 * ──────────────────────── GET CATEGORY STATE ────────────────────────
 * 
 * GET /api/basic-transactions/category/:categoryId/state
 * 
 * Returns the current financial state for a specific category
 */
router.get('/category/:categoryId/state', authenticateToken, async (req, res) => {
  const categoryId = parseInt(req.params.categoryId);
  const userId = req.user.userId;

  if (!categoryId || categoryId <= 0) {
    return res.status(400).json({ error: 'Valid category ID is required' });
  }

  try {
    const categoryState = await transactionService.getCategoryState(userId, categoryId);
    
    res.json({
      success: true,
      categoryState
    });

  } catch (error) {
    console.error('Failed to get category state:', error);
    
    if (error.message.includes('Category not found')) {
      return res.status(404).json({ 
        error: 'Category not found',
        type: 'CATEGORY_NOT_FOUND'
      });
    }

    res.status(500).json({ 
      error: 'Failed to get category state. Please try again.',
      type: 'STATE_FETCH_FAILED'
    });
  }
});

/**
 * ──────────────────────── GET ALL CATEGORIES STATE ────────────────────────
 * 
 * GET /api/basic-transactions/categories/state
 * 
 * Returns financial state for all user categories
 */
router.get('/categories/state', authenticateToken, async (req, res) => {
  const userId = req.user.userId;

  try {
    const allCategoriesState = await transactionService.getAllCategoriesState(userId);
    
    res.json({
      success: true,
      financeState: allCategoriesState
    });

  } catch (error) {
    console.error('Failed to get all categories state:', error);
    res.status(500).json({ 
      error: 'Failed to get categories state. Please try again.',
      type: 'STATE_FETCH_FAILED'
    });
  }
});

/**
 * ──────────────────────── GET CATEGORY TRANSACTIONS ────────────────────────
 * 
 * GET /api/basic-transactions/category/:categoryId/transactions
 * 
 * Returns transactions for a specific category
 */
router.get('/category/:categoryId/transactions', authenticateToken, async (req, res) => {
  const categoryId = parseInt(req.params.categoryId);
  const userId = req.user.userId;
  const limit = parseInt(req.query.limit) || 50;

  if (!categoryId || categoryId <= 0) {
    return res.status(400).json({ error: 'Valid category ID is required' });
  }

  try {
    const transactions = await transactionService.getCategoryTransactions(userId, categoryId, limit);
    
    res.json({
      success: true,
      transactions,
      categoryId,
      count: transactions.length
    });

  } catch (error) {
    console.error('Failed to get category transactions:', error);
    res.status(500).json({ 
      error: 'Failed to get transactions. Please try again.',
      type: 'TRANSACTIONS_FETCH_FAILED'
    });
  }
});

/**
 * ──────────────────────── SYSTEM HEALTH CHECK ────────────────────────
 * 
 * GET /api/basic-transactions/health
 * 
 * Returns system health and validation status
 */
router.get('/health', authenticateToken, async (req, res) => {
  const userId = req.user.userId;

  try {
    const allCategoriesState = await transactionService.getAllCategoriesState(userId);
    
    // Validate core rules
    const validationResults = {
      monthlyIncomeSet: allCategoriesState.monthlyIncome > 0,
      categoriesExist: allCategoriesState.categories.length > 0,
      budgetAllocated: allCategoriesState.totalAllocated > 0,
      budgetBalanced: Math.abs(allCategoriesState.totalAllocated - allCategoriesState.monthlyIncome) <= 0.01,
      noNegativeBalances: allCategoriesState.categories.every(cat => cat.remainingAmount >= 0),
      totalSpentCalculation: allCategoriesState.totalSpent >= 0
    };

    const isHealthy = Object.values(validationResults).every(result => result === true);

    res.json({
      success: true,
      isHealthy,
      validationResults,
      financeState: {
        monthlyIncome: allCategoriesState.monthlyIncome,
        totalAllocated: allCategoriesState.totalAllocated,
        totalSpent: allCategoriesState.totalSpent,
        remainingBalance: allCategoriesState.remainingBalance,
        categoriesCount: allCategoriesState.categories.length
      },
      coreRules: {
        'Transaction belongs to exactly ONE category': '✅ Enforced by database constraints',
        'Transaction only from category with sufficient balance': '✅ Validated before creation',
        'Total spent is SUM of all transaction amounts': '✅ Calculated dynamically',
        'Category remaining = allocated - spent': '✅ Calculated per category',
        'No implicit category selection': '✅ Explicit categoryId required'
      }
    });

  } catch (error) {
    console.error('Health check failed:', error);
    res.status(500).json({ 
      success: false,
      isHealthy: false,
      error: 'Health check failed',
      type: 'HEALTH_CHECK_FAILED'
    });
  }
});

module.exports = router;