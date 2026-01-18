const express = require('express');
const { authenticateToken } = require('../middleware/auth');
const FinanceStateService = require('../services/financeStateService');

const router = express.Router();

/**
 * ──────────────────────── FINANCE STATE API ENDPOINTS ────────────────────────
 * 
 * These endpoints provide the single source of truth for all financial data.
 * All components should use these endpoints instead of individual API calls.
 */

// Get complete finance state (single source of truth)
router.get('/', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.userId;
    const financeState = await FinanceStateService.getFinanceState(userId);
    
    res.json({
      success: true,
      financeState
    });
  } catch (error) {
    console.error('Failed to fetch finance state:', error);
    res.status(500).json({ 
      error: 'Failed to fetch finance state',
      message: error.message 
    });
  }
});

// Validate payment before processing
router.post('/validate-payment', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.userId;
    const { categoryId, amount } = req.body;
    
    if (!categoryId || !amount || amount <= 0) {
      return res.status(400).json({
        error: 'Invalid payment data',
        message: 'Category ID and positive amount are required'
      });
    }
    
    const validation = await FinanceStateService.validatePayment(userId, categoryId, amount);
    
    res.json({
      success: true,
      validation
    });
  } catch (error) {
    console.error('Failed to validate payment:', error);
    res.status(500).json({ 
      error: 'Failed to validate payment',
      message: error.message 
    });
  }
});

// Get budget status and warnings
router.get('/budget-status', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.userId;
    const financeState = await FinanceStateService.getFinanceState(userId);
    
    const budgetStatus = {
      isOverBudget: financeState.isOverBudget,
      hasNegativeBalances: financeState.hasNegativeBalances,
      budgetUtilization: financeState.budgetUtilization,
      remainingBalance: financeState.remainingBalance, // monthlyIncome - totalSpent
      budgetRemaining: financeState.budgetRemaining, // totalAllocated - totalSpent
      unallocatedBalance: financeState.unallocatedBalance,
      weeklySafeSpend: financeState.weeklySafeSpend,
      validationErrors: financeState.validationErrors,
      isValid: financeState.isValid
    };
    
    res.json({
      success: true,
      budgetStatus
    });
  } catch (error) {
    console.error('Failed to fetch budget status:', error);
    res.status(500).json({ 
      error: 'Failed to fetch budget status',
      message: error.message 
    });
  }
});

// Invalidate cache (for when data changes)
router.post('/invalidate-cache', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.userId;
    FinanceStateService.invalidateCache(userId);
    
    res.json({
      success: true,
      message: 'Finance state cache invalidated'
    });
  } catch (error) {
    console.error('Failed to invalidate cache:', error);
    res.status(500).json({ 
      error: 'Failed to invalidate cache',
      message: error.message 
    });
  }
});

module.exports = router;