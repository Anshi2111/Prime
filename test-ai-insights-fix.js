const axios = require('axios');

async function testAIInsights() {
  try {
    console.log('Testing AI insights with actual user data...');
    
    // First, let's clear the cache
    console.log('1. Clearing AI cache...');
    try {
      await axios.delete('http://localhost:5000/api/ai-insights/cache', {
        headers: {
          'Authorization': 'Bearer test-token-user-3' // This won't work but let's see the error
        }
      });
    } catch (error) {
      console.log('Cache clear failed (expected):', error.response?.status);
    }

    // Test the Gemini AI service directly
    console.log('2. Testing Gemini AI service directly...');
    const geminiResponse = await axios.post('http://localhost:5000/api/gemini-ai/generate', {
      prompt: 'Test prompt: Analyze this sample transaction data: [{"date":"2025-01-15","amount":500,"category":"Food","type":"expense"}]. Return JSON with spending_behavior, risk_awareness, savings_habits, investment_guidance, month_comparison, confidence_level.'
    });
    
    console.log('Gemini AI Response:', geminiResponse.data.response.substring(0, 200) + '...');
    
    // Test transaction analysis service
    console.log('3. Testing transaction analysis...');
    const transactionResponse = await axios.get('http://localhost:5000/api/transactions?limit=5');
    console.log('Recent transactions count:', transactionResponse.data.transactions?.length || 0);
    
    console.log('AI insights system should now work properly!');
    
  } catch (error) {
    console.error('Test failed:', error.response?.data || error.message);
  }
}

testAIInsights();