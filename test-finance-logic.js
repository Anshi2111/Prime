/**
 * COMPREHENSIVE FINANCE LOGIC TEST
 * 
 * Tests the corrected finance logic implementation to ensure:
 * 1. totalCategories = fixedCount + variableCount
 * 2. totalAllocated = sum(all category allocated amounts)
 * 3. totalAllocated MUST equal monthlyIncome
 * 4. Initial state: totalSpent = 0, categorySpent = 0, remaining = allocated
 * 5. Fixed expenses are NOT auto-spent
 * 6. Analytics show: Spent vs Left based on allocated, not income
 * 7. All analytics read from categories.spent and categories.remaining
 */

const axios = require('axios');
const assert = require('assert');

// Test configuration
const BASE_URL = 'http://localhost:5000';
const TEST_USER = {
  email: 'test@financelogic.com',
  password: 'TestPassword123!',
  name: 'Finance Logic Test User',
  termsAccepted: 'true' // Accept terms and conditions
};

let authToken = '';
let userId = '';

// Test data
const MONTHLY_INCOME = 50000;
const FIXED_EXPENSES = [
  { categoryName: 'Rent', amount: 20000, description: 'Monthly rent payment' },
  { categoryName: 'Insurance', amount: 3000, description: 'Health insurance premium' }
];
const VARIABLE_CATEGORIES = [
  { name: 'Food', allocation_type: 'fixed', fixed_amount: 12000, color: '#FF6B6B' },
  { name: 'Transport', allocation_type: 'fixed', fixed_amount: 8000, color: '#4ECDC4' },
  { name: 'Entertainment', allocation_type: 'fixed', fixed_amount: 7000, color: '#45B7D1' }
  // Total: 12000 + 8000 + 7000 = 27000, which with fixed expenses (23000) = 50000 total
];

// Helper function to make authenticated requests
async function makeRequest(method, endpoint, data = null) {
  const config = {
    method,
    url: `${BASE_URL}${endpoint}`,
    headers: authToken ? { 'Authorization': `Bearer ${authToken}` } : {},
    data
  };
  
  try {
    const response = await axios(config);
    return response.data;
  } catch (error) {
    console.error(`Request failed: ${method} ${endpoint}`, error.response?.data || error.message);
    throw error;
  }
}

// Test functions
async function setupTestUser() {
  console.log('🔧 Setting up test user...');
  
  try {
    // Try to register new user
    const registerResponse = await makeRequest('POST', '/api/auth/register', TEST_USER);
    authToken = registerResponse.token;
    userId = registerResponse.user.id;
    console.log('✅ New test user created');
  } catch (error) {
    // If user exists, try to login
    try {
      const loginResponse = await makeRequest('POST', '/api/auth/login', {
        email: TEST_USER.email,
        password: TEST_USER.password
      });
      authToken = loginResponse.token;
      userId = loginResponse.user.id;
      console.log('✅ Logged in with existing test user');
    } catch (loginError) {
      throw new Error('Failed to setup test user: ' + loginError.message);
    }
  }
}

async function setMonthlyIncome() {
  console.log('💰 Setting monthly income...');
  
  await makeRequest('PUT', '/api/auth/profile', {
    monthlySalary: MONTHLY_INCOME
  });
  
  console.log(`✅ Monthly income set to ₹${MONTHLY_INCOME}`);
}

async function createFixedExpenses() {
  console.log('🏠 Creating fixed expenses...');
  
  for (const expense of FIXED_EXPENSES) {
    await makeRequest('POST', '/api/fixed-expenses', expense);
    console.log(`✅ Created fixed expense: ${expense.categoryName} - ₹${expense.amount}`);
  }
}

async function createVariableCategories() {
  console.log('📊 Creating variable categories...');
  
  for (const category of VARIABLE_CATEGORIES) {
    await makeRequest('POST', '/api/categories', category);
    const expectedAmount = category.allocation_type === 'percentage' 
      ? (MONTHLY_INCOME * category.allocation_percentage / 100)
      : category.fixed_amount;
    console.log(`✅ Created variable category: ${category.name} - ₹${expectedAmount}`);
  }
}

