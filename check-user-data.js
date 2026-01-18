const axios = require('axios');

async function checkUserData() {
  try {
    console.log('🔍 Checking user data...');
    
    // Login to get token
    const loginResponse = await axios.post('http://localhost:5000/api/auth/login', {
      email: 'test@financelogic.com',
      password: 'TestPassword123!'
    });
    
    const token = loginResponse.data.token;
    const headers = { 'Authorization': `Bearer ${token}` };
    
    // Check user profile
    const profileResponse = await axios.get('http://localhost:5000/api/auth/profile', { headers });
    console.log('👤 USER PROFILE:');
    console.log('Email:', profileResponse.data.user.email);
    console.log('Monthly Salary:', `₹${profileResponse.data.user.monthlySalary}`);
    console.log('Onboarding Completed:', profileResponse.data.user.onboardingCompleted);
    
    // Check categories
    const categoriesResponse = await axios.get('http://localhost:5000/api/categories', { headers });
    console.log('\n📊 CATEGORIES:');
    console.log('Count:', categoriesResponse.data.categories.length);
    categoriesResponse.data.categories.forEach(cat => {
      console.log(`- ${cat.name}: ${cat.allocation_type} ${cat.allocation_type === 'percentage' ? cat.allocation_percentage + '%' : '₹' + cat.fixed_amount}`);
    });
    
    // Check fixed expenses
    const fixedResponse = await axios.get('http://localhost:5000/api/fixed-expenses', { headers });
    console.log('\n🏠 FIXED EXPENSES:');
    console.log('Count:', fixedResponse.data.expenses.length);
    fixedResponse.data.expenses.forEach(exp => {
      console.log(`- ${exp.category_name}: ₹${exp.amount}`);
    });
    
    // Check transactions
    const transactionsResponse = await axios.get('http://localhost:5000/api/transactions', { headers });
    console.log('\n💳 TRANSACTIONS:');
    console.log('Count:', transactionsResponse.data.transactions.length);
    
    // Calculate what the totals should be
    const totalFixed = fixedResponse.data.expenses.reduce((sum, exp) => sum + parseFloat(exp.amount), 0);
    const totalVariable = categoriesResponse.data.categories.reduce((sum, cat) => {
      if (cat.allocation_type === 'percentage') {
        return sum + (profileResponse.data.user.monthlySalary * cat.allocation_percentage / 100);
      } else {
        return sum + parseFloat(cat.fixed_amount || 0);
      }
    }, 0);
    
    console.log('\n🧮 CALCULATED TOTALS:');
    console.log('Total Fixed:', `₹${totalFixed}`);
    console.log('Total Variable:', `₹${totalVariable}`);
    console.log('Total Allocated:', `₹${totalFixed + totalVariable}`);
    console.log('Monthly Income:', `₹${profileResponse.data.user.monthlySalary}`);
    console.log('Should Match:', totalFixed + totalVariable === profileResponse.data.user.monthlySalary);
    
  } catch (error) {
    console.error('❌ Check failed:', error.response?.data || error.message);
  }
}

checkUserData();