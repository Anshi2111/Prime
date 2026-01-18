const axios = require('axios');

async function testFinanceAPI() {
  try {
    console.log('🔍 Testing Finance API...');
    
    // Login first
    const loginRes = await axios.post('http://localhost:5000/api/auth/login', {
      email: 'test@financelogic.com',
      password: 'TestPassword123!'
    });
    
    const token = loginRes.data.token;
    console.log('✅ Login successful');
    
    // Test finance-state endpoint
    const financeRes = await axios.get('http://localhost:5000/api/finance-state', {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    
    console.log('\n📊 Finance State API Response:');
    const state = financeRes.data.financeState;
    console.log('Monthly Income:', state.monthlyIncome);
    console.log('Total Allocated:', state.totalAllocated);
    console.log('Total Spent:', state.totalSpent);
    console.log('Remaining Balance:', state.remainingBalance);
    console.log('Categories Count:', state.categories.length);
    console.log('Fixed Expenses Count:', state.fixedExpenses.length);
    console.log('Total Categories:', state.totalCategories);
    
    // Test individual endpoints that FinanceContext uses
    console.log('\n🔍 Testing individual endpoints...');
    
    const [userRes, categoriesRes, fixedRes, transactionsRes] = await Promise.all([
      axios.get('http://localhost:5000/api/auth/profile', { headers: { 'Authorization': `Bearer ${token}` } }),
      axios.get('http://localhost:5000/api/categories', { headers: { 'Authorization': `Bearer ${token}` } }),
      axios.get('http://localhost:5000/api/fixed-expenses', { headers: { 'Authorization': `Bearer ${token}` } }),
      axios.get('http://localhost:5000/api/transactions?limit=1000', { headers: { 'Authorization': `Bearer ${token}` } })
    ]);
    
    console.log('User monthly salary:', userRes.data.user?.monthlySalary);
    console.log('Categories count:', categoriesRes.data.categories?.length);
    console.log('Fixed expenses count:', fixedRes.data.expenses?.length);
    console.log('Transactions count:', transactionsRes.data.transactions?.length);
    
    if (state.monthlyIncome === 0) {
      console.log('\n❌ ISSUE FOUND: Monthly income is 0 in finance state');
      console.log('Raw user data:', userRes.data.user);
    }
    
  } catch (error) {
    console.error('❌ API Test Failed:', error.response?.data || error.message);
    if (error.response?.status === 401) {
      console.error('Authentication failed - check token');
    }
  }
}

testFinanceAPI();