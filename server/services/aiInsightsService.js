const geminiAIService = require('./geminiAIService');

class AIInsightsService {
  constructor() {
    this.cache = new Map(); // Session-based cache
  }

  isAvailable() {
    return geminiAIService.isAvailable();
  }

  generateCacheKey(userId, transactionData) {
    // Create cache key based on user and transaction data hash
    const dataString = JSON.stringify(transactionData);
    const hash = require('crypto').createHash('md5').update(dataString).digest('hex');
    return `${userId}_${hash}`;
  }

  async generateFinancialInsights(userId, transactionData) {
    if (!this.isAvailable()) {
      throw new Error('Gemini AI service not available');
    }

    // Check if we have sufficient transaction data
    const totalTransactions = transactionData.data_sufficiency.total_transactions;
    console.log(`Generating AI insights for user ${userId} with ${totalTransactions} transactions`);
    console.log('Transaction data summary:', {
      current_month_transactions: transactionData.data_sufficiency.current_month_transactions,
      previous_month_transactions: transactionData.data_sufficiency.previous_month_transactions,
      total_savings: transactionData.total_savings,
      current_month_sample: transactionData.current_month.transactions.slice(0, 2),
      previous_month_sample: transactionData.previous_month.transactions.slice(0, 2)
    });

    // If insufficient data, return early
    if (totalTransactions < 3) {
      console.log('Insufficient transaction data for AI analysis');
      return {
        behaviorAnalysis: "You need more transactions to generate meaningful insights. Make a few more purchases to see personalized analysis.",
        riskAwareness: "Start tracking your expenses regularly to identify potential financial risks.",
        savingsHabits: "Begin by setting up budget categories and making transactions to analyze your savings patterns.",
        investmentEducation: "Once you have a spending pattern, consider learning about systematic investment plans (SIPs) and emergency funds.",
        keyInsight: "Keep using SmartKharch to build your financial profile for better insights.",
        confidenceLevel: "Low",
        generatedAt: new Date().toISOString(),
        disclaimer: "AI-generated insights are based on your transaction data and are for educational purposes only, not financial advice",
        fallback: true
      };
    }

    // Check cache first (but only for non-fallback responses)
    const cacheKey = this.generateCacheKey(userId, transactionData);
    const cachedResult = this.cache.get(cacheKey);
    if (cachedResult && !cachedResult.fallback) {
      console.log('Returning cached AI insights for user:', userId, '(non-fallback)');
      return cachedResult;
    } else if (cachedResult && cachedResult.fallback) {
      console.log('Found cached fallback response for user:', userId, '- will regenerate');
      this.cache.delete(cacheKey); // Remove fallback from cache
    }

    try {
      const prompt = this.buildTransactionAwarePrompt(transactionData);
      console.log('Sending transaction data to Gemini AI for analysis...');
      
      // Use Gemini AI service
      const aiResponse = await geminiAIService.generateResponse(prompt);
      console.log('Received AI response, parsing...');
      
      const insights = this.parseAIResponse(aiResponse);
      
      // Only cache successful (non-fallback) responses
      if (!insights.fallback) {
        this.cache.set(cacheKey, insights);
        setTimeout(() => {
          this.cache.delete(cacheKey);
        }, 60 * 60 * 1000); // 1 hour
        console.log('Generated and cached new transaction-aware AI insights for user:', userId);
      } else {
        console.log('Generated fallback AI insights for user:', userId);
      }

      return insights;

    } catch (error) {
      console.error('Gemini AI error:', error.message);
      
      if (error.message.includes('quota exceeded') || error.message.includes('rate limit')) {
        throw new Error('AI service temporarily unavailable due to high demand. Please try again later.');
      } else if (error.message.includes('network') || error.message.includes('fetch failed')) {
        throw new Error('Unable to connect to AI service. Please check your internet connection.');
      } else if (error.message.includes('timeout')) {
        throw new Error('AI service request timed out. Please try again.');
      } else {
        throw new Error('AI service temporarily unavailable. Please try again later.');
      }
    }
  }

