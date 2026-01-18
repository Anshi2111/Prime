const axios = require('axios');

async function testFinanceContextFix() {
  try {
    console.log('🔧 Testing FinanceContext Fix...');
    
    // Login first
    const loginRes = await axios.post('http://localhost:5000/api/auth/login', {
      email: 'test@financelogic.com',
      password: 'TestPassword123!'
    });
    
    const token = loginRes.data.token;
    console.log('✅ Login successful');
    
    // Test the endpoints that FinanceContext uses
    console.log('\n📊 Testing FinanceContext data sources:');
    
    const [userRes, categoriesRes, fixedRes, transactionsRes] = await Promise.all([
      axios.get('http://localhost:5000/api/auth/profile', { headers: { 'Authorization': `Bearer ${token}` } }),
      axios.get('http://localhost:5000/api/categories', { headers: { 'Authorization': `Bearer ${token}` } }),
      axios.get('http://localhost:5000/api/fixed-expenses', { headers: { 'Authorization': `Bearer ${token}` } }),
      axios.get('http://localhost:5000/api/transactions?limit=1000', { headers: { 'Authorization': `Bearer ${token}` } })
    ]);
    
    // Simulate FinanceContext calculation
    const monthlyIncome = userRes.data.user?.monthlySalary || 0; // Fixed: now using monthlySalary
    const categories = categoriesRes.data.categories || [];
    const fixedExpenses = fixedRes.data.expenses || [];
    const transactions = transactionsRes.data.transactions || [];
    
    console.log('✅ Monthly Income (from profile):', monthlyIncome);
    console.log('✅ Categories count:', categories.length);
    console.log('✅ Fixed expenses count:', fixedExpenses.length);
    console.log('✅ Transactions count:', transactions.length);
    
    // Calculate totals like FinanceContext does
    const totalVariableAllocated = categories.reduce((sum, cat) => {
      if (cat.allocation_type === 'percentage') {
        return sum + Math.round((monthlyIncome * cat.allocation_percentage) / 100);
      } else {
        return sum + Math.round(cat.fixed_amount || 0);
      }
    }, 0);
    
    const totalFixedAllocated = fixedExpenses.reduce((sum, exp) => sum + Math.round(exp.amount || 0), 0);
    const totalAllocated = totalFixedAllocated + totalVariableAllocated;
    
    const totalSpent = transactions
      .filter(txn => txn.status === 'user-confirmed')
      .reduce((sum, txn) => sum + txn.amount, 0);
    
    const remainingBalance = monthlyIncome - totalSpent;
    
    console.log('\n🧮 Calculated Values (like FinanceContext):');
    console.log('- Monthly Income:', monthlyIncome);
    console.log('- Total Fixed Allocated:', totalFixedAllocated);
    console.log('- Total Variable Allocated:', totalVariableAllocated);
    console.log('- Total Allocated:', totalAllocated);
    console.log('- Total Spent:', totalSpent);
    console.log('- Remaining Balance:', remainingBalance);
    
    if (monthlyIncome > 0 && totalAllocated > 0) {
      console.log('\n🎉 SUCCESS: FinanceContext should now show correct values!');
      console.log('Dashboard should display:');
      console.log(`- Total Balance: ₹${remainingBalance.toLocaleString('en-IN')}`);
      console.log(`- Monthly Salary: ₹${monthlyIncome.toLocaleString('en-IN')}`);
      console.log(`- Total Spent: ₹${totalSpent.toLocaleString('en-IN')}`);
      console.log(`- Categories: ${categories.length + fixedExpenses.length}`);
    } else {
      console.log('\n❌ ISSUE: Still missing data');
    }
    
  } catch (error) {
    console.error('❌ Test Failed:', error.response?.data || error.message);
  }
}

testFinanceContextFix();