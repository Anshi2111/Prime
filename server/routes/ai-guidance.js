const express = require('express');
const { getDatabase } = require('../database/init');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

// Get comprehensive AI guidance for the user
router.get('/weekly-guidance', authenticateToken, async (req, res) => {
  try {
    const db = getDatabase();
    const userId = req.user.userId;

    // Get user's monthly salary and current date info
    const user = await getUserData(db, userId);
    if (!user || !user.monthly_salary) {
      return res.status(400).json({ error: 'Monthly salary not set' });
    }

    // Get current month's financial data
    const monthlyData = await getMonthlyFinancialData(db, userId);
    
    // Get user's spending patterns (last 8 weeks)
    const spendingPatterns = await getSpendingPatterns(db, userId);
    
    // Get upcoming fixed expenses
    const fixedExpenses = await getFixedExpenses(db, userId);
    
    // Calculate AI guidance
    const guidance = calculateWeeklyGuidance(user, monthlyData, spendingPatterns, fixedExpenses);
    
    // Store guidance for tracking
    await storeGuidanceRecord(db, userId, guidance);
    
    res.json({
      success: true,
      guidance,
      calculatedAt: new Date().toISOString(),
      dataSource: {
        monthlySalary: user.monthly_salary,
        daysInMonth: guidance.daysInMonth,
        daysRemaining: guidance.daysRemaining,
        transactionsAnalyzed: spendingPatterns.totalTransactions
      }
    });
  } catch (error) {
    console.error('AI Guidance calculation error:', error);
    res.status(500).json({ error: 'Failed to calculate guidance' });
  }
});

// Get savings trend analysis
router.get('/savings-analysis', authenticateToken, async (req, res) => {
  try {
    const db = getDatabase();
    const userId = req.user.userId;

    const user = await getUserData(db, userId);
    if (!user || !user.monthly_salary) {
      return res.status(400).json({ error: 'Monthly salary not set' });
    }

    const savingsAnalysis = await calculateSavingsAnalysis(db, userId, user.monthly_salary);
    
    res.json({
      success: true,
      analysis: savingsAnalysis,
      calculatedAt: new Date().toISOString()
    });
  } catch (error) {
    console.error('Savings analysis error:', error);
    res.status(500).json({ error: 'Failed to analyze savings' });
  }
});

// Dismiss AI advice
router.post('/dismiss-advice/:adviceId', authenticateToken, async (req, res) => {
  try {
    const db = getDatabase();
    const { adviceId } = req.params;
    
    db.run(
      'UPDATE ai_guidance SET dismissed = 1, dismissed_at = datetime("now") WHERE id = ? AND user_id = ?',
      [adviceId, req.user.userId],
      function(err) {
        if (err) {
          return res.status(500).json({ error: 'Failed to dismiss advice' });
        }
        
        res.json({ success: true, message: 'Advice dismissed' });
      }
    );
  } catch (error) {
    console.error('Dismiss advice error:', error);
    res.status(500).json({ error: 'Failed to dismiss advice' });
  }
});

// Helper functions
async function getUserData(db, userId) {
  return new Promise((resolve, reject) => {
    db.get('SELECT * FROM users WHERE id = ?', [userId], (err, user) => {
      if (err) reject(err);
      else resolve(user);
    });
  });
}

