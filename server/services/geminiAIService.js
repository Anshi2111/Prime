const { GoogleGenerativeAI } = require('@google/generative-ai');

/**
 * Google Gemini AI Service
 * Provides secure backend-only AI responses using Gemini API
 */
class GeminiAIService {
  constructor() {
    this.genAI = null;
    this.model = null;
    this.isConfigured = false;
    
    this.initializeGemini();
  }
  
  /**
   * Initialize Gemini client with API key from environment
   */
  initializeGemini() {
    const apiKey = process.env.GOOGLEKEY;
    
    if (!apiKey || apiKey === 'your-google-gemini-api-key-here') {
      console.log('Google Gemini API key not configured - AI features will be disabled');
      return;
    }
    
    try {
      this.genAI = new GoogleGenerativeAI(apiKey);
      this.model = this.genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });
      this.isConfigured = true;
      console.log('Google Gemini AI initialized successfully');
    } catch (error) {
      console.error('Failed to initialize Google Gemini AI:', error);
      this.isConfigured = false;
    }
  }
  
  /**
   * Generate AI response from text prompt
   * @param {string} prompt - Text prompt to send to Gemini
   * @returns {Promise<string>} - AI response text
   */
  async generateResponse(prompt) {
    if (!this.isConfigured) {
      throw new Error('Gemini AI is not configured');
    }
    
    if (!prompt || typeof prompt !== 'string' || prompt.trim().length === 0) {
      throw new Error('Valid prompt is required');
    }
    
    try {
      // Add timeout and retry logic
      const timeoutPromise = new Promise((_, reject) => {
        setTimeout(() => reject(new Error('Request timeout after 30 seconds')), 30000);
      });
      
      const generatePromise = this.model.generateContent(prompt);
      const result = await Promise.race([generatePromise, timeoutPromise]);
      
      const response = await result.response;
      const text = response.text();
      
      if (!text || text.trim().length === 0) {
        throw new Error('Empty response from Gemini AI');
      }
      
      return text.trim();
    } catch (error) {
      console.error('Gemini AI generation error:', error);
      
      // Handle specific error types
      if (error.message?.includes('API_KEY_INVALID')) {
        throw new Error('Invalid Gemini API key');
      } else if (error.message?.includes('QUOTA_EXCEEDED')) {
        throw new Error('Gemini API quota exceeded');
      } else if (error.message?.includes('RATE_LIMIT_EXCEEDED')) {
        throw new Error('Gemini API rate limit exceeded');
      } else if (error.message?.includes('timeout')) {
        throw new Error('Request timeout - please try again');
      } else if (error.message?.includes('fetch failed')) {
        throw new Error('Network error - please check your connection and try again');
      } else {
        throw new Error('Failed to generate AI response');
      }
    }
  }
  
  /**
   * Generate financial analysis from summary data
   * @param {Object} financialData - Financial summary data
   * @returns {Promise<string>} - Financial analysis text
   */
  async generateFinancialAnalysis(financialData) {
    const prompt = `As a financial education assistant, analyze this spending data and provide helpful insights:

${JSON.stringify(financialData, null, 2)}

Please provide:
1. A brief overview of the spending patterns
2. Notable observations or trends
3. Practical suggestions for improvement

Keep the response educational, non-judgmental, and focused on actionable advice. Do not provide specific investment recommendations or financial guarantees.`;

    return await this.generateResponse(prompt);
  }
  
  /**
   * Generate transaction insights
   * @param {Array} transactions - Array of transaction data
   * @returns {Promise<string>} - Transaction insights text
   */
  async generateTransactionInsights(transactions) {
    const prompt = `Analyze these recent transactions and provide spending behavior insights:

${JSON.stringify(transactions, null, 2)}

Focus on:
1. Spending patterns and frequency
2. Category distribution
3. Potential areas for optimization

Provide educational insights only, no financial advice.`;

    return await this.generateResponse(prompt);
  }
  
  /**
   * Check if Gemini AI is available
   * @returns {boolean} - True if configured and ready
   */
  isAvailable() {
    return this.isConfigured;
  }
  
  /**
   * Get service status information
   * @returns {Object} - Service status details
   */
  getStatus() {
    return {
      configured: this.isConfigured,
      model: this.isConfigured ? 'gemini-2.5-flash' : null,
      provider: 'Google Gemini'
    };
  }
}

// Export singleton instance
module.exports = new GeminiAIService();