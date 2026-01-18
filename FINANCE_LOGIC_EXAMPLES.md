# FINANCE LOGIC EXAMPLES

## INITIAL STATE EXAMPLE

### Setup:
- Monthly Income: ₹50,000
- Fixed Categories: 2 (Rent: ₹20,000, Insurance: ₹3,000)
- Variable Categories: 3 (Food: ₹10,000, Transport: ₹7,000, Entertainment: ₹10,000)

### Initial State (After Setup):
```javascript
{
  monthlyIncome: 50000,
  
  // Categories
  fixedExpenses: [
    { id: 1, name: "Rent", allocatedAmount: 20000, spentAmount: 0, remainingAmount: 20000, type: "fixed" },
    { id: 2, name: "Insurance", allocatedAmount: 3000, spentAmount: 0, remainingAmount: 3000, type: "fixed" }
  ],
  
  categories: [
    { id: 3, name: "Food", allocatedAmount: 10000, spentAmount: 0, remainingAmount: 10000, type: "variable" },
    { id: 4, name: "Transport", allocatedAmount: 7000, spentAmount: 0, remainingAmount: 7000, type: "variable" },
    { id: 5, name: "Entertainment", allocatedAmount: 10000, spentAmount: 0, remainingAmount: 10000, type: "variable" }
  ],
  
  // Totals (following the rules)
  totalCategories: 5, // 2 fixed + 3 variable
  totalAllocated: 50000, // 20000 + 3000 + 10000 + 7000 + 10000 = 50000 (EQUALS monthlyIncome)
  totalSpent: 0, // No transactions yet
  totalRemaining: 50000, // totalAllocated - totalSpent = 50000 - 0
  unallocatedBalance: 0, // monthlyIncome - totalAllocated = 50000 - 50000 = 0
  
  // Status
  isOverBudget: false,
  budgetUtilization: 0, // 0% spent
  validationErrors: []
}
```

## ANALYTICS INITIAL STATE

### Analytics Data (Monthly):
```javascript
{
  period: "monthly",
  totalAllocated: 50000, // Based on allocated amounts, not income
  totalSpent: 0,
  totalRemaining: 50000,
  
  categoryAnalytics: [
    // Fixed categories (NOT auto-spent)
    { id: 1, name: "Rent", type: "fixed", allocated: 20000, spent: 0, remaining: 20000, utilization: 0 },
    { id: 2, name: "Insurance", type: "fixed", allocated: 3000, spent: 0, remaining: 3000, utilization: 0 },
    
    // Variable categories
    { id: 3, name: "Food", type: "variable", allocated: 10000, spent: 0, remaining: 10000, utilization: 0 },
    { id: 4, name: "Transport", type: "variable", allocated: 7000, spent: 0, remaining: 7000, utilization: 0 },
    { id: 5, name: "Entertainment", type: "variable", allocated: 10000, spent: 0, remaining: 10000, utilization: 0 }
  ],
  
  // Charts show: Spent vs Left based on allocated amounts
  chartData: {
    totalSpent: 0,
    totalLeft: 50000, // From allocated, not income
    spentPercentage: 0,
    leftPercentage: 100
  }
}
```

## TRANSACTION UPDATE EXAMPLE

### After Making Transactions:
- Food expense: ₹2,500
- Transport expense: ₹1,200
- Entertainment expense: ₹800

