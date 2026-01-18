const axios = require('axios');

async function testCategoryAmounts() {
  try {
    console.log('🔍 Testing Category Amounts Issue...');
    
    // Login first
    const loginRes = await axios.post('http://localhost:5000/api/auth/login', {
      email: 'test@financelogic.com',
      password: 'TestPassword123!'
    });
    
    const token = loginRes.data.token;
    console.log('✅ Login successful');
    
    // Get finance state
    const financeRes = await axios.get('http://localhost:5000/api/finance-state', {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    
    const state = financeRes.data.financeState;
    
    console.log('\n📊 Finance State Analysis:');
    console.log('Monthly Income:', state.monthlyIncome);
    console.log('Total Allocated:', state.totalAllocated);
    console.log('Total Spent:', state.totalSpent);
    
    console.log('\n💳 Variable Categories:');
    state.categories.forEach(cat => {
      console.log(`- ${cat.name}:`);
      console.log(`  Allocated: ₹${cat.allocatedAmount}`);
      console.log(`  Spent: ₹${cat.spentAmount}`);
      console.log(`  Remaining: ₹${cat.remainingAmount}`);
      console.log(`  Type: ${cat.type}`);
    });
    
    console.log('\n🏠 Fixed Expenses:');
    state.fixedExpenses.forEach(exp => {
      console.log(`- ${exp.name}:`);
      console.log(`  Allocated: ₹${exp.allocatedAmount}`);
      console.log(`  Spent: ₹${exp.spentAmount}`);
      console.log(`  Remaining: ₹${exp.remainingAmount}`);
      console.log(`  Type: ${exp.type}`);
    });
    
    console.log('\n💸 Transactions:');
    state.transactions.forEach(txn => {
      console.log(`- ${txn.description || 'No description'}: ₹${txn.amount} (Category ID: ${txn.category_id}, Status: ${txn.status})`);
    });
    
    // Check raw database data
    console.log('\n🔍 Raw Database Data:');
    const [categoriesRes, fixedRes, transactionsRes] = await Promise.all([
      axios.get('http://localhost:5000/api/categories', { headers: { 'Authorization': `Bearer ${token}` } }),
      axios.get('http://localhost:5000/api/fixed-expenses', { headers: { 'Authorization': `Bearer ${token}` } }),
      axios.get('http://localhost:5000/api/transactions', { headers: { 'Authorization': `Bearer ${token}` } })
    ]);
    
    console.log('\nRaw Categories:');
    categoriesRes.data.categories.forEach(cat => {
      console.log(`- ${cat.name} (ID: ${cat.id}): ${cat.allocation_type} - ${cat.allocation_percentage || cat.fixed_amount}`);
    });
    
    console.log('\nRaw Fixed Expenses:');
    fixedRes.data.expenses.forEach(exp => {
      console.log(`- ${exp.category_name} (ID: ${exp.id}): ₹${exp.amount}`);
    });
    
    console.log('\nRaw Transactions:');
    transactionsRes.data.transactions.forEach(txn => {
      console.log(`- ${txn.description || 'No description'} (ID: ${txn.id}): ₹${txn.amount}, Category: ${txn.category_id}, Status: ${txn.status}`);
    });
    
  } catch (error) {
    console.error('❌ Test Failed:', error.response?.data || error.message);
  }
}

testCategoryAmounts();