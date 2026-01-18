// This script simulates what the Dashboard component should receive from FinanceContext
const axios = require('axios');

async function debugDashboardData() {
  try {
    console.log('🔍 Debugging Dashboard Data...');
    
    // Login first
    const loginRes = await axios.post('http://localhost:5000/api/auth/login', {
      email: 'test@financelogic.com',
      password: 'TestPassword123!'
    });
    
    const token = loginRes.data.token;
    console.log('✅ Login successful');
    
    // Simulate what FinanceContext fetchAllFinanceData does
    const [userRes, categoriesRes, fixedExpensesRes, transactionsRes] = await Promise.all([
      axios.get('http://localhost:5000/api/auth/profile', { headers: { 'Authorization': `Bearer ${token}` } }),
      axios.get('http://localhost:5000/api/categories', { headers: { 'Authorization': `Bearer ${token}` } }),
      axios.get('http://localhost:5000/api/fixed-expenses', { headers: { 'Authorization': `Bearer ${token}` } }),
      axios.get('http://localhost:5000/api/transactions?limit=1000', { headers: { 'Authorization': `Bearer ${token}` } })
    ]);
    
    // Simulate FinanceContext calculation
    const monthlyIncome = userRes.data.user?.monthlySalary || 0;
    const rawCategories = categoriesRes.data.categories || [];
    const rawFixedExpenses = fixedExpensesRes.data.expenses || [];
    const transactions = transactionsRes.data.transactions || [];
    
    console.log('\n📊 Raw Data:');
    console.log('Monthly Income:', monthlyIncome);
    console.log('Raw Categories:', rawCategories.length);
    console.log('Raw Fixed Expenses:', rawFixedExpenses.length);
    console.log('Transactions:', transactions.length);
    
    // Simulate FinanceContext normalization (like calculateDerivedValues function)
    const normalizedCategories = rawCategories.map(category => {
      let allocatedAmount;
      
      if (category.allocation_type === 'percentage') {
        allocatedAmount = Math.round((monthlyIncome * category.allocation_percentage) / 100);
      } else {
        allocatedAmount = Math.round(category.fixed_amount || 0);
      }
      
      // Calculate spent amount for this category from transactions
      const spentAmount = transactions
        .filter(txn => txn.category_id === category.id && txn.status === 'user-confirmed')
        .reduce((sum, txn) => sum + txn.amount, 0);
      
      // Calculate remaining amount (allocated - spent)
      const remainingAmount = allocatedAmount - spentAmount;
      
      return {
        ...category,
        allocatedAmount,
        spentAmount,
        remainingAmount,
        type: 'variable'
      };
    });
    
    const normalizedFixedExpenses = rawFixedExpenses.map(expense => ({
      ...expense,
      name: expense.category_name || expense.name,
      allocatedAmount: Math.round(expense.amount || 0),
      spentAmount: 0, // Fixed expenses are NOT auto-spent
      remainingAmount: Math.round(expense.amount || 0), // remaining = allocated initially
      type: 'fixed'
    }));
    
    console.log('\n💳 What Dashboard Should Receive (Variable Categories):');
    normalizedCategories.forEach(cat => {
      console.log(`- ${cat.name}:`);
      console.log(`  ID: ${cat.id}`);
      console.log(`  Allocated: ₹${cat.allocatedAmount}`);
      console.log(`  Spent: ₹${cat.spentAmount}`);
      console.log(`  Remaining: ₹${cat.remainingAmount}`);
      console.log(`  Should show in UI: ₹${cat.remainingAmount} Available`);
      console.log(`  Pay Now button: ${cat.remainingAmount > 0 ? 'ENABLED' : 'DISABLED'}`);
    });
    
    console.log('\n🏠 What Dashboard Should Receive (Fixed Expenses):');
    normalizedFixedExpenses.forEach(exp => {
      console.log(`- ${exp.name}:`);
      console.log(`  ID: ${exp.id}`);
      console.log(`  Allocated: ₹${exp.allocatedAmount}`);
      console.log(`  Spent: ₹${exp.spentAmount}`);
      console.log(`  Remaining: ₹${exp.remainingAmount}`);
      console.log(`  Should show in UI: ₹${exp.remainingAmount} (Monthly)`);
    });
    
    // Check if any category has 0 remaining (which would cause the issue)
    const zeroRemainingCategories = normalizedCategories.filter(cat => cat.remainingAmount === 0);
    const zeroRemainingFixed = normalizedFixedExpenses.filter(exp => exp.remainingAmount === 0);
    
    if (zeroRemainingCategories.length > 0 || zeroRemainingFixed.length > 0) {
      console.log('\n⚠️  FOUND ZERO REMAINING AMOUNTS:');
      zeroRemainingCategories.forEach(cat => console.log(`- Variable: ${cat.name} has ₹0 remaining`));
      zeroRemainingFixed.forEach(exp => console.log(`- Fixed: ${exp.name} has ₹0 remaining`));
    } else {
      console.log('\n✅ All categories have positive remaining amounts');
      console.log('The issue might be in the frontend rendering or FinanceContext state management');
    }
    
  } catch (error) {
    console.error('❌ Debug Failed:', error.response?.data || error.message);
  }
}

debugDashboardData();