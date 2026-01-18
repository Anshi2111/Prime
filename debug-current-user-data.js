const axios = require('axios');

async function debugCurrentUserData() {
  try {
    console.log('🔍 Debugging current user data (rushii@gmail.com)...');
    
    // The user in the screenshot appears to be rushii@gmail.com
    // Let's check what password they might be using
    const possiblePasswords = ['password123', 'TestPassword123!', '123456', 'rushii123'];
    
    let token = null;
    
    for (const password of possiblePasswords) {
      try {
        const loginRes = await axios.post('http://localhost:5000/api/auth/login', {
          email: 'rushii@gmail.com',
          password: password
        });
        
        token = loginRes.data.token;
        console.log(`✅ Login successful with password: ${password}`);
        break;
      } catch (error) {
        console.log(`❌ Failed with password: ${password}`);
      }
    }
    
    if (!token) {
      console.log('Could not login to rushii@gmail.com, trying other users...');
      
      // Try the screenshot test user we created
      try {
        const loginRes = await axios.post('http://localhost:5000/api/auth/login', {
          email: 'screenshot@test.com',
          password: 'TestPassword123!'
        });
        token = loginRes.data.token;
        console.log('✅ Using screenshot@test.com user');
      } catch (error) {
        console.log('❌ Could not login to any user');
        return;
      }
    }
    
    // Get all data that FinanceContext would fetch
    const [userRes, categoriesRes, fixedRes, transactionsRes, financeStateRes] = await Promise.all([
      axios.get('http://localhost:5000/api/auth/profile', { headers: { 'Authorization': `Bearer ${token}` } }),
      axios.get('http://localhost:5000/api/categories', { headers: { 'Authorization': `Bearer ${token}` } }),
      axios.get('http://localhost:5000/api/fixed-expenses', { headers: { 'Authorization': `Bearer ${token}` } }),
      axios.get('http://localhost:5000/api/transactions', { headers: { 'Authorization': `Bearer ${token}` } }),
      axios.get('http://localhost:5000/api/finance-state', { headers: { 'Authorization': `Bearer ${token}` } })
    ]);
    
    console.log('\n📊 Current User Data:');
    console.log('Monthly Salary:', userRes.data.user?.monthlySalary);
    console.log('Categories Count:', categoriesRes.data.categories?.length);
    console.log('Fixed Expenses Count:', fixedRes.data.expenses?.length);
    console.log('Transactions Count:', transactionsRes.data.transactions?.length);
    
    console.log('\n💳 Raw Categories from API:');
    categoriesRes.data.categories?.forEach(cat => {
      console.log(`- ${cat.name} (ID: ${cat.id}): ${cat.allocation_type} - ${cat.allocation_percentage || cat.fixed_amount}`);
    });
    
    console.log('\n🏠 Raw Fixed Expenses from API:');
    fixedRes.data.expenses?.forEach(exp => {
      console.log(`- ${exp.category_name} (ID: ${exp.id}): ₹${exp.amount}`);
    });
    
    console.log('\n💸 Raw Transactions from API:');
    transactionsRes.data.transactions?.forEach(txn => {
      console.log(`- ${txn.description || 'No description'} (ID: ${txn.id}): ₹${txn.amount}, Category: ${txn.category_id}, Status: ${txn.status}`);
    });
    
    console.log('\n🧮 Finance State (What Dashboard Should Get):');
    const state = financeStateRes.data.financeState;
    console.log('Monthly Income:', state.monthlyIncome);
    console.log('Total Allocated:', state.totalAllocated);
    console.log('Total Spent:', state.totalSpent);
    
    console.log('\n💳 Processed Variable Categories (What Dashboard Should Show):');
    state.categories?.forEach(cat => {
      console.log(`- ${cat.name}:`);
      console.log(`  Allocated: ₹${cat.allocatedAmount}`);
      console.log(`  Spent: ₹${cat.spentAmount}`);
      console.log(`  Remaining: ₹${cat.remainingAmount} ← This should show in UI`);
      console.log(`  Available in UI: ${cat.remainingAmount > 0 ? 'YES' : 'NO (₹0.00)'}`);
    });
    
    console.log('\n🏠 Processed Fixed Expenses (What Dashboard Should Show):');
    state.fixedExpenses?.forEach(exp => {
      console.log(`- ${exp.name}:`);
      console.log(`  Allocated: ₹${exp.allocatedAmount}`);
      console.log(`  Spent: ₹${exp.spentAmount}`);
      console.log(`  Remaining: ₹${exp.remainingAmount} ← This should show in UI`);
    });
    
    // Check if any category has 0 remaining
    const zeroCategories = state.categories?.filter(cat => cat.remainingAmount === 0) || [];
    const zeroFixed = state.fixedExpenses?.filter(exp => exp.remainingAmount === 0) || [];
    
    if (zeroCategories.length > 0 || zeroFixed.length > 0) {
      console.log('\n⚠️  FOUND ZERO REMAINING AMOUNTS:');
      zeroCategories.forEach(cat => console.log(`- Variable: ${cat.name} has ₹0 remaining (spent: ₹${cat.spentAmount}, allocated: ₹${cat.allocatedAmount})`));
      zeroFixed.forEach(exp => console.log(`- Fixed: ${exp.name} has ₹0 remaining`));
    } else {
      console.log('\n✅ All categories have positive remaining amounts');
      console.log('The issue is likely in the frontend FinanceContext or Dashboard rendering');
    }
    
  } catch (error) {
    console.error('❌ Debug Failed:', error.response?.data || error.message);
  }
}

debugCurrentUserData();