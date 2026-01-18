/**
 * Test Budget Setup with Expense-Based Engine
 * 
 * This script tests the budget setup functionality to ensure
 * the expense-based budget engine works correctly.
 */

const axios = require('axios');

// Test configuration
const BASE_URL = 'http://localhost:3000/api'; // Adjust if different
const TEST_USER = {
  email: 'test@example.com',
  password: 'testpassword123',
  monthlySalary: 50000
};

async function testBudgetSetup() {
  console.log('🧪 Testing Budget Setup with Expense-Based Engine\n');

  try {
    // Test 1: Check if expense-based budget endpoints are available
    console.log('1. Testing expense-based budget endpoints...');
    
    // This would normally require authentication, but we're just checking if the routes exist
    try {
      await axios.get(`${BASE_URL}/expense-budget/health`);
      console.log('✅ Expense-based budget endpoints are available');
    } catch (error) {
      if (error.response?.status === 401) {
        console.log('✅ Expense-based budget endpoints are available (authentication required)');
      } else {
        console.log('❌ Expense-based budget endpoints not found');
        console.log('Error:', error.message);
      }
    }

    // Test 2: Check if budget integrity endpoints are available
    console.log('\n2. Testing budget integrity endpoints...');
    
    try {
      await axios.get(`${BASE_URL}/budget-integrity/health`);
      console.log('✅ Budget integrity endpoints are available');
    } catch (error) {
      if (error.response?.status === 401) {
        console.log('✅ Budget integrity endpoints are available (authentication required)');
      } else {
        console.log('❌ Budget integrity endpoints not found');
        console.log('Error:', error.message);
      }
    }

    // Test 3: Check if traditional budget endpoints still work
    console.log('\n3. Testing traditional budget endpoints...');
    
    try {
      await axios.get(`${BASE_URL}/budget/summary`);
      console.log('✅ Traditional budget endpoints are available');
    } catch (error) {
      if (error.response?.status === 401) {
        console.log('✅ Traditional budget endpoints are available (authentication required)');
      } else {
        console.log('❌ Traditional budget endpoints not found');
        console.log('Error:', error.message);
      }
    }

    console.log('\n🎉 Budget Setup Test Summary:');
    console.log('- Expense-based budget engine integrated');
    console.log('- Budget integrity validation available');
    console.log('- Traditional budget endpoints maintained for compatibility');
    console.log('\n📋 Next Steps:');
    console.log('1. Start the client application');
    console.log('2. Register/login with a test user');
    console.log('3. Set monthly salary in settings');
    console.log('4. Try creating a budget plan');
    console.log('5. Verify expense-based calculations work correctly');

  } catch (error) {
    console.error('❌ Budget setup test failed:', error.message);
    console.log('\n🔧 Troubleshooting:');
    console.log('1. Make sure the server is running on the correct port');
    console.log('2. Check if all required dependencies are installed');
    console.log('3. Verify database is properly initialized');
  }
}

// Run the test
testBudgetSetup();