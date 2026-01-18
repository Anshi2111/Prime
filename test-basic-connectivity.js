const axios = require('axios');

async function testBasicConnectivity() {
  try {
    console.log('Testing basic server connectivity...');
    
    // Test server health
    const response = await axios.get('http://localhost:5000/api/auth/profile');
    console.log('Server response:', response.status);
  } catch (error) {
    if (error.response?.status === 401) {
      console.log('✅ Server is running (401 expected for unauthenticated request)');
    } else {
      console.error('❌ Server connectivity issue:', error.message);
    }
  }
  
  // Test user registration
  try {
    console.log('Testing user registration...');
    const registerResponse = await axios.post('http://localhost:5000/api/auth/register', {
      email: 'testuser@example.com',
      password: 'TestPassword123!',
      name: 'Test User',
      termsAccepted: 'true'
    });
    console.log('✅ Registration successful:', registerResponse.data.user.email);
    
    // Test login
    const loginResponse = await axios.post('http://localhost:5000/api/auth/login', {
      email: 'testuser@example.com',
      password: 'TestPassword123!'
    });
    console.log('✅ Login successful, token received');
    
    // Test authenticated request
    const profileResponse = await axios.get('http://localhost:5000/api/auth/profile', {
      headers: { 'Authorization': `Bearer ${loginResponse.data.token}` }
    });
    console.log('✅ Authenticated request successful:', profileResponse.data.user.email);
    
  } catch (error) {
    console.error('❌ Auth test failed:', error.response?.data || error.message);
  }
}

testBasicConnectivity();