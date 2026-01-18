const axios = require('axios');

async function createScreenshotUser() {
  try {
    console.log('🔧 Creating user with exact data from screenshot...');
    
    // Register a new user
    const registerRes = await axios.post('http://localhost:5000/api/auth/register', {
      email: 'screenshot@test.com',
      password: 'TestPassword123!',
      termsAccepted: 'true'
    });
    
    console.log('✅ User registered');
    
    // Login
    const loginRes = await axios.post('http://localhost:5000/api/auth/login', {
      email: 'screenshot@test.com',
      password: 'TestPassword123!'
    });
    
    const token = loginRes.data.token;
    console.log('✅ User logged in');
    
    // Set monthly salary
    await axios.put('http://localhost:5000/api/auth/profile', {
      monthlySalary: 50000
    }, { headers: { 'Authorization': `Bearer ${token}` } });
    
    console.log('✅ Monthly salary set to ₹50,000');
    
    // Create fixed expenses exactly as shown in screenshot
    const fixedExpenses = [
      { categoryName: 'Internet & Phone', amount: 1000, description: 'Internet and mobile bills' },
      { categoryName: 'Insurance Premium', amount: 1500, description: 'Life and health insurance' },
      { categoryName: 'Home Loan EMI', amount: 7500, description: 'Home loan EMI payment' }
    ];
    
    for (const expense of fixedExpenses) {
      await axios.post('http://localhost:5000/api/fixed-expenses', expense, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      console.log(`✅ Created fixed expense: ${expense.categoryName} - ₹${expense.amount}`);
    }
    
    // Create variable categories to complete the budget
    const remainingBudget = 50000 - (1000 + 1500 + 7500); // ₹40,000 remaining
    
    const variableCategories = [
      { name: 'Food', allocation_type: 'fixed', fixed_amount: 15000, color: '#FF6B6B' },
      { name: 'Transportation', allocation_type: 'fixed', fixed_amount: 10000, color: '#4ECDC4' },
      { name: 'Entertainment', allocation_type: 'fixed', fixed_amount: 8000, color: '#45B7D1' },
      { name: 'Savings', allocation_type: 'fixed', fixed_amount: 7000, color: '#96CEB4' }
    ];
    
    for (const category of variableCategories) {
      await axios.post('http://localhost:5000/api/categories', category, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      console.log(`✅ Created variable category: ${category.name} - ₹${category.fixed_amount}`);
    }
    
    // Test the finance state
    const financeRes = await axios.get('http://localhost:5000/api/finance-state', {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    
    const state = financeRes.data.financeState;
    
    console.log('\n📊 Screenshot User Finance State:');
    console.log('Monthly Income:', state.monthlyIncome);
    console.log('Total Allocated:', state.totalAllocated);
    console.log('Total Spent:', state.totalSpent);
    
    console.log('\n🏠 Fixed Expenses (should match screenshot):');
    state.fixedExpenses.forEach(exp => {
      console.log(`- ${exp.name}: ₹${exp.allocatedAmount} (Remaining: ₹${exp.remainingAmount})`);
    });
    
    console.log('\n💳 Variable Categories:');
    state.categories.forEach(cat => {
      console.log(`- ${cat.name}: ₹${cat.allocatedAmount} (Remaining: ₹${cat.remainingAmount})`);
    });
    
    console.log('\n🎯 Login credentials for testing:');
    console.log('Email: screenshot@test.com');
    console.log('Password: TestPassword123!');
    
  } catch (error) {
    if (error.response?.status === 409) {
      console.log('User already exists, trying to login...');
      
      const loginRes = await axios.post('http://localhost:5000/api/auth/login', {
        email: 'screenshot@test.com',
        password: 'TestPassword123!'
      });
      
      const token = loginRes.data.token;
      
      const financeRes = await axios.get('http://localhost:5000/api/finance-state', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      
      const state = financeRes.data.financeState;
      
      console.log('\n📊 Existing Screenshot User Finance State:');
      console.log('Monthly Income:', state.monthlyIncome);
      console.log('Total Allocated:', state.totalAllocated);
      console.log('Total Spent:', state.totalSpent);
      
      console.log('\n🏠 Fixed Expenses:');
      state.fixedExpenses.forEach(exp => {
        console.log(`- ${exp.name}: ₹${exp.allocatedAmount} (Remaining: ₹${exp.remainingAmount})`);
      });
    } else {
      console.error('❌ Failed:', error.response?.data || error.message);
    }
  }
}

createScreenshotUser();