  buildTransactionAwarePrompt(transactionData) {
    const systemPrompt = `You are a financial analysis assistant embedded inside a personal finance application.

INPUT YOU WILL RECEIVE:
A list of user transactions in JSON format
Each transaction contains:
- date
- amount  
- category
- type (income or expense)
User's total savings amount
Current month and previous month date ranges

YOUR TASK:
Analyze the transactions deeply, not generically.
Detect real spending patterns based on actual data.
Compare current month spending with the previous month.
Identify:
- Categories where spending increased or decreased
- Unusual or abnormal expenses
- Savings consistency or decline
Base every insight strictly on the provided transactions.

CRITICAL: You MUST analyze the actual transaction data provided. Do NOT give generic responses.

OUTPUT FORMAT (STRICT): Return a JSON object with the following keys only:
{
  "spending_behavior": "Insight based on dominant expense categories and trends from the actual data",
  "risk_awareness": "Risks inferred from overspending, spikes, or low savings based on actual transactions", 
  "savings_habits": "Analysis of savings trend using provided savings amount and transaction patterns",
  "investment_guidance": "Educational investment ideas based on available savings and spending patterns",
  "month_comparison": "Clear comparison between current and previous month based on actual transaction data",
  "confidence_level": "High / Medium / Low based on data sufficiency"
}

RULES:
❌ Do NOT give generic advice like "Regular monitoring is important"
❌ Do NOT repeat the same suggestion for different users  
❌ Do NOT assume income or expenses not present in data
❌ Do NOT say "Unable to analyze" if there is transaction data
✅ All recommendations must reference observed transaction behavior
✅ Mention specific categories, amounts, and patterns from the data
✅ Tone must be educational, neutral, and non-financial-advisory
✅ Keep insights detailed but readable - use proper sentences and paragraphs
✅ Make insights specific to the user's actual spending patterns
✅ Reference actual transaction amounts and categories in your analysis

If there are fewer than 3 total transactions, then respond with: "Insufficient transaction data to generate personalized insights."`;

    // Add transaction summary for better AI understanding
    const currentTransactions = transactionData.current_month.transactions || [];
    const previousTransactions = transactionData.previous_month.transactions || [];
    const totalTransactions = currentTransactions.length + previousTransactions.length;

    // Create a summary for the AI to better understand the data
    const transactionSummary = {
      total_transactions: totalTransactions,
      current_month_total: currentTransactions.reduce((sum, t) => sum + (t.type === 'expense' ? t.amount : 0), 0),
      previous_month_total: previousTransactions.reduce((sum, t) => sum + (t.type === 'expense' ? t.amount : 0), 0),
      current_month_categories: [...new Set(currentTransactions.map(t => t.category))],
      previous_month_categories: [...new Set(previousTransactions.map(t => t.category))],
      total_savings: transactionData.total_savings
    };

    const userPrompt = `Please analyze this user's transaction data and provide personalized insights:

TRANSACTION SUMMARY:
- Total transactions: ${transactionSummary.total_transactions}
- Current month spending: ₹${transactionSummary.current_month_total.toFixed(2)}
- Previous month spending: ₹${transactionSummary.previous_month_total.toFixed(2)}
- Current month categories: ${transactionSummary.current_month_categories.join(', ')}
- Previous month categories: ${transactionSummary.previous_month_categories.join(', ')}
- Total savings: ₹${transactionSummary.total_savings.toFixed(2)}

DETAILED TRANSACTION DATA:
${JSON.stringify(transactionData, null, 2)}

IMPORTANT: Analyze the actual spending patterns, compare months, identify trends, and provide detailed insights based strictly on this data. Reference specific amounts, categories, and patterns from the transactions above. Do NOT give generic advice. Return only the JSON response as specified.`;

    return `${systemPrompt}\n\n${userPrompt}`;
  }

