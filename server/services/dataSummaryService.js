const { getDatabase } = require('../database/init');

class DataSummaryService {
  async generateFinancialSummary(userId) {
    const db = getDatabase();
    
    try {
      // Get all required data in parallel
      const [
        categoryData,
        transactionData,
        spendingPatterns,
        merchantData
      ] = await Promise.all([
        this.getCategoryData(db, userId),
        this.getTransactionData(db, userId),
        this.getSpendingPatterns(db, userId),
        this.getMerchantData(db, userId)
      ]);

      // Compute all flags and summaries deterministically
      const summary = {
        totalCategories: categoryData.length,
        overspendingCategories: this.computeOverspendingCategories(categoryData),
        savingsTier: this.computeSavingsTier(categoryData, transactionData),
        topSpendingCategory: this.computeTopSpendingCategory(categoryData),
        spendingFrequency: this.computeSpendingFrequency(transactionData),
        timePattern: this.computeTimePattern(transactionData),
        recurringMerchants: this.computeRecurringMerchants(merchantData),
        flags: {
          earlyOverspending: this.computeEarlyOverspendingFlag(transactionData),
          highVolatility: this.computeVolatilityFlag(spendingPatterns),
          wantsImbalance: this.computeWantsImbalanceFlag(categoryData),
          lowEmergencyBuffer: this.computeEmergencyBufferFlag(categoryData)
        }
      };

      return summary;
    } catch (error) {
      console.error('Error generating financial summary:', error);
      throw new Error('Failed to generate financial summary');
    }
  }

  async getCategoryData(db, userId) {
    return new Promise((resolve, reject) => {
      const query = `
        SELECT 
          c.id,
          c.name,
          c.allocation_type,
          c.allocation_percentage,
          c.fixed_amount,
          c.current_balance,
          COALESCE(SUM(CASE WHEN t.status = 'user-confirmed' AND strftime('%Y-%m', t.created_at) = strftime('%Y-%m', 'now') THEN t.amount ELSE 0 END), 0) as spent_this_month,
          COUNT(CASE WHEN t.status = 'user-confirmed' AND strftime('%Y-%m', t.created_at) = strftime('%Y-%m', 'now') THEN 1 END) as transactions_this_month
        FROM categories c
        LEFT JOIN transactions t ON c.id = t.category_id
        WHERE c.user_id = ?
        GROUP BY c.id
        ORDER BY spent_this_month DESC
      `;
      
      db.all(query, [userId], (err, rows) => {
        if (err) reject(err);
        else resolve(rows || []);
      });
    });
  }

  async getTransactionData(db, userId) {
    return new Promise((resolve, reject) => {
      const query = `
        SELECT 
          t.amount,
          t.created_at,
          t.status,
          c.name as category_name,
          CASE 
            WHEN c.name IN ('Food', 'Health', 'Transport', 'Bills', 'Rent') THEN 'needs'
            WHEN c.name IN ('Shopping', 'Entertainment', 'Dining', 'Travel') THEN 'wants'
            ELSE 'other'
          END as spending_type
        FROM transactions t
        JOIN categories c ON t.category_id = c.id
        WHERE t.user_id = ? 
          AND t.status = 'user-confirmed'
          AND t.created_at >= date('now', '-3 months')
        ORDER BY t.created_at DESC
      `;
      
      db.all(query, [userId], (err, rows) => {
        if (err) reject(err);
        else resolve(rows || []);
      });
    });
  }

  async getSpendingPatterns(db, userId) {
    return new Promise((resolve, reject) => {
      const query = `
        SELECT 
          strftime('%Y-%W', t.created_at) as week,
          SUM(t.amount) as weekly_spending,
          COUNT(t.id) as transaction_count
        FROM transactions t
        WHERE t.user_id = ? 
          AND t.status = 'user-confirmed'
          AND t.created_at >= date('now', '-8 weeks')
        GROUP BY strftime('%Y-%W', t.created_at)
        ORDER BY week DESC
      `;
      
      db.all(query, [userId], (err, rows) => {
        if (err) reject(err);
        else resolve(rows || []);
      });
    });
  }

  async getMerchantData(db, userId) {
    return new Promise((resolve, reject) => {
      const query = `
        SELECT 
          t.description,
          COUNT(*) as frequency
        FROM transactions t
        WHERE t.user_id = ? 
          AND t.status = 'user-confirmed'
          AND t.created_at >= date('now', '-2 months')
          AND t.description IS NOT NULL
          AND t.description != ''
        GROUP BY t.description
        HAVING COUNT(*) >= 3
        ORDER BY frequency DESC
        LIMIT 5
      `;
      
      db.all(query, [userId], (err, rows) => {
        if (err) reject(err);
        else resolve(rows || []);
      });
    });
  }

