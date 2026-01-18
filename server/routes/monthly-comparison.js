const express = require('express');
const { authenticateToken } = require('../middleware/auth');
const MonthlyComparisonService = require('../services/monthlyComparisonService');
const MonthlyComparisonAIService = require('../services/monthlyComparisonAIService');
const { parseISO, isValid } = require('date-fns');

const router = express.Router();
const aiService = new MonthlyComparisonAIService();

/**
 * Get month-over-month spending comparison
 * GET /api/monthly-comparison?month=2024-01 (optional)
 */
router.get('/', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.userId;
    let currentMonth = new Date();
    
    // Parse optional month parameter
    if (req.query.month) {
      const parsedMonth = parseISO(`${req.query.month}-01`);
      if (isValid(parsedMonth)) {
        currentMonth = parsedMonth;
      } else {
        return res.status(400).json({ 
          error: 'Invalid month format. Use YYYY-MM format (e.g., 2024-01)' 
        });
      }
    }
    
    console.log(`Generating monthly comparison for user ${userId}, month: ${currentMonth.toISOString()}`);
    
    // Get comparison data (all calculations done by JavaScript)
    const comparisonData = await MonthlyComparisonService.getMonthlyComparison(userId, currentMonth);
    
    // Validate that we have data
    if (!comparisonData) {
      return res.status(500).json({ 
        error: 'Failed to generate comparison data' 
      });
    }
    
    res.json({
      success: true,
      data: {
        chartData: comparisonData.chartData,
        summary: comparisonData.summary,
        metadata: comparisonData.metadata,
        aiSummary: comparisonData.aiSummary // Pre-computed for AI
      }
    });
    
  } catch (error) {
    console.error('Monthly comparison error:', error);
    res.status(500).json({ 
      error: 'Failed to generate monthly comparison',
      details: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
    });
  }
});

/**
 * Get AI insights for month-over-month comparison
 * POST /api/monthly-comparison/insights
 * Body: { aiSummary: {...} } - Pre-computed summary data
 */
router.post('/insights', authenticateToken, async (req, res) => {
  try {
    const { aiSummary } = req.body;
    
    if (!aiSummary) {
      return res.status(400).json({ 
        error: 'AI summary data is required' 
      });
    }
    
    console.log('Generating AI insights for monthly comparison');
    
    // Generate AI insights (AI only interprets, does not calculate)
    const insights = await aiService.generateComparisonInsights(aiSummary);
    
    res.json({
      success: true,
      insights: insights.insights,
      source: insights.source,
      aiAvailable: aiService.isAvailable()
    });
    
  } catch (error) {
    console.error('AI insights error:', error);
    res.status(500).json({ 
      error: 'Failed to generate AI insights',
      details: error.message 
    });
  }
});

/**
 * Get cached insights for a specific month
 * GET /api/monthly-comparison/insights/:month
 */
router.get('/insights/:month', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.userId;
    const { month } = req.params;
    
    // Parse month parameter
    const parsedMonth = parseISO(`${month}-01`);
    if (!isValid(parsedMonth)) {
      return res.status(400).json({ 
        error: 'Invalid month format. Use YYYY-MM format (e.g., 2024-01)' 
      });
    }
    
    // For now, we'll generate fresh insights
    // In production, you might want to cache these in the database
    const comparisonData = await MonthlyComparisonService.getMonthlyComparison(userId, parsedMonth);
    const insights = await aiService.generateComparisonInsights(comparisonData.aiSummary);
    
    res.json({
      success: true,
      insights: insights.insights,
      source: insights.source,
      month: month,
      aiAvailable: aiService.isAvailable()
    });
    
  } catch (error) {
    console.error('Cached insights error:', error);
    res.status(500).json({ 
      error: 'Failed to get cached insights',
      details: error.message 
    });
  }
});

module.exports = router;