  parseAIResponse(content) {
    try {
      // Clean the content - sometimes AI returns markdown code blocks
      let cleanContent = content.trim();
      if (cleanContent.startsWith('```json')) {
        cleanContent = cleanContent.replace(/```json\s*/, '').replace(/```\s*$/, '');
      } else if (cleanContent.startsWith('```')) {
        cleanContent = cleanContent.replace(/```\s*/, '').replace(/```\s*$/, '');
      }

      // Try to parse as JSON
      const parsed = JSON.parse(cleanContent);
      
      // Validate required fields for transaction-aware insights
      const requiredFields = ['spending_behavior', 'risk_awareness', 'savings_habits', 'investment_guidance', 'month_comparison', 'confidence_level'];
      const hasAllFields = requiredFields.every(field => parsed[field] && typeof parsed[field] === 'string');
      
      if (hasAllFields) {
        return {
          behaviorAnalysis: parsed.spending_behavior,
          riskAwareness: parsed.risk_awareness,
          savingsHabits: parsed.savings_habits,
          investmentEducation: parsed.investment_guidance,
          keyInsight: parsed.month_comparison,
          confidenceLevel: parsed.confidence_level,
          generatedAt: new Date().toISOString(),
          disclaimer: "AI-generated insights are based on your transaction data and are for educational purposes only, not financial advice"
        };
      } else {
        console.error('AI response missing required fields:', Object.keys(parsed));
        throw new Error('Invalid response format - missing required fields');
      }
    } catch (error) {
      console.error('Failed to parse AI response:', error.message);
      console.log('Raw AI response:', content.substring(0, 500) + '...');
      
      // Check if response indicates insufficient data
      if (content.includes('Insufficient transaction data')) {
        return {
          behaviorAnalysis: "Insufficient transaction data to analyze spending patterns. Please make more transactions to get personalized insights.",
          riskAwareness: "Unable to assess financial risks without sufficient transaction history.",
          savingsHabits: "Cannot analyze savings habits without adequate transaction data. Continue using the app to build your financial profile.",
          investmentEducation: "General investment education: Start with understanding different asset classes like mutual funds, fixed deposits, and equity once you have a stable spending pattern.",
          keyInsight: "More transaction data needed for meaningful month-over-month comparison.",
          confidenceLevel: "Low",
          generatedAt: new Date().toISOString(),
          disclaimer: "AI-generated insights are based on your transaction data and are for educational purposes only, not financial advice",
          fallback: true
        };
      }
      
      // Only use fallback if parsing completely fails
      console.warn('Using fallback response due to AI parsing error');
      return {
        behaviorAnalysis: "AI analysis temporarily unavailable. Your transaction data shows activity that can be analyzed once the service is restored.",
        riskAwareness: "Continue monitoring your spending patterns while we work to restore full AI analysis.",
        savingsHabits: "Your savings data is being tracked. Full analysis will be available when AI service is restored.",
        investmentEducation: "Consider reviewing your spending categories and budget allocations while AI analysis is being restored.",
        keyInsight: "Transaction data is available for analysis. Please try refreshing to get AI-powered insights.",
        confidenceLevel: "Low",
        generatedAt: new Date().toISOString(),
        disclaimer: "AI-generated insights are based on your transaction data and are for educational purposes only, not financial advice",
        fallback: true
      };
    }
  }

  // Clear cache for a specific user (useful for testing)
  clearUserCache(userId) {
    const keysToDelete = [];
    for (const key of this.cache.keys()) {
      if (key.startsWith(`${userId}_`)) {
        keysToDelete.push(key);
      }
    }
    keysToDelete.forEach(key => this.cache.delete(key));
    console.log(`Cleared ${keysToDelete.length} cache entries for user ${userId}`);
  }

  // Clear all cache
  clearAllCache() {
    const count = this.cache.size;
    this.cache.clear();
    console.log(`Cleared ${count} cache entries`);
  }

  // Get cache statistics
  getCacheStats() {
    return {
      totalEntries: this.cache.size,
      isAvailable: this.isAvailable()
    };
  }
}

// Export singleton instance
module.exports = new AIInsightsService();