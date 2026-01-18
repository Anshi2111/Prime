const axios = require('axios');

async function testTransactionSaving() {
  try {
    console.log('🔧 Testing Transaction Saving Issue...');
    
    // Login with our test user
    const loginRes = await axios.post('http://localhost:5000/api/auth/login', {
      email: 'screenshot@test.com',
      password: 'TestPassword123!'
    });
    
    const token = loginRes.data.token;
    console.log('✅ Login successful');
    
    // Get current finance state
    const financeRes = await axios.get('http://localhost:5000/api/finance-state', {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    
    const state = financeRes.data.financeState;
    const transportationCategory = state.categories.find(cat => cat.name === 'Transportation');
    
    if (!transportationCategory) {
      console.log('❌ Transportation category not found');
      return;
    }
    
    console.log('\n📊 Transportation Category:');
    console.log('- ID:', transportationCategory.id);
    console.log('- Allocated:', transportationCategory.allocatedAmount);
    console.log('- Spent:', transportationCategory.spentAmount);
    console.log('- Remaining:', transportationCategory.remainingAmount);
    
    // Test the UPI confirm-payment endpoint
    console.log('\n🧪 Testing UPI confirm-payment endpoint...');
    
    try {
      const paymentRes = await axios.post('http://localhost:5000/api/upi/confirm-payment', {
        categoryId: transportationCategory.id,
        amount: 2000,
        description: 'Test payment for transportation',
        upiApp: 'Google Pay'
      }, { headers: { 'Authorization': `Bearer ${token}` } });
      
      console.log('✅ Payment confirmed successfully!');
      console.log('Response:', paymentRes.data);
      
    } catch (error) {
      console.log('❌ Payment confirmation failed!');
      console.log('Error status:', error.response?.status);
      console.log('Error message:', error.response?.data?.error);
      console.log('Error details:', error.response?.data?.details);
      
      if (error.response?.data?.error?.includes('current_balance')) {
        console.log('\n🔍 DIAGNOSIS: The UPI endpoint is using old current_balance system!');
        console.log('The endpoint needs to be updated to use the new finance system.');
      }
    }
    
    // Test the regular transactions endpoint (which should work)
    console.log('\n🧪 Testing regular transactions endpoint...');
    
    try {
      const transactionRes = await axios.post('http://localhost:5000/api/transactions', {
        category_id: transportationCategory.id,
        amount: 1500,
        description: 'Test transaction via regular endpoint',
        status: 'user-confirmed'
      }, { headers: { 'Authorization': `Bearer ${token}` } });
      
      console.log('✅ Regular transaction created successfully!');
      console.log('Transaction ID:', transactionRes.data.transaction?.id);
      
    } catch (error) {
      console.log('❌ Regular transaction failed!');
      console.log('Error:', error.response?.data?.error);
    }
    
  } catch (error) {
    console.error('❌ Test failed:', error.response?.data || error.message);
  }
}

testTransactionSaving();