### Updated State:
```javascript
{
  monthlyIncome: 50000, // Unchanged
  
  // Fixed expenses remain unchanged (NOT auto-spent)
  fixedExpenses: [
    { id: 1, name: "Rent", allocatedAmount: 20000, spentAmount: 0, remainingAmount: 20000, type: "fixed" },
    { id: 2, name: "Insurance", allocatedAmount: 3000, spentAmount: 0, remainingAmount: 3000, type: "fixed" }
  ],
  
  // Variable categories updated with spending
  categories: [
    { id: 3, name: "Food", allocatedAmount: 10000, spentAmount: 2500, remainingAmount: 7500, type: "variable" },
    { id: 4, name: "Transport", allocatedAmount: 7000, spentAmount: 1200, remainingAmount: 5800, type: "variable" },
    { id: 5, name: "Entertainment", allocatedAmount: 10000, spentAmount: 800, remainingAmount: 9200, type: "variable" }
  ],
  
  // Updated totals
  totalCategories: 5, // Unchanged
  totalAllocated: 50000, // Unchanged (allocation doesn't change with spending)
  totalSpent: 4500, // 2500 + 1200 + 800 = 4500 (only variable spending)
  totalRemaining: 45500, // 50000 - 4500
  unallocatedBalance: 0, // Still 0 (allocation unchanged)
  
  // Updated status
  isOverBudget: false, // 4500 < 27000 (total variable allocation)
  budgetUtilization: 16.67, // 4500 / 27000 * 100 = 16.67%
}
```

### Updated Analytics:
```javascript
{
  period: "monthly",
  totalAllocated: 50000, // Still based on allocated amounts
  totalSpent: 4500, // Actual spending
  totalRemaining: 45500, // allocated - spent
  
  categoryAnalytics: [
    // Fixed categories (still NOT spent)
    { id: 1, name: "Rent", type: "fixed", allocated: 20000, spent: 0, remaining: 20000, utilization: 0 },
    { id: 2, name: "Insurance", type: "fixed", allocated: 3000, spent: 0, remaining: 3000, utilization: 0 },
    
    // Variable categories (updated with actual spending)
    { id: 3, name: "Food", type: "variable", allocated: 10000, spent: 2500, remaining: 7500, utilization: 25 },
    { id: 4, name: "Transport", type: "variable", allocated: 7000, spent: 1200, remaining: 5800, utilization: 17.14 },
    { id: 5, name: "Entertainment", type: "variable", allocated: 10000, spent: 800, remaining: 9200, utilization: 8 }
  ],
  
  // Charts show: Spent vs Left from allocated amounts
  chartData: {
    totalSpent: 4500,
    totalLeft: 45500, // From allocated, not income
    spentPercentage: 9, // 4500/50000 * 100
    leftPercentage: 91 // 45500/50000 * 100
  }
}
```

## KEY RULES ENFORCED:

1. **totalCategories = fixedCount + variableCount** ✓
   - 5 = 2 + 3

2. **totalAllocated = sum(all category allocated amounts)** ✓
   - 50000 = 20000 + 3000 + 10000 + 7000 + 10000

3. **totalAllocated MUST equal monthlyIncome** ✓
   - 50000 = 50000

4. **Initial state: totalSpent = 0, categorySpent = 0, remaining = allocated** ✓
   - All categories start with spentAmount = 0
   - remainingAmount = allocatedAmount initially

5. **Fixed expenses are NOT auto-spent** ✓
   - Fixed expenses always have spentAmount = 0
   - remainingAmount = allocatedAmount for fixed expenses

6. **Analytics show: Spent vs Left based on allocated, not income** ✓
   - Charts use totalAllocated (50000) as base, not monthlyIncome
   - Percentages calculated from allocated amounts

7. **All analytics read from categories.spent and categories.remaining** ✓
   - No independent recalculation
   - Single source of truth from finance state

## VALIDATION ERRORS EXAMPLE:

### Invalid Setup (totalAllocated ≠ monthlyIncome):
```javascript
{
  monthlyIncome: 50000,
  totalAllocated: 48000, // Less than income
  
  validationErrors: [
    {
      type: "ALLOCATION_MISMATCH",
      message: "Total allocated (₹48000) must equal monthly income (₹50000)",
      severity: "error",
      expected: 50000,
      actual: 48000,
      difference: -2000
    }
  ],
  isValid: false
}
```

This ensures the system behaves correctly with proper allocation tracking and prevents any page from independently recalculating finance numbers.