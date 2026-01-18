import { createContext, useContext, useReducer, useEffect, useCallback } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import { useAuth } from './AuthContext';

// ──────────────────────── FINANCE STATE STRUCTURE ────────────────────────
const initialState = {
  // Core financial data
  monthlyIncome: 0,
  categories: [], // Variable categories: { id, name, allocatedAmount, spentAmount, remainingAmount, type: 'variable' }
  fixedExpenses: [], // Fixed categories: { id, name, allocatedAmount, spentAmount: 0, remainingAmount, type: 'fixed' }
  allCategories: [], // Combined categories for unified access
  transactions: [],
  
  // Core totals (following the rules)
  totalCategories: 0, // fixedCount + variableCount
  totalAllocated: 0, // sum(all category allocated amounts) - MUST equal monthlyIncome
  totalSpent: 0, // sum of actual spending (only variable categories)
  remainingBalance: 0, // monthlyIncome - totalSpent
  budgetRemaining: 0, // (fixed + variable budgets) - totalSpent
  unallocatedBalance: 0, // monthlyIncome - totalAllocated (should be 0)
  
  // Analytics aggregates (based on categories.spent and categories.remaining)
  weeklySpent: 0,
  monthlySpent: 0,
  yearlySpent: 0,
  weeklySafeSpend: 0,
  
  // Status flags
  isOverBudget: false,
  hasNegativeBalances: false,
  budgetUtilization: 0, // percentage based on allocated amounts
  
  // Loading states
  loading: false,
  error: null,
  lastUpdated: null,
  
  // Validation
  validationErrors: [],
  isValid: true
};

// ──────────────────────── FINANCE ACTIONS ────────────────────────
const FINANCE_ACTIONS = {
  SET_LOADING: 'SET_LOADING',
  SET_ERROR: 'SET_ERROR',
  SET_MONTHLY_INCOME: 'SET_MONTHLY_INCOME',
  SET_CATEGORIES: 'SET_CATEGORIES',
  SET_FIXED_EXPENSES: 'SET_FIXED_EXPENSES',
  SET_TRANSACTIONS: 'SET_TRANSACTIONS',
  UPDATE_CATEGORY_BUDGET: 'UPDATE_CATEGORY_BUDGET',
  ADD_TRANSACTION: 'ADD_TRANSACTION',
  UPDATE_TRANSACTION: 'UPDATE_TRANSACTION',
  DELETE_TRANSACTION: 'DELETE_TRANSACTION',
  RECALCULATE_ALL: 'RECALCULATE_ALL'
};