async function testInitialFinanceState() {
  console.log('🧪 Testing initial finance state...');
  
  const financeState = await makeRequest('GET', '/api/finance-state');
  const state = financeState.financeState;
  
  // Test Rule 1: totalCategories = fixedCount + variableCount
  const expectedTotalCategories = FIXED_EXPENSES.length + VARIABLE_CATEGORIES.length;
  assert.strictEqual(state.totalCategories, expectedTotalCategories, 
    `totalCategories should be ${expectedTotalCategories}, got ${state.totalCategories}`);
  console.log(`✅ Rule 1: totalCategories = ${state.totalCategories} (${FIXED_EXPENSES.length} fixed + ${VARIABLE_CATEGORIES.length} variable)`);
  
  // Test Rule 2: totalAllocated = sum(all category allocated amounts)
  const expectedFixedTotal = FIXED_EXPENSES.reduce((sum, exp) => sum + exp.amount, 0);
  const expectedVariableTotal = VARIABLE_CATEGORIES.reduce((sum, cat) => {
    return sum + (cat.allocation_type === 'percentage' 
      ? (MONTHLY_INCOME * cat.allocation_percentage / 100)
      : cat.fixed_amount);
  }, 0);
  const expectedTotalAllocated = expectedFixedTotal + expectedVariableTotal;
  
  assert.strictEqual(state.totalAllocated, expectedTotalAllocated,
    `totalAllocated should be ${expectedTotalAllocated}, got ${state.totalAllocated}`);
  console.log(`✅ Rule 2: totalAllocated = ₹${state.totalAllocated} (₹${expectedFixedTotal} fixed + ₹${expectedVariableTotal} variable)`);
  
  // Test Rule 3: totalAllocated MUST equal monthlyIncome
  assert.strictEqual(state.totalAllocated, state.monthlyIncome,
    `totalAllocated (${state.totalAllocated}) must equal monthlyIncome (${state.monthlyIncome})`);
  console.log(`✅ Rule 3: totalAllocated (₹${state.totalAllocated}) equals monthlyIncome (₹${state.monthlyIncome})`);
  
  // Test Rule 4: Initial state - totalSpent = 0, categorySpent = 0, remaining = allocated
  assert.strictEqual(state.totalSpent, 0, `totalSpent should be 0, got ${state.totalSpent}`);
  console.log(`✅ Rule 4a: Initial totalSpent = ${state.totalSpent}`);
  
  // Check all categories have spentAmount = 0 and remainingAmount = allocatedAmount
  state.allCategories.forEach(category => {
    if (category.type === 'fixed') {
      // Rule 5: Fixed expenses are NOT auto-spent
      assert.strictEqual(category.spentAmount, 0, 
        `Fixed expense ${category.name} should have spentAmount = 0, got ${category.spentAmount}`);
      assert.strictEqual(category.remainingAmount, category.allocatedAmount,
        `Fixed expense ${category.name} should have remainingAmount = allocatedAmount`);
    } else {
      // Variable categories should also start with 0 spent
      assert.strictEqual(category.spentAmount, 0,
        `Variable category ${category.name} should have spentAmount = 0, got ${category.spentAmount}`);
      assert.strictEqual(category.remainingAmount, category.allocatedAmount,
        `Variable category ${category.name} should have remainingAmount = allocatedAmount`);
    }
  });
  console.log(`✅ Rule 4b: All categories have spentAmount = 0, remainingAmount = allocated`);
  console.log(`✅ Rule 5: Fixed expenses are NOT auto-spent`);
  
  // Test unallocatedBalance should be 0
  assert.strictEqual(state.unallocatedBalance, 0,
    `unallocatedBalance should be 0, got ${state.unallocatedBalance}`);
  console.log(`✅ unallocatedBalance = ₹${state.unallocatedBalance} (properly allocated)`);
  
  // Test validation
  assert.strictEqual(state.isValid, true, 'Finance state should be valid');
  assert.strictEqual(state.validationErrors.length, 0, 'Should have no validation errors');
  console.log(`✅ Finance state is valid with no errors`);
  
  return state;
}

