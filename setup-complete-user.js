const axios = require('axios');

async function setupCompleteUser() {
  try {
    console.log('🔧 Setting up complete user with proper budget...');
    
    // Login to get token
    const loginResponse = await axios.post('http://localhost:5000/api/auth/login', {
      email: 'test@financelogic.com',
      password: 'TestPassword123!'
    });
    
    const token = loginResponse.data.token;
    const headers = { 'Authorization': `Bearer ${token}` };
    
    console.log('✅ Logged in successfully');
    
    // Clean up existing data first
    console.log('🧹 Cleaning up existing data...');
    
    try {
      const categoriesResponse = await axios.get('http://localhost:5000/api/categories', { headers });
      for (const category of categoriesResponse.data.categories) {
        await axios.delete(`http://localhost:5000/api/categories/${category.id}`, { headers });
      }
    } catch (e) { /* ignore */ }
    
    try {
      const fixedResponse = await axios.get('http://localhost:5000/api/fixed-expenses', { headers });
      for (const expense of fixedResponse.data.expenses) {
        await axios.delete(`http://localhost:5000/api/fixed-expenses/${expense.id}`, { headers });
      }
    } catch (e) { /* ignore */ }
    
    // Set monthly income
    console.log('💰 Setting monthly income to ₹50,000...');
    await axios.put('http://localhost:5000/api/auth/profile', {
      monthlySalary: 50000
    }, { headers });
    
    // Create fixed expenses (₹23,000 total)
    console.log('🏠 Creating fixed expenses...');
    const fixedExpenses = [
      { categoryName: 'Rent', amount: 20000, description: 'Monthly rent payment' },
      { categoryName: 'Insurance', amount: 3000, description: 'Health insurance premium' }
    ];
    
    for (const expense of fixedExpenses) {
      await axios.post('http://localhost:5000/api/fixed-expenses', expense, { headers });
      console.log(`  ✅ Created: ${expense.categoryName} - ₹${expense.amount}`);
    }
    
    // Create variable categories (₹27,000 total to match remaining budget)
    console.log('📊 Creating variable categories...');
    const variableCategories = [
      { name: 'Food', allocation_type: 'fixed', fixed_amount: 10000, color: '#FF6B6B' },
      { name: 'Transport', allocation_type: 'fixed', fixed_amount: 8000, color: '#4ECDC4' },
      { name: 'Entertainment', allocation_type: 'fixed', fixed_amount: 9000, color: '#45B7D1' }
    ];
    
    for (const category of variableCategories) {
      await axios.post('http://localhost:5000/api/categories', category, { headers });
      console.log(`  ✅ Created: ${category.name} - ₹${category.fixed_amount}`);
    }
    
    // Mark onboarding as completed using the dedicated endpoint
    console.log('✅ Marking onboarding as completed...');
    await axios.post('http://localhost:5000/api/auth/onboarding', {
      monthlySalary: 50000,
      termsAccepted: true
    }, { headers });
    
    // Verify the setup
    console.log('\n🔍 Verifying setup...');
    const financeResponse = await axios.get('http://localhost:5000/api/finance-state', { headers });
    const state = financeResponse.data.financeState;
    
    console.log('📊 FINAL STATE:');
    console.log('Monthly Income:', `₹${state.monthlyIncome}`);
    console.log('Total Allocated:', `₹${state.totalAllocated}`);
    console.log('Total Spent:', `₹${state.totalSpent}`);
    console.log('Total Remaining:', `₹${state.totalRemaining}`);
    console.log('Unallocated Balance:', `₹${state.unallocatedBalance}`);
    console.log('Is Valid:', state.isValid);
    
    if (state.isValid && state.totalAllocated === state.monthlyIncome) {
      console.log('\n🎉 SUCCESS: User setup completed correctly!');
      console.log('✅ totalAllocated (₹50,000) = monthlyIncome (₹50,000)');
      console.log('✅ Budget is properly allocated');
      console.log('✅ Ready for transactions');
    } else {
      console.log('\n❌ SETUP FAILED:');
      if (state.validationErrors.length > 0) {
        state.validationErrors.forEach(error => {
          console.log(`- ${error.type}: ${error.message}`);
        });
      }
    }
    
    // Create a sample transaction to test spending
    console.log('\n💳 Creating sample transaction...');
    const foodCategory = await axios.get('http://localhost:5000/api/categories', { headers });
    const foodCat = foodCategory.data.categories.find(cat => cat.name === 'Food');
    
    if (foodCat) {
      await axios.post('http://localhost:5000/api/transactions', {
        category_id: foodCat.id,
        amount: 1500,
        description: 'Grocery shopping',
        status: 'user-confirmed'
      }, { headers });
      
      console.log('✅ Created sample transaction: ₹1,500 for Food');
      
      // Check updated state
      const updatedResponse = await axios.get('http://localhost:5000/api/finance-state', { headers });
      const updatedState = updatedResponse.data.financeState;
      
      console.log('\n📊 AFTER TRANSACTION:');
      console.log('Total Spent:', `₹${updatedState.totalSpent}`);
      console.log('Total Remaining:', `₹${updatedState.totalRemaining}`);
      
      const foodCategoryUpdated = updatedState.categories.find(cat => cat.name === 'Food');
      if (foodCategoryUpdated) {
        console.log('Food Category:');
        console.log(`  Allocated: ₹${foodCategoryUpdated.allocatedAmount}`);
        console.log(`  Spent: ₹${foodCategoryUpdated.spentAmount}`);
        console.log(`  Remaining: ₹${foodCategoryUpdated.remainingAmount}`);
        
        if (foodCategoryUpdated.remainingAmount === foodCategoryUpdated.allocatedAmount - foodCategoryUpdated.spentAmount) {
          console.log('✅ Spending calculation is correct!');
        } else {
          console.log('❌ Spending calculation is incorrect!');
        }
      }
    }
    
  } catch (error) {
    console.error('❌ Setup failed:', error.response?.data || error.message);
  }
}

setupCompleteUser();