async function getMonthlyFinancialData(db, userId) {
  return new Promise((resolve, reject) => {
    const now = new Date();
    const currentMonth = now.toISOString().slice(0, 7); // YYYY-MM format
    
    const query = `
      SELECT 
        c.id,
        c.name,
        c.allocation_type,
        c.allocation_percentage,
        c.fixed_amount,
        c.current_balance,
        c.color,
        COALESCE(SUM(CASE WHEN t.status = 'user-confirmed' AND strftime('%Y-%m', t.created_at) = ? THEN t.amount ELSE 0 END), 0) as spent_this_month,
        COUNT(CASE WHEN t.status = 'user-confirmed' AND strftime('%Y-%m', t.created_at) = ? THEN 1 END) as transactions_this_month
      FROM categories c
      LEFT JOIN transactions t ON c.id = t.category_id
      WHERE c.user_id = ?
      GROUP BY c.id
      ORDER BY c.name
    `;
    
    db.all(query, [currentMonth, currentMonth, userId], (err, categories) => {
      if (err) {
        reject(err);
      } else {
        const totalSpentThisMonth = categories.reduce((sum, cat) => sum + cat.spent_this_month, 0);
        const totalBudget = categories.reduce((sum, cat) => {
          return sum + (cat.allocation_type === 'percentage' ? 0 : cat.fixed_amount || 0);
        }, 0);
        
        resolve({
          categories,
          totalSpentThisMonth,
          totalBudget,
          daysInMonth: new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate(),
          daysPassed: now.getDate(),
          daysRemaining: new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate() - now.getDate()
        });
      }
    });
  });
}

async function getSpendingPatterns(db, userId) {
  return new Promise((resolve, reject) => {
    // Get last 8 weeks of spending data
    const query = `
      SELECT 
        strftime('%Y-%W', t.created_at) as week,
        SUM(t.amount) as weekly_spending,
        COUNT(t.id) as transaction_count,
        c.name as category_name,
        CASE 
          WHEN c.name IN ('Food', 'Health', 'Transport') THEN 'needs'
          WHEN c.name IN ('Shopping', 'Entertainment', 'Dining') THEN 'wants'
          ELSE 'other'
        END as spending_type
      FROM transactions t
      JOIN categories c ON t.category_id = c.id
      WHERE t.user_id = ? 
        AND t.status = 'user-confirmed'
        AND t.created_at >= date('now', '-8 weeks')
      GROUP BY strftime('%Y-%W', t.created_at), c.id
      ORDER BY t.created_at DESC
    `;
    
    db.all(query, [userId], (err, results) => {
      if (err) {
        reject(err);
      } else {
        // Analyze patterns
        const weeklyTotals = {};
        const categoryPatterns = {};
        let totalTransactions = 0;
        
        results.forEach(row => {
          if (!weeklyTotals[row.week]) {
            weeklyTotals[row.week] = { needs: 0, wants: 0, other: 0, total: 0 };
          }
          
          weeklyTotals[row.week][row.spending_type] += row.weekly_spending;
          weeklyTotals[row.week].total += row.weekly_spending;
          totalTransactions += row.transaction_count;
          
          if (!categoryPatterns[row.category_name]) {
            categoryPatterns[row.category_name] = [];
          }
          categoryPatterns[row.category_name].push(row.weekly_spending);
        });
        
        // Calculate averages and volatility
        const weeks = Object.keys(weeklyTotals);
        const avgWeeklySpending = weeks.length > 0 
          ? weeks.reduce((sum, week) => sum + weeklyTotals[week].total, 0) / weeks.length 
          : 0;
        
        const avgNeedsSpending = weeks.length > 0
          ? weeks.reduce((sum, week) => sum + weeklyTotals[week].needs, 0) / weeks.length
          : 0;
          
        const avgWantsSpending = weeks.length > 0
          ? weeks.reduce((sum, week) => sum + weeklyTotals[week].wants, 0) / weeks.length
          : 0;
        
        // Calculate spending volatility (standard deviation)
        const spendingVariance = weeks.length > 1
          ? weeks.reduce((sum, week) => {
              const diff = weeklyTotals[week].total - avgWeeklySpending;
              return sum + (diff * diff);
            }, 0) / (weeks.length - 1)
          : 0;
        
        const spendingVolatility = Math.sqrt(spendingVariance);
        
        resolve({
          weeklyTotals,
          categoryPatterns,
          avgWeeklySpending,
          avgNeedsSpending,
          avgWantsSpending,
          spendingVolatility,
          totalTransactions,
          weeksAnalyzed: weeks.length
        });
      }
    });
  });
}