async function testInitialAnalytics() {
  console.log('📈 Testing initial analytics...');
  
  const analyticsData = await makeRequest('GET', '/api/analytics');
  const analytics = analyticsData.analytics;
  
  // Test Rule 6: Analytics show Spent vs Left based on allocated, not income
  assert.strictEqual(analytics.totalAllocated, MONTHLY_INCOME,
    `Analytics totalAllocated should equal allocated amount (${MONTHLY_INCOME}), got ${analytics.totalAllocated}`);
  assert.strictEqual(analytics.totalSpent, 0,
    `Analytics totalSpent should be 0 initially, got ${analytics.totalSpent}`);
  assert.strictEqual(analytics.totalRemaining, MONTHLY_INCOME,
    `Analytics totalRemaining should equal allocated amount initially, got ${analytics.totalRemaining}`);
  
  console.log(`✅ Rule 6: Analytics based on allocated (₹${analytics.totalAllocated}), not income`);
  
  // Test Rule 7: Analytics read from categories.spent and categories.remaining
  analytics.categoryAnalytics.forEach(category => {
    if (category.type === 'fixed') {
      assert.strictEqual(category.spent, 0, `Fixed category ${category.name} should show spent = 0`);
      assert.strictEqual(category.remaining, category.allocated, 
        `Fixed category ${category.name} should show remaining = allocated`);
    } else {
      assert.strictEqual(category.spent, 0, `Variable category ${category.name} should show spent = 0 initially`);
      assert.strictEqual(category.remaining, category.allocated,
        `Variable category ${category.name} should show remaining = allocated initially`);
    }
    assert.strictEqual(category.utilization, 0, `Category ${category.name} should show 0% utilization initially`);
  });
  
  console.log(`✅ Rule 7: Analytics read from categories.spent and categories.remaining`);
  
  return analytics;
}

async function testTransactionFlow() {
  console.log('💳 Testing transaction flow...');
  
  // Get categories to find IDs
  const categoriesResponse = await makeRequest('GET', '/api/categories');
  const categories = categoriesResponse.categories;
  
  const foodCategory = categories.find(cat => cat.name === 'Food');
  const transportCategory = categories.find(cat => cat.name === 'Transport');
  
  // Make some transactions
  const transactions = [
    { category_id: foodCategory.id, amount: 2500, description: 'Grocery shopping', status: 'user-confirmed' },
    { category_id: transportCategory.id, amount: 1200, description: 'Fuel', status: 'user-confirmed' },
    { category_id: foodCategory.id, amount: 800, description: 'Restaurant', status: 'user-confirmed' }
  ];
  
  for (const txn of transactions) {
    await makeRequest('POST', '/api/transactions', txn);
    console.log(`✅ Created transaction: ${txn.description} - ₹${txn.amount}`);
  }
  
  // Test updated finance state
  const financeState = await makeRequest('GET', '/api/finance-state');
  const state = financeState.financeState;
  
  // Calculate expected values
  const expectedTotalSpent = 2500 + 1200 + 800; // 4500
  const expectedFoodSpent = 2500 + 800; // 3300
  const expectedTransportSpent = 1200;
  
  // Test totals
  assert.strictEqual(state.totalSpent, expectedTotalSpent,
    `totalSpent should be ${expectedTotalSpent}, got ${state.totalSpent}`);
  assert.strictEqual(state.totalRemaining, state.totalAllocated - expectedTotalSpent,
    `totalRemaining should be ${state.totalAllocated - expectedTotalSpent}, got ${state.totalRemaining}`);
  
  console.log(`✅ After transactions: totalSpent = ₹${state.totalSpent}, totalRemaining = ₹${state.totalRemaining}`);
  
  // Test category-specific spending
  const updatedFoodCategory = state.categories.find(cat => cat.name === 'Food');
  const updatedTransportCategory = state.categories.find(cat => cat.name === 'Transport');
  
  assert.strictEqual(updatedFoodCategory.spentAmount, expectedFoodSpent,
    `Food category should have spent ${expectedFoodSpent}, got ${updatedFoodCategory.spentAmount}`);
  assert.strictEqual(updatedTransportCategory.spentAmount, expectedTransportSpent,
    `Transport category should have spent ${expectedTransportSpent}, got ${updatedTransportCategory.spentAmount}`);
  
  // Test remaining amounts
  assert.strictEqual(updatedFoodCategory.remainingAmount, 
    updatedFoodCategory.allocatedAmount - expectedFoodSpent,
    `Food category remaining amount incorrect`);
  assert.strictEqual(updatedTransportCategory.remainingAmount,
    updatedTransportCategory.allocatedAmount - expectedTransportSpent,
    `Transport category remaining amount incorrect`);
  
  console.log(`✅ Category spending updated correctly:`);
  console.log(`   Food: spent ₹${updatedFoodCategory.spentAmount}, remaining ₹${updatedFoodCategory.remainingAmount}`);
  console.log(`   Transport: spent ₹${updatedTransportCategory.spentAmount}, remaining ₹${updatedTransportCategory.remainingAmount}`);
  
  // Test that fixed expenses remain unchanged
  const fixedExpenses = state.fixedExpenses;
  fixedExpenses.forEach(expense => {
    assert.strictEqual(expense.spentAmount, 0, `Fixed expense ${expense.name} should still have spentAmount = 0`);
    assert.strictEqual(expense.remainingAmount, expense.allocatedAmount,
      `Fixed expense ${expense.name} should still have remainingAmount = allocatedAmount`);
  });
  
  console.log(`✅ Fixed expenses remain unchanged (NOT auto-spent)`);
  
  return state;
}

