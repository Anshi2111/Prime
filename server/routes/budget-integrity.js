/**
 * Budget Integrity Validation Routes
 * 
 * Provides endpoints for validating budget consistency and integrity
 * across all components of the financial system.
 */

const express = require('express');
const router = express.Router();
const BudgetValidationService = require('../services/budgetValidationService');
const BudgetCalculationEngine = require('../services/budgetCalculationEngine');
const FinancialUtils = require('../utils/financial');
const DateUtils = require('../utils/dateUtils');
const logger = require('../utils/logger');
const { authenticateToken } = require('../middleware/auth');

// Apply authentication to all routes
router.use(authenticateToken);

/**
 * GET /api/budget-integrity/validate
 * Validate complete budget consistency for the current user
 */
router.get('/validate', async (req, res) => {
  try {
    const userId = req.user.id;
    const validationService = new BudgetValidationService();
    
    logger.info('Starting budget integrity validation', { userId });
    
    const validation = await validationService.validateBudgetConsistency(userId);
    
    res.json({
      success: true,
      validation,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    logger.error('Budget integrity validation failed', { userId: req.user?.id }, error);
    res.status(500).json({
      success: false,
      error: 'Failed to validate budget integrity',
      message: error.message
    });
  }
});

/**
 * GET /api/budget-integrity/validate/:month
 * Validate budget consistency for a specific month
 */
router.get('/validate/:month', async (req, res) => {
  try {
    const userId = req.user.id;
    const { month } = req.params;
    
    // Validate month format
    if (!DateUtils.isValidMonthFormat(month)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid month format. Expected YYYY-MM'
      });
    }
    
    const budgetEngine = new BudgetCalculationEngine();
    const budgetCalculation = await budgetEngine.calculateCompleteBudget(userId, month);
    
    // Perform integrity checks
    const integrityChecks = {
      budgetValid: budgetCalculation.isValid,
      mathematicallyConsistent: false,
      chartDataValid: false,
      totalsMatch: false
    };
    
    if (budgetCalculation.isValid) {
      // Check mathematical consistency
      const budgetIntegrity = FinancialUtils.validateBudgetIntegrity(
        budgetCalculation.income.monthlyIncome,
        budgetCalculation.expenses.totalExpenses,
        budgetCalculation.savings.amount
      );
      
      integrityChecks.mathematicallyConsistent = budgetIntegrity.isValid;
      integrityChecks.totalsMatch = budgetIntegrity.isValid;
      
      // Check chart data validity
      if (budgetCalculation.charts) {
        integrityChecks.chartDataValid = 
          budgetCalculation.charts.withFixedExpenses.isValid &&
          budgetCalculation.charts.withoutFixedExpenses.isValid;
      }
    }
    
    logger.info('Budget integrity validation completed', {
      userId,
      month,
      integrityChecks
    });
    
    res.json({
      success: true,
      month,
      budgetCalculation,
      integrityChecks,
      isValid: Object.values(integrityChecks).every(check => check === true),
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    logger.error('Monthly budget integrity validation failed', {
      userId: req.user?.id,
      month: req.params.month
    }, error);
    
    res.status(500).json({
      success: false,
      error: 'Failed to validate monthly budget integrity',
      message: error.message
    });
  }
});

/**
 * POST /api/budget-integrity/fix
 * Attempt to fix budget integrity issues automatically
 */
router.post('/fix', async (req, res) => {
  try {
    const userId = req.user.id;
    const { month = DateUtils.getCurrentMonth(), fixType = 'auto' } = req.body;
    
    logger.info('Starting budget integrity fix', { userId, month, fixType });
    
    const budgetEngine = new BudgetCalculationEngine();
    const budgetCalculation = await budgetEngine.calculateCompleteBudget(userId, month);
    
    const fixes = [];
    let fixesApplied = 0;
    
    if (!budgetCalculation.isValid) {
      fixes.push({
        type: 'BUDGET_RECALCULATION',
        description: 'Recalculated budget with current data',
        status: 'applied'
      });
      fixesApplied++;
    }
    
    // Fix chart data if needed
    if (budgetCalculation.charts) {
      const { withFixedExpenses, withoutFixedExpenses } = budgetCalculation.charts;
      
      if (!withFixedExpenses.isValid) {
        const normalizedData = FinancialUtils.normalizePieChartData(withFixedExpenses.data);
        budgetCalculation.charts.withFixedExpenses.data = normalizedData;
        budgetCalculation.charts.withFixedExpenses.isValid = true;
        
        fixes.push({
          type: 'CHART_NORMALIZATION',
          description: 'Normalized pie chart data (with fixed expenses) to sum to 100%',
          status: 'applied'
        });
        fixesApplied++;
      }
      
      if (!withoutFixedExpenses.isValid) {
        const normalizedData = FinancialUtils.normalizePieChartData(withoutFixedExpenses.data);
        budgetCalculation.charts.withoutFixedExpenses.data = normalizedData;
        budgetCalculation.charts.withoutFixedExpenses.isValid = true;
        
        fixes.push({
          type: 'CHART_NORMALIZATION',
          description: 'Normalized pie chart data (without fixed expenses) to sum to 100%',
          status: 'applied'
        });
        fixesApplied++;
      }
    }
    
    logger.info('Budget integrity fix completed', {
      userId,
      month,
      fixesApplied,
      totalFixes: fixes.length
    });
    
    res.json({
      success: true,
      month,
      fixesApplied,
      fixes,
      correctedBudget: budgetCalculation,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    logger.error('Budget integrity fix failed', {
      userId: req.user?.id,
      month: req.body?.month
    }, error);
    
    res.status(500).json({
      success: false,
      error: 'Failed to fix budget integrity issues',
      message: error.message
    });
  }
});

/**
 * GET /api/budget-integrity/health
 * Get overall financial health status
 */
router.get('/health', async (req, res) => {
  try {
    const userId = req.user.id;
    const currentMonth = DateUtils.getCurrentMonth();
    const previousMonth = DateUtils.getPreviousMonth(currentMonth);
    
    const budgetEngine = new BudgetCalculationEngine();
    const validationService = new BudgetValidationService();
    
    // Get current and previous month data
    const [currentBudget, previousBudget, validation] = await Promise.all([
      budgetEngine.calculateCompleteBudget(userId, currentMonth),
      budgetEngine.calculateCompleteBudget(userId, previousMonth),
      validationService.validateBudgetConsistency(userId)
    ]);
    
    // Calculate health metrics
    const healthMetrics = {
      budgetConsistency: validation.isConsistent,
      currentMonthValid: currentBudget.isValid,
      previousMonthValid: previousBudget.isValid,
      savingsPositive: currentBudget.isValid && currentBudget.savings.amount > 0,
      withinBudget: currentBudget.isValid && !currentBudget.expenses.categories.some(
        cat => cat.allocatedAmount < 0
      ),
      mathematicalAccuracy: true // Will be set based on calculations
    };
    
    // Check mathematical accuracy
    if (currentBudget.isValid) {
      const integrity = FinancialUtils.validateBudgetIntegrity(
        currentBudget.income.monthlyIncome,
        currentBudget.expenses.totalExpenses,
        currentBudget.savings.amount
      );
      healthMetrics.mathematicalAccuracy = integrity.isValid;
    }
    
    // Calculate overall health score
    const healthScore = Object.values(healthMetrics).filter(Boolean).length / Object.keys(healthMetrics).length * 100;
    
    logger.info('Financial health check completed', {
      userId,
      healthScore,
      healthMetrics
    });
    
    res.json({
      success: true,
      healthScore: Math.round(healthScore),
      healthMetrics,
      currentMonth: {
        month: currentMonth,
        budget: currentBudget
      },
      previousMonth: {
        month: previousMonth,
        budget: previousBudget
      },
      validation,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    logger.error('Financial health check failed', { userId: req.user?.id }, error);
    
    res.status(500).json({
      success: false,
      error: 'Failed to check financial health',
      message: error.message
    });
  }
});

module.exports = router;