// ──────────────────────── FINANCIAL CALCULATIONS ENGINE ────────────────────────
const calculateDerivedValues = (state) => {
  const { monthlyIncome, categories, fixedExpenses, transactions } = state;
  
  // STEP 1: Normalize variable categories with absolute amounts
  const normalizedCategories = categories.map(category => {
    let allocatedAmount;
    
    if (category.allocation_type === 'percentage') {
      // Convert percentage to absolute amount
      allocatedAmount = Math.round((monthlyIncome * category.allocation_percentage) / 100);
    } else {
      // Keep fixed amount as is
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
  
  // STEP 2: Normalize fixed expenses (these are categories too, but type='fixed')
  const normalizedFixedExpenses = fixedExpenses.map(expense => ({
    ...expense,
    name: expense.category_name || expense.name,
    allocatedAmount: Math.round(expense.amount || 0),
    spentAmount: 0, // Fixed expenses are NOT auto-spent
    remainingAmount: Math.round(expense.amount || 0), // remaining = allocated initially
    type: 'fixed'
  }));
  
  // STEP 3: Calculate totals according to rules
  const totalFixedAllocated = normalizedFixedExpenses.reduce((sum, exp) => sum + exp.allocatedAmount, 0);
  const totalVariableAllocated = normalizedCategories.reduce((sum, cat) => sum + cat.allocatedAmount, 0);
  
  // RULE: totalAllocated = sum(all category allocated amounts)
  const totalAllocated = totalFixedAllocated + totalVariableAllocated;
  
  // RULE: totalSpent = sum of actual spending (only variable categories can be spent)
  const totalSpent = normalizedCategories.reduce((sum, cat) => sum + cat.spentAmount, 0);
  
  // RULE: remainingBalance = monthlyIncome - totalSpent (NOT totalAllocated - totalSpent)
  const remainingBalance = monthlyIncome - totalSpent;
  
  // RULE: budgetRemaining = (fixed + variable budgets) - totalSpent
  const budgetRemaining = totalAllocated - totalSpent;
  
  // RULE: unallocatedBalance = monthlyIncome - totalAllocated (should be 0 if properly allocated)
  const unallocatedBalance = monthlyIncome - totalAllocated;
  
  // STEP 4: Combine all categories for unified access
  const allCategories = [
    ...normalizedFixedExpenses,
    ...normalizedCategories
  ];
  
  // STEP 5: Time-based calculations (for analytics)
  const now = new Date();
  const startOfWeek = new Date(now.setDate(now.getDate() - now.getDay()));
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const startOfYear = new Date(now.getFullYear(), 0, 1);
  
  const weeklySpent = transactions
    .filter(txn => new Date(txn.created_at) >= startOfWeek && txn.status === 'user-confirmed')
    .reduce((sum, txn) => sum + txn.amount, 0);
  
  const monthlySpent = transactions
    .filter(txn => new Date(txn.created_at) >= startOfMonth && txn.status === 'user-confirmed')
    .reduce((sum, txn) => sum + txn.amount, 0);
  
  const yearlySpent = transactions
    .filter(txn => new Date(txn.created_at) >= startOfYear && txn.status === 'user-confirmed')
    .reduce((sum, txn) => sum + txn.amount, 0);
  
  // Weekly safe spend calculation based on variable allocation
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const weeksInMonth = Math.ceil(daysInMonth / 7);
  const weeklySafeSpend = totalVariableAllocated > 0 ? Math.round(totalVariableAllocated / weeksInMonth) : 0;
  
  // STEP 6: Status calculations
  const isOverBudget = totalSpent > totalVariableAllocated;
  const hasNegativeBalances = normalizedCategories.some(cat => cat.remainingAmount < 0);
  const budgetUtilization = totalVariableAllocated > 0 ? Math.round((totalSpent / totalVariableAllocated) * 100) : 0;
  
  // STEP 7: Validation rules
  const validationErrors = [];
  
  // RULE 1: totalAllocated MUST equal monthlyIncome
  if (Math.abs(totalAllocated - monthlyIncome) > 0.01) { // Allow 1 cent tolerance for rounding
    validationErrors.push({
      type: 'ALLOCATION_MISMATCH',
      message: `Total allocated (₹${totalAllocated}) must equal monthly income (₹${monthlyIncome})`,
      severity: 'error',
      expected: monthlyIncome,
      actual: totalAllocated,
      difference: totalAllocated - monthlyIncome
    });
  }

  // RULE 2: No category should have negative allocated amount
  allCategories.forEach(category => {
    if (category.allocatedAmount < 0) {
      validationErrors.push({
        type: 'NEGATIVE_ALLOCATION',
        message: `Category "${category.name}" has negative allocation: ₹${category.allocatedAmount}`,
        severity: 'error',
        categoryId: category.id,
        categoryName: category.name
      });
    }
  });

  // RULE 3: Monthly income should be positive
  if (monthlyIncome <= 0) {
    validationErrors.push({
      type: 'INVALID_INCOME',
      message: `Monthly income must be positive: ₹${monthlyIncome}`,
      severity: 'error'
    });
  }
  
  const isValid = validationErrors.filter(err => err.severity === 'error').length === 0;
  
  return {
    ...state,
    categories: normalizedCategories,
    fixedExpenses: normalizedFixedExpenses,
    allCategories,
    totalCategories: normalizedFixedExpenses.length + normalizedCategories.length,
    totalAllocated,
    totalSpent,
    remainingBalance, // monthlyIncome - totalSpent
    budgetRemaining, // totalAllocated - totalSpent
    unallocatedBalance,
    weeklySpent,
    monthlySpent,
    yearlySpent,
    weeklySafeSpend,
    isOverBudget,
    hasNegativeBalances,
    budgetUtilization,
    validationErrors,
    isValid,
    lastUpdated: new Date().toISOString()
  };
};

// ──────────────────────── FINANCE REDUCER ────────────────────────
const financeReducer = (state, action) => {
  switch (action.type) {
    case FINANCE_ACTIONS.SET_LOADING:
      return { ...state, loading: action.payload, error: null };
    
    case FINANCE_ACTIONS.SET_ERROR:
      return { ...state, error: action.payload, loading: false };
    
    case FINANCE_ACTIONS.SET_MONTHLY_INCOME:
      return calculateDerivedValues({
        ...state,
        monthlyIncome: action.payload,
        loading: false
      });
    
    case FINANCE_ACTIONS.SET_CATEGORIES:
      return calculateDerivedValues({
        ...state,
        categories: action.payload,
        loading: false
      });
    
    case FINANCE_ACTIONS.SET_FIXED_EXPENSES:
      return calculateDerivedValues({
        ...state,
        fixedExpenses: action.payload,
        loading: false
      });
    
    case FINANCE_ACTIONS.SET_TRANSACTIONS:
      return calculateDerivedValues({
        ...state,
        transactions: action.payload,
        loading: false
      });
    
    case FINANCE_ACTIONS.UPDATE_CATEGORY_BUDGET:
      const updatedCategories = state.categories.map(cat =>
        cat.id === action.payload.id ? { ...cat, ...action.payload.updates } : cat
      );
      return calculateDerivedValues({
        ...state,
        categories: updatedCategories
      });
    
    case FINANCE_ACTIONS.ADD_TRANSACTION:
      return calculateDerivedValues({
        ...state,
        transactions: [...state.transactions, action.payload]
      });
    
    case FINANCE_ACTIONS.UPDATE_TRANSACTION:
      const updatedTransactions = state.transactions.map(txn =>
        txn.id === action.payload.id ? { ...txn, ...action.payload.updates } : txn
      );
      return calculateDerivedValues({
        ...state,
        transactions: updatedTransactions
      });
    
    case FINANCE_ACTIONS.DELETE_TRANSACTION:
      const filteredTransactions = state.transactions.filter(txn => txn.id !== action.payload);
      return calculateDerivedValues({
        ...state,
        transactions: filteredTransactions
      });
    
    case FINANCE_ACTIONS.RECALCULATE_ALL:
      return calculateDerivedValues(state);
    
    default:
      return state;
  }
};

// ──────────────────────── FINANCE CONTEXT ────────────────────────
const FinanceContext = createContext();

export const useFinance = () => {
  const context = useContext(FinanceContext);
  if (!context) {
    throw new Error('useFinance must be used within a FinanceProvider');
  }
  return context;
};

// ──────────────────────── FINANCE PROVIDER ────────────────────────
export const FinanceProvider = ({ children }) => {
  const [state, dispatch] = useReducer(financeReducer, initialState);
  const { user } = useAuth();

  // ──────────────────────── DATA FETCHING ────────────────────────
  const fetchAllFinanceData = useCallback(async () => {
    if (!user?.id) return;
    
    dispatch({ type: FINANCE_ACTIONS.SET_LOADING, payload: true });
    
    try {
      // Fetch all financial data in parallel
      const [userRes, categoriesRes, fixedExpensesRes, transactionsRes] = await Promise.all([
        axios.get('/api/auth/profile'),
        axios.get('/api/categories'),
        axios.get('/api/fixed-expenses'),
        axios.get('/api/transactions?limit=1000') // Get all transactions for accurate calculations
      ]);
      
      // Set monthly income
      const monthlyIncome = userRes.data.user?.monthlySalary || 0;
      dispatch({ type: FINANCE_ACTIONS.SET_MONTHLY_INCOME, payload: monthlyIncome });
      
      // Set categories
      const categories = categoriesRes.data.categories || [];
      dispatch({ type: FINANCE_ACTIONS.SET_CATEGORIES, payload: categories });
      
      // Set fixed expenses
      const fixedExpenses = fixedExpensesRes.data.expenses || [];
      dispatch({ type: FINANCE_ACTIONS.SET_FIXED_EXPENSES, payload: fixedExpenses });
      
      // Set transactions
      const transactions = transactionsRes.data.transactions || [];
      dispatch({ type: FINANCE_ACTIONS.SET_TRANSACTIONS, payload: transactions });
      
    } catch (error) {
      console.error('Failed to fetch finance data:', error);
      dispatch({ type: FINANCE_ACTIONS.SET_ERROR, payload: error.message });
      toast.error('Failed to load financial data');
    }
  }, [user?.id]);

  // ──────────────────────── API ACTIONS ────────────────────────
  const updateMonthlyIncome = useCallback(async (newIncome) => {
    try {
      await axios.put('/api/auth/profile', { monthlySalary: newIncome });
      dispatch({ type: FINANCE_ACTIONS.SET_MONTHLY_INCOME, payload: newIncome });
      toast.success('Monthly income updated successfully');
    } catch (error) {
      console.error('Failed to update monthly income:', error);
      toast.error('Failed to update monthly income');
      throw error;
    }
  }, []);

  const updateCategoryBudget = useCallback(async (categoryId, updates) => {
    try {
      await axios.put(`/api/categories/${categoryId}`, updates);
      dispatch({ 
        type: FINANCE_ACTIONS.UPDATE_CATEGORY_BUDGET, 
        payload: { id: categoryId, updates } 
      });
      toast.success('Budget updated successfully');
    } catch (error) {
      console.error('Failed to update category budget:', error);
      toast.error('Failed to update budget');
      throw error;
    }
  }, []);

  const addTransaction = useCallback(async (transactionData) => {
    try {
      const response = await axios.post('/api/transactions', transactionData);
      dispatch({ 
        type: FINANCE_ACTIONS.ADD_TRANSACTION, 
        payload: response.data.transaction 
      });
      toast.success('Transaction added successfully');
      return response.data.transaction;
    } catch (error) {
      console.error('Failed to add transaction:', error);
      toast.error('Failed to add transaction');
      throw error;
    }
  }, []);

  const updateTransaction = useCallback(async (transactionId, updates) => {
    try {
      await axios.put(`/api/transactions/${transactionId}`, updates);
      dispatch({ 
        type: FINANCE_ACTIONS.UPDATE_TRANSACTION, 
        payload: { id: transactionId, updates } 
      });
      toast.success('Transaction updated successfully');
    } catch (error) {
      console.error('Failed to update transaction:', error);
      toast.error('Failed to update transaction');
      throw error;
    }
  }, []);

  const deleteTransaction = useCallback(async (transactionId) => {
    try {
      await axios.delete(`/api/transactions/${transactionId}`);
      dispatch({ 
        type: FINANCE_ACTIONS.DELETE_TRANSACTION, 
        payload: transactionId 
      });
      toast.success('Transaction deleted successfully');
    } catch (error) {
      console.error('Failed to delete transaction:', error);
      toast.error('Failed to delete transaction');
      throw error;
    }
  }, []);

  // ──────────────────────── VALIDATION HELPERS ────────────────────────
  const canMakePayment = useCallback((categoryId, amount) => {
    const category = state.categories.find(cat => cat.id === categoryId);
    if (!category) return { canPay: false, reason: 'Category not found' };
    
    if (category.remainingAmount < amount) {
      return { 
        canPay: false, 
        reason: `Insufficient budget. Available: ₹${category.remainingAmount}, Required: ₹${amount}` 
      };
    }
    
    return { canPay: true, reason: null };
  }, [state.categories]);

  const getBudgetStatus = useCallback(() => {
    return {
      isOverBudget: state.isOverBudget,
      hasNegativeBalances: state.hasNegativeBalances,
      budgetUtilization: state.budgetUtilization,
      totalRemaining: state.totalRemaining,
      unallocatedBalance: state.unallocatedBalance,
      weeklySafeSpend: state.weeklySafeSpend
    };
  }, [state]);

  const getAnalyticsData = useCallback((period = 'monthly') => {
    const { transactions, allCategories } = state;
    
    // Filter transactions by period
    const now = new Date();
    let startDate;
    
    switch (period) {
      case 'weekly':
        startDate = new Date(now.setDate(now.getDate() - now.getDay()));
        break;
      case 'yearly':
        startDate = new Date(now.getFullYear(), 0, 1);
        break;
      default: // monthly
        startDate = new Date(now.getFullYear(), now.getMonth(), 1);
    }
    
    const periodTransactions = transactions.filter(txn => 
      new Date(txn.created_at) >= startDate && txn.status === 'user-confirmed'
    );
    
    // ANALYTICS RULE: Show Spent vs Left based on allocated, not income
    const categoryAnalytics = allCategories.map(category => {
      const categoryTransactions = periodTransactions.filter(txn => txn.category_id === category.id);
      const periodSpent = categoryTransactions.reduce((sum, txn) => sum + txn.amount, 0);
      
      return {
        id: category.id,
        name: category.name,
        type: category.type,
        allocated: category.allocatedAmount, // Show allocated amount
        spent: category.type === 'fixed' ? 0 : category.spentAmount, // Fixed expenses are not spent
        remaining: category.remainingAmount, // Show remaining from allocated
        periodSpent, // Spending in this specific period
        utilization: category.allocatedAmount > 0 ? (category.spentAmount / category.allocatedAmount) * 100 : 0,
        transactionCount: categoryTransactions.length,
        color: category.color || '#354A21',
        isOverspent: category.spentAmount > category.allocatedAmount
      };
    });

    // Separate fixed and variable for different analytics views
    const fixedAnalytics = categoryAnalytics.filter(cat => cat.type === 'fixed');
    const variableAnalytics = categoryAnalytics.filter(cat => cat.type === 'variable');

    return {
      period,
      startDate: startDate.toISOString(),
      endDate: now.toISOString(),
      
      // Core metrics based on allocated amounts, not income
      totalAllocated: state.totalAllocated,
      totalSpent: state.totalSpent,
      totalRemaining: state.totalRemaining,
      totalTransactions: periodTransactions.length,
      
      // Category breakdown (spent vs left from allocated)
      categoryAnalytics,
      fixedAnalytics,
      variableAnalytics,
      
      // Overall metrics
      budgetUtilization: state.budgetUtilization,
      isOverBudget: state.isOverBudget,
      unallocatedBalance: state.unallocatedBalance,
      
      // Time-based metrics
      weeklySafeSpend: state.weeklySafeSpend,
      
      // Raw data for charts (filtered by period)
      transactions: periodTransactions,
      monthlyIncome: state.monthlyIncome,
      
      // Validation status
      isValid: state.isValid,
      validationErrors: state.validationErrors
    };
  }, [state]);

  // ──────────────────────── EFFECTS ────────────────────────
  useEffect(() => {
    if (user?.id) {
      fetchAllFinanceData();
    }
  }, [user?.id, fetchAllFinanceData]);

  // ──────────────────────── CONTEXT VALUE ────────────────────────
  const contextValue = {
    // State
    ...state,
    
    // Actions
    updateMonthlyIncome,
    updateCategoryBudget,
    addTransaction,
    updateTransaction,
    deleteTransaction,
    fetchAllFinanceData,
    
    // Helpers
    canMakePayment,
    getBudgetStatus,
    getAnalyticsData,
    
    // Utilities
    recalculate: () => dispatch({ type: FINANCE_ACTIONS.RECALCULATE_ALL })
  };

  return (
    <FinanceContext.Provider value={contextValue}>
      {children}
    </FinanceContext.Provider>
  );
};

export default FinanceContext;