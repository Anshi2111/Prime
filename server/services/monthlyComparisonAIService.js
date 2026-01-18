const OpenAI = require('openai');

/**
 * Monthly Comparison AI Service
 * STRICT ROLE: AI ONLY interprets pre-computed data
 * AI must NOT perform calculations, aggregations, or generate numeric data
 */

class MonthlyComparisonAIService {
  constructor() {
    this.openai = null;
    this.isConfigured = false;
    
    if (process.env.OPENAI_API_KEY && process.env.OPENAI_API_KEY !== 'your-openai-api-key-here') {
      this.openai = new OpenAI({
        apiKey: process.env.OPENAI_API_KEY,
      });
      this.isConfigured = true;
    }
  }
  
  /**
   * Generate AI insights from pre-computed comparison data
   * @param {Object} aiSummary - Pre-computed summary data (NO calculations by AI)
   * @returns {Object} AI-generated insights with educational tone
   */
  async generateComparisonInsights(aiSummary) {
    if (!this.isConfigured) {
      return this.getFallbackInsights(aiSummary);
    }
    
    try {
      const prompt = this.buildPrompt(aiSummary);
      
      const completion = await this.openai.chat.completions.create({
        model: "gpt-3.5-turbo",
        messages: [
          {
            role: "system",
            content: `You are a financial education assistant. Your role is to interpret pre-computed spending comparison data and provide educational insights.

CRITICAL CONSTRAINTS:
- You must NOT perform any calculations, aggregations, or numeric computations
- You must NOT predict future spending or provide financial guarantees
- You must NOT give specific investment advice or recommendations
- Use educational tone only
- Focus on behavioral insights and practical habit suggestions
- All numbers are already calculated - just interpret them

OUTPUT FORMAT:
Return a JSON object with exactly these three sections:
{
  "overview": "Brief explanation of the comparison in simple language",
  "whatChanged": "Highlight 1-2 notable differences and interpret behavioral patterns",
  "nextSteps": "Suggest 2-3 practical habit adjustments based on the data"
}`
          },
          {
            role: "user",
            content: prompt
          }
        ],
        max_tokens: 500,
        temperature: 0.7,
        timeout: 10000
      });
      
      const response = completion.choices[0]?.message?.content;
      if (!response) {
        throw new Error('Empty response from OpenAI');
      }
      
      // Parse JSON response
      const insights = JSON.parse(response);
      
      // Validate structure
      if (!insights.overview || !insights.whatChanged || !insights.nextSteps) {
        throw new Error('Invalid response structure');
      }
      
      return {
        success: true,
        insights: {
          overview: insights.overview,
          whatChanged: insights.whatChanged,
          nextSteps: insights.nextSteps,
          disclaimer: "This comparison insight is AI-generated for educational purposes and is not financial advice."
        },
        source: 'openai'
      };
      
    } catch (error) {
      console.error('OpenAI API error:', error);
      return this.getFallbackInsights(aiSummary);
    }
  }
  
  /**
   * Build prompt with pre-computed data for AI interpretation
   */
  buildPrompt(aiSummary) {
    const { monthNames, totals, trend, topCategoryChanges, highestSpendingDays } = aiSummary;
    
    let prompt = `Analyze this month-over-month spending comparison data:

SPENDING TOTALS (already calculated):
- ${monthNames.current}: ₹${totals.current}
- ${monthNames.previous}: ₹${totals.previous}
- Change: ₹${totals.change} (${totals.percentageChange}%)
- Trend: ${trend}

HIGHEST SPENDING DAYS (already identified):
- ${monthNames.current}: Day ${highestSpendingDays.current.day} (₹${highestSpendingDays.current.amount})
- ${monthNames.previous}: Day ${highestSpendingDays.previous.day} (₹${highestSpendingDays.previous.amount})`;

    if (topCategoryChanges.length > 0) {
      prompt += `\n\nTOP CATEGORY CHANGES (already computed):`;
      topCategoryChanges.forEach(cat => {
        prompt += `\n- ${cat.category}: ${cat.direction} by ₹${Math.abs(cat.change)} (${cat.percentageChange}%)`;
      });
    }
    
    prompt += `\n\nProvide educational insights about spending patterns and practical suggestions for improvement. Focus on behavioral interpretation, not number crunching.`;
    
    return prompt;
  }
  
  /**
   * Fallback insights when AI is not available
   */
  getFallbackInsights(aiSummary) {
    const { totals, trend, topCategoryChanges } = aiSummary;
    
    let overview = `Your spending ${trend === 'increasing' ? 'increased' : trend === 'decreasing' ? 'decreased' : 'remained stable'} this month.`;
    
    let whatChanged = 'Your spending patterns show consistency month-over-month.';
    if (topCategoryChanges.length > 0) {
      const topChange = topCategoryChanges[0];
      whatChanged = `The biggest change was in ${topChange.category}, which ${topChange.direction} significantly.`;
    }
    
    let nextSteps = 'Continue monitoring your spending patterns and look for opportunities to optimize your budget allocation.';
    if (trend === 'increasing') {
      nextSteps = 'Consider reviewing your recent purchases to identify areas where you can reduce spending.';
    } else if (trend === 'decreasing') {
      nextSteps = 'Great job reducing your spending! Consider allocating the savings toward your financial goals.';
    }
    
    return {
      success: true,
      insights: {
        overview,
        whatChanged,
        nextSteps,
        disclaimer: "This comparison insight is AI-generated for educational purposes and is not financial advice."
      },
      source: 'fallback'
    };
  }
  
  /**
   * Check if AI service is available
   */
  isAvailable() {
    return this.isConfigured;
  }
}

module.exports = MonthlyComparisonAIService;