async function getFixedExpenses(db, userId) {
  // For now, we'll identify fixed expenses from transaction patterns
  // In a real app, users could mark certain categories as "fixed expenses"
  return new Promise((resolve, reject) => {
    const query = `
      SELECT 
        c.name,
        c.allocation_type,
        c.allocation_percentage,
        c.fixed_amount,
        AVG(t.amount) as avg_transaction,
        COUNT(t.id) as frequency
      FROM categories c
      LEFT JOIN transactions t ON c.id = t.category_id AND t.status = 'user-confirmed'
      WHERE c.user_id = ? 
        AND c.name IN ('Rent', 'EMI', 'Bills', 'Insurance', 'Subscriptions')
      GROUP BY c.id
    `;
    
    db.all(query, [userId], (err, results) => {
      if (err) {
        reject(err);
      } else {
        const fixedExpenses = results.map(expense => ({
          name: expense.name,
          estimatedAmount: expense.allocation_type === 'percentage' 
            ? 0 // Will be calculated based on salary
            : expense.fixed_amount || expense.avg_transaction || 0,
          frequency: expense.frequency || 0
        }));
        
        resolve(fixedExpenses);
      }
    });
  });
}

function calculateWeeklyGuidance(user, monthlyData, spendingPatterns, fixedExpenses) {
  const now = new Date();
  const daysInMonth = monthlyData.daysInMonth;
  const daysRemaining = monthlyData.daysRemaining;
  const daysPassed = monthlyData.daysPassed;
  
  // Calculate remaining budget
  const totalBudget = user.monthly_salary;
  const spentSoFar = monthlyData.totalSpentThisMonth;
  const remainingBudget = totalBudget - spentSoFar;
  
  // Calculate fixed expenses for remaining month
  const estimatedFixedExpenses = fixedExpenses.reduce((sum, expense) => sum + expense.estimatedAmount, 0);
  
  // Calculate safe spending amount (after fixed expenses)
  const safeRemainingBudget = Math.max(0, remainingBudget - estimatedFixedExpenses);
  
  // Calculate weeks remaining (including partial weeks)
  const weeksRemaining = Math.max(1, Math.ceil(daysRemaining / 7));
  
  // Base weekly cap calculation
  let baseWeeklyCap = safeRemainingBudget / weeksRemaining;
  
  // Apply behavioral adjustments
  const behaviorAdjustment = calculateBehaviorAdjustment(spendingPatterns, monthlyData);
  const adjustedWeeklyCap = Math.max(0, baseWeeklyCap * behaviorAdjustment.multiplier);
  
  // Break down into categories
  const categoryBreakdown = calculateCategoryBreakdown(adjustedWeeklyCap, spendingPatterns, monthlyData);
  
  // Generate human-readable advice
  const advice = generateAdvice(user, monthlyData, spendingPatterns, behaviorAdjustment, remainingBudget);
  
  return {
    weeklyCap: Math.round(adjustedWeeklyCap),
    categoryBreakdown,
    behaviorAdjustment,
    advice,
    calculations: {
      totalBudget,
      spentSoFar,
      remainingBudget,
      estimatedFixedExpenses,
      safeRemainingBudget,
      weeksRemaining,
      baseWeeklyCap: Math.round(baseWeeklyCap)
    },
    daysInMonth,
    daysRemaining,
    daysPassed
  };
}

function calculateBehaviorAdjustment(spendingPatterns, monthlyData) {
  let multiplier = 1.0;
  let reasons = [];
  
  // Check if user historically overspends early in the month
  const currentProgress = monthlyData.daysPassed / monthlyData.daysInMonth;
  const spendingProgress = monthlyData.totalSpentThisMonth / (spendingPatterns.avgWeeklySpending * 4.33); // 4.33 weeks per month
  
  if (spendingProgress > currentProgress + 0.2) { // Spending 20% ahead of schedule
    multiplier *= 0.8; // Reduce by 20%
    reasons.push('overspending_early');
  }
  
  // Check spending volatility
  if (spendingPatterns.spendingVolatility > spendingPatterns.avgWeeklySpending * 0.5) {
    multiplier *= 0.9; // Reduce by 10% for high volatility
    reasons.push('high_volatility');
  }
  
  // Check if wants spending is too high
  const wantsRatio = spendingPatterns.avgWantsSpending / spendingPatterns.avgWeeklySpending;
  if (wantsRatio > 0.4) { // More than 40% on wants
    multiplier *= 0.85; // Reduce by 15%
    reasons.push('high_wants_spending');
  }
  
  return {
    multiplier,
    reasons,
    explanation: generateAdjustmentExplanation(reasons, multiplier)
  };
}

