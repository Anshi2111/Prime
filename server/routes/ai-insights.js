const express = require('express');
const { authenticateToken } = require('../middleware/auth');
const aiInsightsService = require('../services/aiInsightsService');
const transactionAnalysisService = require('../services/transactionAnalysisService');

const router = express.Router();

// Get AI-powered financial insights based on actual transactions
router.get('/financial-insights', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.userId;

    // Check if AI service is available
    if (!aiInsightsService.isAvailable()) {
      return res.status(503).json({
        error: 'AI insights service is not available',
        message: 'Gemini AI service not configured or service unavailable',
        fallback: true
      });
    }

    // Step 1: Prepare transaction data for AI analysis
    console.log('Preparing transaction data for AI analysis...');
    const transactionData = await transactionAnalysisService.prepareTransactionDataForAI(userId);

    // Check if we have sufficient data
    const totalTransactions = transactionData.data_sufficiency.total_transactions;
    if (totalTransactions < 3) {
      return res.json({
        success: true,
        insights: {
          behaviorAnalysis: "You need more transactions to generate meaningful insights. Make a few more purchases to see personalized analysis.",
          riskAwareness: "Start tracking your expenses regularly to identify potential financial risks.",
          savingsHabits: "Begin by setting up budget categories and making transactions to analyze your savings patterns.",
          investmentEducation: "Once you have a spending pattern, consider learning about systematic investment plans (SIPs) and emergency funds.",
          keyInsight: "Keep using SmartKharch to build your financial profile for better insights.",
          confidenceLevel: "Low",
          generatedAt: new Date().toISOString(),
          disclaimer: "AI-generated insights are based on your transaction data and are for educational purposes only, not financial advice"
        },
        transactionData,
        generatedAt: new Date().toISOString(),
        cached: false
      });
    }

    // Step 2: Send transaction data to AI for analysis
    console.log(`Analyzing ${totalTransactions} transactions for user ${userId}`);
    const aiInsights = await aiInsightsService.generateFinancialInsights(userId, transactionData);

    // Step 3: Return combined response
    res.json({
      success: true,
      insights: aiInsights,
      transactionData: {
        current_month_count: transactionData.data_sufficiency.current_month_transactions,
        previous_month_count: transactionData.data_sufficiency.previous_month_transactions,
        total_savings: transactionData.total_savings,
        confidence_level: aiInsights.confidenceLevel
      },
      generatedAt: new Date().toISOString(),
      cached: aiInsights.fallback ? false : true
    });

  } catch (error) {
    console.error('AI insights error:', error);

    // Handle different error types
    if (error.message.includes('temporarily unavailable') || 
        error.message.includes('high demand') ||
        error.message.includes('timeout')) {
      return res.status(503).json({
        error: 'AI service temporarily unavailable',
        message: error.message,
        retryAfter: 60 // seconds
      });
    }

    if (error.message.includes('internet connection')) {
      return res.status(502).json({
        error: 'Network connectivity issue',
        message: error.message
      });
    }

    // Generic error response
    res.status(500).json({
      error: 'Failed to generate AI insights',
      message: 'Please try again later',
      fallback: true
    });
  }
});

// Get AI service status
router.get('/status', authenticateToken, (req, res) => {
  const stats = aiInsightsService.getCacheStats();
  
  res.json({
    available: aiInsightsService.isAvailable(),
    cacheEntries: stats.totalEntries,
    status: aiInsightsService.isAvailable() ? 'operational' : 'unavailable'
  });
});

// Clear AI cache for current user (useful for testing)
router.delete('/cache', authenticateToken, (req, res) => {
  try {
    aiInsightsService.clearUserCache(req.user.userId);
    res.json({
      success: true,
      message: 'Cache cleared for user'
    });
  } catch (error) {
    res.status(500).json({
      error: 'Failed to clear cache'
    });
  }
});

// Force refresh AI insights (clears cache and regenerates)
router.post('/refresh', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.userId;
    
    // Clear user cache first
    aiInsightsService.clearUserCache(userId);
    
    // Check if AI service is available
    if (!aiInsightsService.isAvailable()) {
      return res.status(503).json({
        error: 'AI insights service is not available',
        message: 'Gemini AI service not configured or service unavailable',
        fallback: true
      });
    }

    // Prepare fresh transaction data
    console.log('Force refreshing AI insights for user:', userId);
    const transactionData = await transactionAnalysisService.prepareTransactionDataForAI(userId);

    // Check if we have sufficient data
    const totalTransactions = transactionData.data_sufficiency.total_transactions;
    if (totalTransactions < 3) {
      return res.json({
        success: true,
        insights: {
          behaviorAnalysis: "You need more transactions to generate meaningful insights. Make a few more purchases to see personalized analysis.",
          riskAwareness: "Start tracking your expenses regularly to identify potential financial risks.",
          savingsHabits: "Begin by setting up budget categories and making transactions to analyze your savings patterns.",
          investmentEducation: "Once you have a spending pattern, consider learning about systematic investment plans (SIPs) and emergency funds.",
          keyInsight: "Keep using SmartKharch to build your financial profile for better insights.",
          confidenceLevel: "Low",
          generatedAt: new Date().toISOString(),
          disclaimer: "AI-generated insights are based on your transaction data and are for educational purposes only, not financial advice"
        },
        transactionData,
        generatedAt: new Date().toISOString(),
        cached: false,
        refreshed: true
      });
    }

    // Generate fresh AI insights
    console.log(`Force analyzing ${totalTransactions} transactions for user ${userId}`);
    const aiInsights = await aiInsightsService.generateFinancialInsights(userId, transactionData);

    // Return response
    res.json({
      success: true,
      insights: aiInsights,
      transactionData: {
        current_month_count: transactionData.data_sufficiency.current_month_transactions,
        previous_month_count: transactionData.data_sufficiency.previous_month_transactions,
        total_savings: transactionData.total_savings,
        confidence_level: aiInsights.confidenceLevel
      },
      generatedAt: new Date().toISOString(),
      cached: false,
      refreshed: true
    });

  } catch (error) {
    console.error('AI insights refresh error:', error);

    // Handle different error types
    if (error.message.includes('temporarily unavailable') || 
        error.message.includes('high demand') ||
        error.message.includes('timeout')) {
      return res.status(503).json({
        error: 'AI service temporarily unavailable',
        message: error.message,
        retryAfter: 60 // seconds
      });
    }

    if (error.message.includes('internet connection')) {
      return res.status(502).json({
        error: 'Network connectivity issue',
        message: error.message
      });
    }

    // Generic error response
    res.status(500).json({
      error: 'Failed to refresh AI insights',
      message: 'Please try again later',
      fallback: true
    });
  }
});

module.exports = router;