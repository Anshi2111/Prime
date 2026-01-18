# FINANCE UPDATE FLOW

## DATA FLOW ARCHITECTURE

```
Monthly Income + Categories Setup
           ↓
    FinanceStateService
    (Single Source of Truth)
           ↓
    Normalized Finance State
           ↓
    All Components Read From Context
    (No Independent Calculations)
```

## UPDATE FLOW SEQUENCE

### 1. INITIAL SETUP FLOW
```
User Sets Monthly Income (₹50,000)
    ↓
User Adds Fixed Categories:
  - Rent: ₹20,000
  - Insurance: ₹3,000
    ↓
User Adds Variable Categories:
  - Food: ₹10,000 (or 20%)
  - Transport: ₹7,000 (or 14%)
  - Entertainment: ₹10,000 (or 20%)
    ↓
FinanceStateService.calculateFinanceState()
    ↓
VALIDATION: totalAllocated (50,000) === monthlyIncome (50,000) ✓
    ↓
Initial State Created:
  - totalSpent: 0
  - categorySpent: 0 for all
  - remaining: allocated for all
    ↓
Frontend Context Updated
    ↓
All Components Re-render with New Data
```

### 2. TRANSACTION FLOW
```
User Makes Payment (Food: ₹2,500)
    ↓
Transaction Created in Database
    ↓
FinanceStateService.invalidateCache(userId)
    ↓
Frontend Context Refetches Data
    ↓
FinanceStateService.calculateFinanceState()
    ↓
Updated State:
  - Food: spentAmount = 2,500, remainingAmount = 7,500
  - totalSpent = 2,500
  - totalRemaining = 47,500
    ↓
All Components Auto-Update
  - Dashboard shows new balances
  - Analytics shows new spending
  - Charts update automatically
```

### 3. BUDGET MODIFICATION FLOW
```
User Changes Category Allocation
    ↓
Validation: New totalAllocated === monthlyIncome
    ↓
If Valid:
  - Update Database
  - Invalidate Cache
  - Recalculate Finance State
  - Update Frontend Context
    ↓
If Invalid:
  - Show Validation Error
  - Prevent Save
  - Suggest Corrections
```

## COMPONENT INTEGRATION

### Dashboard Component:
```javascript
const Dashboard = () => {
  const { 
    categories, 
    fixedExpenses, 
    totalSpent, 
    totalRemaining,
    monthlyIncome 
  } = useFinance();
  
  // NO independent calculations
  // All data comes from context
  
  return (
    <div>
      <h2>Total Remaining: ₹{totalRemaining}</h2>
      {categories.map(cat => (
        <CategoryCard 
          key={cat.id}
          name={cat.name}
          allocated={cat.allocatedAmount}
          spent={cat.spentAmount}
          remaining={cat.remainingAmount}
        />
      ))}
    </div>
  );
};
```

### Analytics Component:
```javascript
const Analytics = () => {
  const { getAnalyticsData } = useFinance();
  const [period, setPeriod] = useState('monthly');
  
  const analyticsData = getAnalyticsData(period);
  
  // Charts use analyticsData.categoryAnalytics
  // NO independent API calls
  // NO recalculation of totals
  
  return (
    <div>
      <PieChart data={analyticsData.categoryAnalytics} />
      <BarChart data={analyticsData.categoryAnalytics} />
    </div>
  );
};
```

### Payment Validation:
```javascript
const QuickPayment = () => {
  const { canMakePayment, addTransaction } = useFinance();
  
  const handlePayment = async (categoryId, amount) => {
    // Validate against remaining amount
    const validation = canMakePayment(categoryId, amount);
    
    if (!validation.canPay) {
      toast.error(validation.reason);
      return;
    }
    
    // Process payment
    await addTransaction({
      category_id: categoryId,
      amount,
      status: 'user-confirmed'
    });
    
    // Context automatically updates
    // All components re-render with new data
  };
};
```

## CACHE INVALIDATION STRATEGY

### When to Invalidate Cache:
1. **Transaction Created/Updated/Deleted**
2. **Category Budget Modified**
3. **Monthly Income Changed**
4. **Fixed Expense Added/Modified/Deleted**

### Invalidation Flow:
```javascript
// After any financial data change
FinanceStateService.invalidateCache(userId);

// Frontend context automatically refetches
useEffect(() => {
  if (user?.id) {
    fetchAllFinanceData(); // Triggers recalculation
  }
}, [user?.id, fetchAllFinanceData]);
```

## ERROR HANDLING

### Validation Errors:
```javascript
{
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

### Frontend Error Display:
```javascript
const BudgetSetup = () => {
  const { validationErrors, isValid } = useFinance();
  
  if (!isValid) {
    return (
      <div className="validation-errors">
        {validationErrors.map(error => (
          <div key={error.type} className={`error ${error.severity}`}>
            {error.message}
          </div>
        ))}
      </div>
    );
  }
  
  // Normal component render
};
```

## PERFORMANCE OPTIMIZATION

### Caching Strategy:
- **Server-side**: 5-minute cache per user
- **Client-side**: Context state with automatic invalidation
- **Database**: Optimized queries with proper indexing

### Update Batching:
- Multiple transactions in same request batch
- Single cache invalidation per batch
- Debounced frontend updates

This architecture ensures that all financial data flows through a single source of truth, preventing inconsistencies and ensuring that the rules are always enforced correctly.