function calculateCategoryBreakdown(weeklyCap, spendingPatterns, monthlyData) {
  // Base allocation ratios
  const needsRatio = Math.min(0.7, spendingPatterns.avgNeedsSpending / spendingPatterns.avgWeeklySpending || 0.5);
  const emergencyRatio = 0.15; // Always reserve 15% for emergency
  const wantsRatio = Math.max(0.15, 1 - needsRatio - emergencyRatio);
  
  const needs = Math.round(weeklyCap * needsRatio);
  const emergency = Math.round(weeklyCap * emergencyRatio);
  const wants = Math.round(weeklyCap * wantsRatio);
  
  return {
    needs: {
      amount: needs,
      description: 'Essential expenses (food, transport, bills)',
      protected: true
    },
    wants: {
      amount: wants,
      description: 'Discretionary spending (shopping, entertainment)',
      protected: false
    },
    emergency: {
      amount: emergency,
      description: 'Emergency buffer (unexpected expenses)',
      protected: true
    },
    total: needs + wants + emergency
  };
}

function generateAdvice(user, monthlyData, spendingPatterns, behaviorAdjustment, remainingBudget) {
  const advice = [];
  
  // Primary advice based on remaining budget
  if (remainingBudget < 0) {
    advice.push({
      type: 'critical',
      message: 'You have exceeded your monthly budget. Focus only on essential expenses.',
      action: 'Freeze all discretionary spending until next month.'
    });
  } else if (remainingBudget < user.monthly_salary * 0.1) {
    advice.push({
      type: 'warning',
      message: 'Budget is critically low. Prioritize essential expenses only.',
      action: 'Avoid all non-essential purchases for the rest of the month.'
    });
  }
  
  // Behavioral advice
  if (behaviorAdjustment.reasons.includes('overspending_early')) {
    advice.push({
      type: 'behavioral',
      message: 'You tend to overspend early in the month.',
      action: 'Reduce discretionary spending by 20% to avoid month-end stress.'
    });
  }
  
  if (behaviorAdjustment.reasons.includes('high_wants_spending')) {
    advice.push({
      type: 'behavioral',
      message: 'Your discretionary spending is above recommended levels.',
      action: 'Try the 24-hour rule: wait a day before non-essential purchases.'
    });
  }
  
  if (behaviorAdjustment.reasons.includes('high_volatility')) {
    advice.push({
      type: 'behavioral',
      message: 'Your spending varies significantly week to week.',
      action: 'Set a fixed weekly spending limit to create consistency.'
    });
  }
  
  // Positive reinforcement
  if (remainingBudget > user.monthly_salary * 0.3 && monthlyData.daysPassed > 15) {
    advice.push({
      type: 'positive',
      message: 'Great job managing your budget this month!',
      action: 'Maintain this pace to build healthy financial habits.'
    });
  }
  
  return advice;
}

function generateAdjustmentExplanation(reasons, multiplier) {
  if (reasons.length === 0) {
    return 'No behavioral adjustments needed. Spending pattern is stable.';
  }
  
  const adjustmentPercent = Math.round((1 - multiplier) * 100);
  let explanation = `Weekly cap reduced by ${adjustmentPercent}% because: `;
  
  const reasonTexts = {
    'overspending_early': 'you typically overspend early in the month',
    'high_volatility': 'your spending varies significantly week to week',
    'high_wants_spending': 'discretionary spending is above recommended levels'
  };
  
  const explanations = reasons.map(reason => reasonTexts[reason]).filter(Boolean);
  explanation += explanations.join(', ') + '.';
  
  return explanation;
}

