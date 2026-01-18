const axios = require('axios');

async function testProfileAPI() {
  try {
    console.log('🔍 Testing Profile API...');
    
    // Login first
    const loginRes = await axios.post('http://localhost:5000/api/auth/login', {
      email: 'test@financelogic.com',
      password: 'TestPassword123!'
    });
    
    const token = loginRes.data.token;
    console.log('✅ Login successful');
    
    // Test profile endpoint
    const profileRes = await axios.get('http://localhost:5000/api/auth/profile', {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    
    console.log('\n👤 Profile API Response:');
    console.log('Full response:', JSON.stringify(profileRes.data, null, 2));
    console.log('Monthly Salary:', profileRes.data.user?.monthlySalary);
    console.log('Monthly Salary (snake_case):', profileRes.data.user?.monthly_salary);
    
  } catch (error) {
    console.error('❌ Profile API Test Failed:', error.response?.data || error.message);
  }
}

testProfileAPI();