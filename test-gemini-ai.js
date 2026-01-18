/**
 * Test script for Google Gemini AI integration
 * Run with: node test-gemini-ai.js
 */

require('dotenv').config();
const geminiAIService = require('./server/services/geminiAIService');

async function testGeminiAI() {
  console.log('Testing Google Gemini AI Service...\n');
  
  // Check service status
  const status = geminiAIService.getStatus();
  console.log('Service Status:', status);
  
  if (!geminiAIService.isAvailable()) {
    console.log('\n❌ Gemini AI is not available. Please check your GOOGLEKEY in .env file.');
    console.log('Get your API key from: https://makersuite.google.com/app/apikey');
    return;
  }
  
  console.log('\n✅ Gemini AI is configured and ready!\n');
  
  try {
    // Test basic prompt
    console.log('Testing basic prompt...');
    const basicResponse = await geminiAIService.generateResponse(
      'Explain what a budget is in simple terms for someone new to personal finance.'
    );
    console.log('Basic Response:', basicResponse.substring(0, 200) + '...\n');
    
    // Test financial analysis
    console.log('Testing financial analysis...');
    const sampleFinancialData = {
      totalSpending: 15000,
      categories: {
        'Food': 5000,
        'Transport': 3000,
        'Entertainment': 4000,
        'Utilities': 3000
      },
      monthlyIncome: 50000
    };
    
    const analysisResponse = await geminiAIService.generateFinancialAnalysis(sampleFinancialData);
    console.log('Financial Analysis:', analysisResponse.substring(0, 300) + '...\n');
    
    console.log('✅ All tests passed! Gemini AI is working correctly.');
    
  } catch (error) {
    console.error('❌ Test failed:', error.message);
    
    if (error.message.includes('API_KEY_INVALID')) {
      console.log('\n💡 Tip: Check if your GOOGLEKEY is valid and has the correct permissions.');
    } else if (error.message.includes('QUOTA_EXCEEDED')) {
      console.log('\n💡 Tip: You have exceeded your API quota. Check your Google Cloud billing.');
    }
  }
}

// Run the test
testGeminiAI().catch(console.error);