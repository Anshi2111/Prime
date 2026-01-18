const axios = require('axios');

// Configure axios for testing
const api = axios.create({
  baseURL: 'http://localhost:5000',
  timeout: 10000
});

async function testAuthFlow() {
  console.log('🧪 Testing SmartKharch Authentication Flow...\n');

  try {
    // Test 1: Health Check
    console.log('1️⃣ Testing server health...');
    const healthResponse = await api.get('/api/health');
    console.log('✅ Server is healthy:', healthResponse.data);

    // Test 2: Register new user
    console.log('\n2️⃣ Testing user registration...');
    const testEmail = `test${Date.now()}@example.com`;
    const registerResponse = await api.post('/api/auth/register', {
      email: testEmail,
      password: 'password123',
      termsAccepted: 'true'
    });
    console.log('✅ Registration successful:', {
      message: registerResponse.data.message,
      userId: registerResponse.data.user.id,
      email: registerResponse.data.user.email,
      tokenExists: !!registerResponse.data.token
    });

    const token = registerResponse.data.token;

    // Test 3: Verify token with profile endpoint
    console.log('\n3️⃣ Testing token verification...');
    const profileResponse = await api.get('/api/auth/profile', {
      headers: { Authorization: `Bearer ${token}` }
    });
    console.log('✅ Token verification successful:', {
      userId: profileResponse.data.user.id,
      email: profileResponse.data.user.email,
      onboardingCompleted: profileResponse.data.user.onboardingCompleted
    });

    // Test 4: Complete onboarding
    console.log('\n4️⃣ Testing onboarding completion...');
    const onboardingResponse = await api.post('/api/auth/onboarding', {
      monthlySalary: 50000,
      termsAccepted: 'true'
    }, {
      headers: { Authorization: `Bearer ${token}` }
    });
    console.log('✅ Onboarding successful:', onboardingResponse.data);

    // Test 5: Verify onboarding completion
    console.log('\n5️⃣ Verifying onboarding completion...');
    const updatedProfileResponse = await api.get('/api/auth/profile', {
      headers: { Authorization: `Bearer ${token}` }
    });
    console.log('✅ Profile updated:', {
      onboardingCompleted: updatedProfileResponse.data.user.onboardingCompleted,
      monthlySalary: updatedProfileResponse.data.user.monthlySalary
    });

    // Test 6: Test login with created user
    console.log('\n6️⃣ Testing login with created user...');
    const loginResponse = await api.post('/api/auth/login', {
      email: testEmail,
      password: 'password123'
    });
    console.log('✅ Login successful:', {
      message: loginResponse.data.message,
      tokenExists: !!loginResponse.data.token,
      onboardingCompleted: loginResponse.data.user.onboardingCompleted
    });

    console.log('\n🎉 All authentication tests passed successfully!');
    console.log('\n📊 Test Summary:');
    console.log('- Server health: ✅');
    console.log('- User registration: ✅');
    console.log('- Token verification: ✅');
    console.log('- Onboarding completion: ✅');
    console.log('- Profile update: ✅');
    console.log('- User login: ✅');

  } catch (error) {
    console.error('\n❌ Test failed:', {
      message: error.message,
      status: error.response?.status,
      data: error.response?.data,
      url: error.config?.url,
      method: error.config?.method
    });
  }
}

// Test invalid token handling
async function testTokenExpiry() {
  console.log('\n🔒 Testing token expiry handling...');
  
  try {
    // Test with invalid token
    await api.get('/api/auth/profile', {
      headers: { Authorization: 'Bearer invalid_token_here' }
    });
  } catch (error) {
    if (error.response?.status === 401) {
      console.log('✅ Invalid token correctly rejected:', error.response.data);
    } else {
      console.log('❌ Unexpected error:', error.response?.data);
    }
  }

  try {
    // Test with missing token
    await api.get('/api/auth/profile');
  } catch (error) {
    if (error.response?.status === 401) {
      console.log('✅ Missing token correctly rejected:', error.response.data);
    } else {
      console.log('❌ Unexpected error:', error.response?.data);
    }
  }
}

// Run tests
testAuthFlow().then(() => {
  return testTokenExpiry();
}).then(() => {
  console.log('\n🏁 All tests completed!');
}).catch(console.error);