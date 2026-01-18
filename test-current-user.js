const axios = require('axios');

async function testCurrentUser() {
  try {
    console.log('🔍 Testing which user is currently logged in...');
    
    // Try different user credentials to see which one matches the screenshot
    const testUsers = [
      { email: 'anshi@gmail.com', password: 'password123' },
      { email: 'rushii@gmail.com', password: 'password123' },
      { email: 'test@financelogic.com', password: 'TestPassword123!' },
      { email: 'aabbcc@gmail.com', password: 'password123' }
    ];
    
    for (const user of testUsers) {
      try {
        console.log(`\n🔐 Trying to login as ${user.email}...`);
        
        const loginRes = await axios.post('http://localhost:5000/api/auth/login', {
          email: user.email,
          password: user.password
        });
        
        const token = loginRes.data.token;
        console.log('✅ Login successful');
        
        // Get user's data
        const [profileRes, categoriesRes, fixedRes] = await Promise.all([
          axios.get('http://localhost:5000/api/auth/profile', { headers: { 'Authorization': `Bearer ${token}` } }),
          axios.get('http://localhost:5000/api/categories', { headers: { 'Authorization': `Bearer ${token}` } }),
          axios.get('http://localhost:5000/api/fixed-expenses', { headers: { 'Authorization': `Bearer ${token}` } })
        ]);
        
        const profile = profileRes.data.user;
        const categories = categoriesRes.data.categories;
        const fixedExpenses = fixedRes.data.expenses;
        
        console.log(`📊 ${user.email} data:`);
        console.log(`- Monthly Salary: ₹${profile.monthlySalary}`);
        console.log(`- Variable Categories: ${categories.length}`);
        console.log(`- Fixed Expenses: ${fixedExpenses.length}`);
        
        // Check if this user has the categories from the screenshot
        const hasInternetPhone = fixedExpenses.some(exp => exp.category_name === 'Internet & Phone' && exp.amount === 1000);
        const hasInsurance = fixedExpenses.some(exp => exp.category_name === 'Insurance Premium' && exp.amount === 1500);
        const hasHomeLoan = fixedExpenses.some(exp => exp.category_name === 'Home Loan EMI' && exp.amount === 7500);
        
        if (hasInternetPhone && hasInsurance && hasHomeLoan) {
          console.log('🎯 FOUND THE USER FROM SCREENSHOT!');
          console.log('This user has the exact fixed expenses shown in the browser');
          
          console.log('\n🏠 Fixed Expenses:');
          fixedExpenses.forEach(exp => {
            console.log(`- ${exp.category_name}: ₹${exp.amount}`);
          });
          
          console.log('\n💳 Variable Categories:');
          categories.forEach(cat => {
            console.log(`- ${cat.name}: ${cat.allocation_type} - ${cat.allocation_percentage || cat.fixed_amount}`);
          });
          
          return; // Found the user, exit
        }
        
      } catch (error) {
        console.log(`❌ Login failed for ${user.email}`);
      }
    }
    
    console.log('\n⚠️  Could not find the user from the screenshot');
    
  } catch (error) {
    console.error('❌ Test Failed:', error.message);
  }
}

testCurrentUser();