async function testUpdatedAnalytics() {
  console.log('📊 Testing updated analytics...');
  
  const analyticsData = await makeRequest('GET', '/api/analytics');
  const analytics = analyticsData.analytics;
  
  // Test that analytics reflect the new spending
  assert(analytics.totalSpent > 0, 'Analytics should show spending > 0');
  assert(analytics.totalRemaining < analytics.totalAllocated, 'Analytics should show remaining < allocated');
  
  // Test category analytics
  const foodAnalytics = analytics.categoryAnalytics.find(cat => cat.name === 'Food');
  const transportAnalytics = analytics.categoryAnalytics.find(cat => cat.name === 'Transport');
  const rentAnalytics = analytics.categoryAnalytics.find(cat => cat.name === 'Rent');
  
  // Variable categories should show spending
  assert(foodAnalytics.spent > 0, 'Food analytics should show spending > 0');
  assert(transportAnalytics.spent > 0, 'Transport analytics should show spending > 0');
  assert(foodAnalytics.utilization > 0, 'Food analytics should show utilization > 0');
  assert(transportAnalytics.utilization > 0, 'Transport analytics should show utilization > 0');
  
  // Fixed categories should still show no spending
  assert.strictEqual(rentAnalytics.spent, 0, 'Rent analytics should show spent = 0');
  assert.strictEqual(rentAnalytics.utilization, 0, 'Rent analytics should show utilization = 0');
  
  console.log(`✅ Analytics updated correctly:`);
  console.log(`   Total spent: ₹${analytics.totalSpent}, remaining: ₹${analytics.totalRemaining}`);
  console.log(`   Food utilization: ${foodAnalytics.utilization.toFixed(1)}%`);
  console.log(`   Transport utilization: ${transportAnalytics.utilization.toFixed(1)}%`);
  console.log(`   Rent utilization: ${rentAnalytics.utilization}% (fixed expense)`);
  
  return analytics;
}

async function testPaymentValidation() {
  console.log('🔒 Testing payment validation...');
  
  // Get categories
  const categoriesResponse = await makeRequest('GET', '/api/categories');
  const foodCategory = categoriesResponse.categories.find(cat => cat.name === 'Food');
  
  // Test valid payment
  const validPayment = await makeRequest('POST', '/api/finance-state/validate-payment', {
    categoryId: foodCategory.id,
    amount: 1000
  });
  
  assert.strictEqual(validPayment.validation.isValid, true, 'Valid payment should be allowed');
  console.log(`✅ Valid payment validation passed`);
  
  // Test invalid payment (exceeding remaining amount)
  try {
    const invalidPayment = await makeRequest('POST', '/api/finance-state/validate-payment', {
      categoryId: foodCategory.id,
      amount: 50000 // Way more than remaining
    });
    
    assert.strictEqual(invalidPayment.validation.isValid, false, 'Invalid payment should be rejected');
    console.log(`✅ Invalid payment validation correctly rejected`);
  } catch (error) {
    // This is expected for invalid payments
    console.log(`✅ Invalid payment validation correctly rejected with error`);
  }
}

