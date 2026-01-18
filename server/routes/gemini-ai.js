const express = require('express');
const { authenticateToken } = require('../middleware/auth');
const geminiAIService = require('../services/geminiAIService');

const router = express.Router();

/**
 * Get Gemini AI service status
 * GET /api/gemini-ai/status
 */
router.get('/status', authenticateToken, (req, res) => {
  try {
    const status = geminiAIService.getStatus();
    res.json({
      success: true,
      status
    });
  } catch (error) {
    console.error('Gemini AI status error:', error);
    res.status(500).json({
      error: 'Failed to get AI service status',
      details: error.message
    });
  }
});

/**
 * Generate AI response from prompt
 * POST /api/gemini-ai/generate
 * Body: { prompt: "Your prompt text here" }
 */
router.post('/generate', authenticateToken, async (req, res) => {
  try {
    const { prompt } = req.body;
    
    if (!prompt || typeof prompt !== 'string' || prompt.trim().length === 0) {
      return res.status(400).json({
        error: 'Valid prompt is required'
      });
    }
    
    if (!geminiAIService.isAvailable()) {
      return res.status(503).json({
        error: 'Gemini AI service is not available',
        details: 'API key not configured or service initialization failed'
      });
    }
    
    console.log(`Generating AI response for user ${req.user.userId}`);
    
    const response = await geminiAIService.generateResponse(prompt);
    
    res.json({
      success: true,
      response,
      provider: 'Google Gemini',
      model: 'gemini-2.5-flash'
    });
    
  } catch (error) {
    console.error('Gemini AI generation error:', error);
    
    let statusCode = 500;
    let errorMessage = 'Failed to generate AI response';
    
    if (error.message.includes('Invalid') || error.message.includes('API_KEY')) {
      statusCode = 401;
      errorMessage = 'Invalid API configuration';
    } else if (error.message.includes('quota') || error.message.includes('QUOTA')) {
      statusCode = 429;
      errorMessage = 'API quota exceeded';
    } else if (error.message.includes('rate limit') || error.message.includes('RATE_LIMIT')) {
      statusCode = 429;
      errorMessage = 'Rate limit exceeded';
    }
    
    res.status(statusCode).json({
      error: errorMessage,
      details: error.message
    });
  }
});

/**
 * Generate financial analysis
 * POST /api/gemini-ai/financial-analysis
 * Body: { financialData: {...} }
 */
router.post('/financial-analysis', authenticateToken, async (req, res) => {
  try {
    const { financialData } = req.body;
    
    if (!financialData || typeof financialData !== 'object') {
      return res.status(400).json({
        error: 'Valid financial data is required'
      });
    }
    
    if (!geminiAIService.isAvailable()) {
      return res.status(503).json({
        error: 'Gemini AI service is not available'
      });
    }
    
    console.log(`Generating financial analysis for user ${req.user.userId}`);
    
    const analysis = await geminiAIService.generateFinancialAnalysis(financialData);
    
    res.json({
      success: true,
      analysis,
      provider: 'Google Gemini',
      disclaimer: 'This analysis is AI-generated for educational purposes and is not financial advice.'
    });
    
  } catch (error) {
    console.error('Financial analysis error:', error);
    res.status(500).json({
      error: 'Failed to generate financial analysis',
      details: error.message
    });
  }
});

module.exports = router;