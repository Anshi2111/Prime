const axios = require('axios');

async function testCurrentState() {
  try {
    console.log('🔍 Testing current finance state...');
    
    // Login to get token
    const loginResponse = await axios.post('http://localhost:5000/api/auth/login', {
      email: 'test@financelogic.com',
      password: 'TestPassword123!'
    });
    
    const token = loginResponse.data.token;
    const headers = { 'Authorization': `Bearer ${token}` };
    
    console.log('✅ Logged in successfully');
    
    // Get finance state
    const financeResponse = await axios.get('http://localhost:5000/api/finance-state', { headers });
    const state = financeResponse.data.financeState;
    
    console.log('\n📊 CURRENT FINANCE STATE:');
    console.log('Monthly Income:', `₹${state.monthlyIncome}`);
    console.log('Total Categories:', state.totalCategories);
    console.log('Total Allocated:', `₹${state.totalAllocated}`);
    console.log('Total Spent:', `₹${state.totalSpent}`);
    console.log('Total Remaining:', `₹${state.totalRemaining}`);
    console.log('Unallocated Balance:', `₹${state.unallocatedBalance}`);
    console.log('Is Valid:', state.isValid);
    
    if (state.validationErrors.length > 0) {
      console.log('\n❌ VALIDATION ERRORS:');
      state.validationErrors.forEach(error => {
        console.log(`- ${error.type}: ${error.message}`);
      });
    }
    
    console.log('\n📋 CATEGORIES:');
    console.log('Fixed Expenses:');
    state.fixedExpenses.forEach(exp => {
      console.log(`  - ${exp.name}: allocated ₹${exp.allocatedAmount}, spent ₹${exp.spentAmount}, remaining ₹${exp.remainingAmount}`);
    });
    
    console.log('Variable Categories:');
    state.categories.forEach(cat => {
      console.log(`  - ${cat.name}: allocated ₹${cat.allocatedAmount}, spent ₹${cat.spentAmount}, remaining ₹${cat.remainingAmount}`);
    });
    
    // Check if total balance equals monthly income
    console.log('\n🔍 BALANCE CHECK:');
    console.log('Monthly Income:', `₹${state.monthlyIncome}`);
    console.log('Total Allocated:', `₹${state.totalAllocated}`);
    console.log('Total Remaining:', `₹${state.totalRemaining}`);
    console.log('Total Spent:', `₹${state.totalSpent}`);
    
    const calculatedRemaining = state.totalAllocated - state.totalSpent;
    console.log('Calculated Remaining (allocated - spent):', `₹${calculatedRemaining}`);
    
    if (state.totalRemaining === state.monthlyIncome) {
      console.log('⚠️  ISSUE FOUND: Total Remaining equals Monthly Income');
      console.log('   This suggests spending is not being deducted from remaining amounts');
    }
    
    if (state.totalAllocated !== state.monthlyIncome) {
      console.log('⚠️  ISSUE FOUND: Total Allocated does not equal Monthly Income');
      console.log(`   Difference: ₹${state.totalAllocated - state.monthlyIncome}`);
    }
    
    // Get recent transactions
    const transactionsResponse = await axios.get('http://localhost:5000/api/transactions?limit=5', { headers });
    console.log('\n💳 RECENT TRANSACTIONS:');
    if (transactionsResponse.data.transactions.length === 0) {
      console.log('  No transactions found');
    } else {
      transactionsResponse.data.transactions.forEach(txn => {
        console.log(`  - ₹${txn.amount} to category ${txn.category_id} (${txn.status})`);
      });
    }
    
  } catch (error) {
    console.error('❌ Test failed:', error.response?.data || error.message);
  }
}

testCurrentState();