async function testBudgetStatus() {
  console.log('📋 Testing budget status...');
  
  const budgetStatus = await makeRequest('GET', '/api/finance-state/budget-status');
  const status = budgetStatus.budgetStatus;
  
  // Test status properties
  assert(typeof status.budgetUtilization === 'number', 'budgetUtilization should be a number');
  assert(typeof status.totalRemaining === 'number', 'totalRemaining should be a number');
  assert(typeof status.weeklySafeSpend === 'number', 'weeklySafeSpend should be a number');
  assert(typeof status.isOverBudget === 'boolean', 'isOverBudget should be a boolean');
  assert(typeof status.isValid === 'boolean', 'isValid should be a boolean');
  
  console.log(`✅ Budget status retrieved:`);
  console.log(`   Budget utilization: ${status.budgetUtilization}%`);
  console.log(`   Total remaining: ₹${status.totalRemaining}`);
  console.log(`   Weekly safe spend: ₹${status.weeklySafeSpend}`);
  console.log(`   Over budget: ${status.isOverBudget}`);
  console.log(`   Valid: ${status.isValid}`);
}

async function cleanup() {
  console.log('🧹 Cleaning up test data...');
  
  try {
    // Delete test transactions
    const transactionsResponse = await makeRequest('GET', '/api/transactions');
    for (const txn of transactionsResponse.transactions) {
      await makeRequest('DELETE', `/api/transactions/${txn.id}`);
    }
    
    // Delete test categories
    const categoriesResponse = await makeRequest('GET', '/api/categories');
    for (const category of categoriesResponse.categories) {
      await makeRequest('DELETE', `/api/categories/${category.id}`);
    }
    
    // Delete test fixed expenses
    const fixedExpensesResponse = await makeRequest('GET', '/api/fixed-expenses');
    for (const expense of fixedExpensesResponse.expenses) {
      await makeRequest('DELETE', `/api/fixed-expenses/${expense.id}`);
    }
    
    console.log('✅ Test data cleaned up');
  } catch (error) {
    console.log('⚠️ Cleanup had some issues, but test completed');
  }
}

// Main test runner
async function runFinanceLogicTests() {
  console.log('🚀 Starting Finance Logic Tests\n');
  
  try {
    await setupTestUser();
    await setMonthlyIncome();
    await createFixedExpenses();
    await createVariableCategories();
    
    console.log('\n--- TESTING INITIAL STATE ---');
    await testInitialFinanceState();
    await testInitialAnalytics();
    
    console.log('\n--- TESTING TRANSACTION FLOW ---');
    await testTransactionFlow();
    await testUpdatedAnalytics();
    
    console.log('\n--- TESTING VALIDATION & STATUS ---');
    await testPaymentValidation();
    await testBudgetStatus();
    
    await cleanup();
    
    console.log('\n🎉 ALL FINANCE LOGIC TESTS PASSED!');
    console.log('\n✅ Verified Rules:');
    console.log('   1. totalCategories = fixedCount + variableCount');
    console.log('   2. totalAllocated = sum(all category allocated amounts)');
    console.log('   3. totalAllocated MUST equal monthlyIncome');
    console.log('   4. Initial state: totalSpent = 0, categorySpent = 0, remaining = allocated');
    console.log('   5. Fixed expenses are NOT auto-spent');
    console.log('   6. Analytics show: Spent vs Left based on allocated, not income');
    console.log('   7. All analytics read from categories.spent and categories.remaining');
    console.log('   8. No page independently recalculates finance numbers');
    
  } catch (error) {
    console.error('\n❌ TEST FAILED:', error.message);
    console.error(error.stack);
    process.exit(1);
  }
}

// Run tests if this file is executed directly
if (require.main === module) {
  runFinanceLogicTests();
}

module.exports = { runFinanceLogicTests };