  computeOverspendingCategories(categoryData) {
    return categoryData
      .filter(cat => {
        const budget = cat.allocation_type === 'percentage' 
          ? cat.current_balance // Simplified - in real app would calculate from salary
          : cat.fixed_amount;
        return budget > 0 && cat.spent_this_month > budget;
      })
      .map(cat => cat.name);
  }

  computeSavingsTier(categoryData, transactionData) {
    const totalSpent = transactionData.reduce((sum, t) => sum + t.amount, 0);
    const monthlyAverage = totalSpent / 3; // 3 months of data
    
    // Simplified savings calculation - in real app would use actual salary
    const estimatedSalary = monthlyAverage * 1.5; // Rough estimate
    const savingsRate = Math.max(0, (estimatedSalary - monthlyAverage) / estimatedSalary);
    
    if (savingsRate >= 0.2) return 'high';
    if (savingsRate >= 0.1) return 'medium';
    return 'low';
  }

  computeTopSpendingCategory(categoryData) {
    if (categoryData.length === 0) return 'No data';
    
    const topCategory = categoryData.reduce((max, cat) => 
      cat.spent_this_month > max.spent_this_month ? cat : max
    );
    
    return topCategory.name;
  }

  computeSpendingFrequency(transactionData) {
    if (transactionData.length === 0) return 0;
    
    const weeks = 12; // 3 months = ~12 weeks
    return Math.round(transactionData.length / weeks * 10) / 10;
  }

  computeTimePattern(transactionData) {
    if (transactionData.length === 0) return 'No pattern detected';
    
    const hourCounts = {};
    transactionData.forEach(t => {
      const hour = new Date(t.created_at).getHours();
      hourCounts[hour] = (hourCounts[hour] || 0) + 1;
    });
    
    const maxHour = Object.keys(hourCounts).reduce((a, b) => 
      hourCounts[a] > hourCounts[b] ? a : b
    );
    
    if (maxHour >= 9 && maxHour <= 17) return 'Primarily daytime spending';
    if (maxHour >= 18 && maxHour <= 22) return 'Primarily evening spending';
    return 'Mixed timing pattern';
  }

  computeRecurringMerchants(merchantData) {
    return merchantData.map(m => m.description);
  }

  computeEarlyOverspendingFlag(transactionData) {
    const currentMonth = new Date().toISOString().slice(0, 7);
    const thisMonthTransactions = transactionData.filter(t => 
      t.created_at.startsWith(currentMonth)
    );
    
    if (thisMonthTransactions.length === 0) return false;
    
    const currentDay = new Date().getDate();
    const daysInMonth = new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).getDate();
    const expectedProgress = currentDay / daysInMonth;
    
    const totalSpent = thisMonthTransactions.reduce((sum, t) => sum + t.amount, 0);
    const avgMonthlySpending = transactionData.reduce((sum, t) => sum + t.amount, 0) / 3;
    const actualProgress = totalSpent / avgMonthlySpending;
    
    return actualProgress > expectedProgress + 0.2; // 20% ahead of schedule
  }

  computeVolatilityFlag(spendingPatterns) {
    if (spendingPatterns.length < 3) return false;
    
    const amounts = spendingPatterns.map(p => p.weekly_spending);
    const avg = amounts.reduce((sum, amt) => sum + amt, 0) / amounts.length;
    const variance = amounts.reduce((sum, amt) => sum + Math.pow(amt - avg, 2), 0) / amounts.length;
    const stdDev = Math.sqrt(variance);
    
    return stdDev > avg * 0.5; // High volatility if std dev > 50% of average
  }

  computeWantsImbalanceFlag(categoryData) {
    const wantsCategories = ['Shopping', 'Entertainment', 'Dining', 'Travel'];
    const needsCategories = ['Food', 'Health', 'Transport', 'Bills', 'Rent'];
    
    const wantsSpending = categoryData
      .filter(cat => wantsCategories.includes(cat.name))
      .reduce((sum, cat) => sum + cat.spent_this_month, 0);
    
    const needsSpending = categoryData
      .filter(cat => needsCategories.includes(cat.name))
      .reduce((sum, cat) => sum + cat.spent_this_month, 0);
    
    const totalSpending = wantsSpending + needsSpending;
    if (totalSpending === 0) return false;
    
    const wantsRatio = wantsSpending / totalSpending;
    return wantsRatio > 0.4; // More than 40% on wants
  }

  computeEmergencyBufferFlag(categoryData) {
    const totalBalance = categoryData.reduce((sum, cat) => sum + cat.current_balance, 0);
    const totalSpent = categoryData.reduce((sum, cat) => sum + cat.spent_this_month, 0);
    
    if (totalSpent === 0) return false;
    
    const bufferRatio = totalBalance / totalSpent;
    return bufferRatio < 0.15; // Less than 15% buffer
  }
}

module.exports = new DataSummaryService();