async function calculateSavingsAnalysis(db, userId, monthlySalary) {
  return new Promise((resolve, reject) => {
    const query = `
      SELECT 
        strftime('%Y-%m', t.created_at) as month,
        SUM(t.amount) as monthly_spending
      FROM transactions t
      WHERE t.user_id = ? 
        AND t.status = 'user-confirmed'
        AND t.created_at >= date('now', '-6 months')
      GROUP BY strftime('%Y-%m', t.created_at)
      ORDER BY month DESC
    `;
    
    db.all(query, [userId], (err, results) => {
      if (err) {
        reject(err);
      } else {
        const monthlySavings = results.map(row => ({
          month: row.month,
          spending: row.monthly_spending,
          savings: monthlySalary - row.monthly_spending,
          savingsRate: ((monthlySalary - row.monthly_spending) / monthlySalary) * 100
        }));
        
        const avgSavingsRate = monthlySavings.length > 0
          ? monthlySavings.reduce((sum, month) => sum + month.savingsRate, 0) / monthlySavings.length
          : 0;
        
        const trend = calculateSavingsTrend(monthlySavings);
        const recommendations = generateSavingsRecommendations(avgSavingsRate, trend);
        
        resolve({
          monthlySavings,
          avgSavingsRate: Math.round(avgSavingsRate * 10) / 10,
          trend,
          recommendations
        });
      }
    });
  });
}

function calculateSavingsTrend(monthlySavings) {
  if (monthlySavings.length < 2) return 'insufficient_data';
  
  const recent = monthlySavings.slice(0, 3);
  const older = monthlySavings.slice(3, 6);
  
  const recentAvg = recent.reduce((sum, month) => sum + month.savingsRate, 0) / recent.length;
  const olderAvg = older.length > 0 
    ? older.reduce((sum, month) => sum + month.savingsRate, 0) / older.length 
    : recentAvg;
  
  const difference = recentAvg - olderAvg;
  
  if (difference > 5) return 'improving';
  if (difference < -5) return 'declining';
  return 'stable';
}

function generateSavingsRecommendations(avgSavingsRate, trend) {
  const recommendations = [];
  
  if (avgSavingsRate < 10) {
    recommendations.push({
      type: 'critical',
      message: 'Your savings rate is below 10%. This is concerning for financial health.',
      action: 'Identify and reduce one major expense category by 15%.'
    });
  } else if (avgSavingsRate < 20) {
    recommendations.push({
      type: 'improvement',
      message: 'Your savings rate could be improved. Aim for 20% or higher.',
      action: 'Try the 50/30/20 rule: 50% needs, 30% wants, 20% savings.'
    });
  }
  
  if (trend === 'declining') {
    recommendations.push({
      type: 'warning',
      message: 'Your savings trend is declining over recent months.',
      action: 'Review your spending categories and identify areas to cut back.'
    });
  } else if (trend === 'improving') {
    recommendations.push({
      type: 'positive',
      message: 'Great job! Your savings trend is improving.',
      action: 'Maintain this momentum and consider automating your savings.'
    });
  }
  
  return recommendations;
}

async function storeGuidanceRecord(db, userId, guidance) {
  return new Promise((resolve, reject) => {
    const query = `
      INSERT INTO ai_guidance (
        user_id, weekly_cap, needs_amount, wants_amount, emergency_amount,
        behavior_multiplier, behavior_reasons, advice_json, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
    `;
    
    db.run(query, [
      userId,
      guidance.weeklyCap,
      guidance.categoryBreakdown.needs.amount,
      guidance.categoryBreakdown.wants.amount,
      guidance.categoryBreakdown.emergency.amount,
      guidance.behaviorAdjustment.multiplier,
      JSON.stringify(guidance.behaviorAdjustment.reasons),
      JSON.stringify(guidance.advice)
    ], function(err) {
      if (err) {
        reject(err);
      } else {
        resolve(this.lastID);
      }
    });
  });
}

module.exports = router;