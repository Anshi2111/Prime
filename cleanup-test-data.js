const axios = require('axios');

async function cleanupTestData() {
  try {
    // Login to get token
    const loginResponse = await axios.post('http://localhost:5000/api/auth/login', {
      email: 'test@financelogic.com',
      password: 'TestPassword123!'
    });
    
    const token = loginResponse.data.token;
    const headers = { 'Authorization': `Bearer ${token}` };
    
    console.log('🧹 Cleaning up test data...');
    
    // Delete transactions
    try {
      const transactionsResponse = await axios.get('http://localhost:5000/api/transactions', { headers });
      for (const txn of transactionsResponse.data.transactions) {
        await axios.delete(`http://localhost:5000/api/transactions/${txn.id}`, { headers });
        console.log(`Deleted transaction: ${txn.id}`);
      }
    } catch (error) {
      console.log('No transactions to delete or error:', error.response?.data?.error);
    }
    
    // Delete categories
    try {
      const categoriesResponse = await axios.get('http://localhost:5000/api/categories', { headers });
      for (const category of categoriesResponse.data.categories) {
        await axios.delete(`http://localhost:5000/api/categories/${category.id}`, { headers });
        console.log(`Deleted category: ${category.name}`);
      }
    } catch (error) {
      console.log('No categories to delete or error:', error.response?.data?.error);
    }
    
    // Delete fixed expenses
    try {
      const fixedExpensesResponse = await axios.get('http://localhost:5000/api/fixed-expenses', { headers });
      for (const expense of fixedExpensesResponse.data.expenses) {
        await axios.delete(`http://localhost:5000/api/fixed-expenses/${expense.id}`, { headers });
        console.log(`Deleted fixed expense: ${expense.category_name}`);
      }
    } catch (error) {
      console.log('No fixed expenses to delete or error:', error.response?.data?.error);
    }
    
    console.log('✅ Test data cleaned up');
    
  } catch (error) {
    console.error('❌ Cleanup failed:', error.response?.data || error.message);
  }
}

cleanupTestData();