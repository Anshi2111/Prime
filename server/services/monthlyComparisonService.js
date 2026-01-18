const { getDatabase } = require('../database/init');
const { startOfMonth, endOfMonth, format, getDaysInMonth, parseISO, isValid } = require('date-fns');

/**
 * Month-over-Month Comparison Service
 * STRICT ROLE: JavaScript computes ALL numeric values, aggregations, and chart data
 * AI ONLY interprets pre-computed summaries
 */

class MonthlyComparisonService {
  /**
   * Get month-over-month spending comparison data
   * @param {number} userId - User ID
   * @param {Date} currentMonth - Current month date (defaults to now)
   * @returns {Object} Complete comparison data ready for charts and AI analysis
   */
  static async getMonthlyComparison(userId, currentMonth = new Date()) {
    const db = getDatabase();
    
    try {
      // Calculate date ranges
      const currentMonthStart = startOfMonth(currentMonth);
      const currentMonthEnd = endOfMonth(currentMonth);
      
      const previousMonth = new Date(currentMonth);
      previousMonth.setMonth(previousMonth.getMonth() - 1);
      const previousMonthStart = startOfMonth(previousMonth);
      const previousMonthEnd = endOfMonth(previousMonth);
      
      console.log(`Monthly comparison date ranges:
        Current: ${currentMonthStart.toISOString().split('T')[0]} to ${currentMonthEnd.toISOString().split('T')[0]}
        Previous: ${previousMonthStart.toISOString().split('T')[0]} to ${previousMonthEnd.toISOString().split('T')[0]}`);
      
      // Get transactions for both months
      const [currentTransactions, previousTransactions] = await Promise.all([
        this.getTransactionsForPeriod(db, userId, currentMonthStart, currentMonthEnd),
        this.getTransactionsForPeriod(db, userId, previousMonthStart, previousMonthEnd)
      ]);
      
      console.log(`Found ${currentTransactions.length} current month transactions, ${previousTransactions.length} previous month transactions`);
      
      // If no previous month data exists, generate sample data for comparison
      let finalPreviousTransactions = previousTransactions;
      let isDefaultData = false;
      
      if (previousTransactions.length === 0) {
        console.log('No previous month data found, generating default comparison data...');
        finalPreviousTransactions = await this.generateDefaultPreviousData(db, userId, previousMonthStart);
        isDefaultData = true;
      }
      
      // Process data for charts and analysis
      const currentMonthData = this.processMonthlyData(currentTransactions, currentMonthStart);
      const previousMonthData = this.processMonthlyData(finalPreviousTransactions, previousMonthStart);
      
      // Generate chart datasets
      const chartData = this.generateChartData(currentMonthData, previousMonthData, currentMonth, previousMonth);
      
      // Calculate summary statistics
      const summary = this.calculateSummaryStats(currentMonthData, previousMonthData);
      
      // Prepare AI-ready summary (NO calculations by AI)
      const aiSummary = this.prepareAISummary(summary, currentMonth, previousMonth, isDefaultData);
      
      return {
        chartData,
        summary: {
          ...summary,
          isDefaultData
        },
        aiSummary,
        metadata: {
          currentMonth: format(currentMonth, 'MMMM yyyy'),
          previousMonth: format(previousMonth, 'MMMM yyyy'),
          currentMonthStart: currentMonthStart.toISOString(),
          currentMonthEnd: currentMonthEnd.toISOString(),
          previousMonthStart: previousMonthStart.toISOString(),
          previousMonthEnd: previousMonthEnd.toISOString(),
          isDefaultData
        }
      };
    } catch (error) {
      console.error('Error in getMonthlyComparison:', error);
      throw error;
    }
  }

  /**
   * Generate default previous month data for comparison when no actual data exists
   * @param {Object} db - Database connection
   * @param {number} userId - User ID
   * @param {Date} previousMonthStart - Start of previous month
   * @returns {Array} Array of sample transactions
   */
  static async generateDefaultPreviousData(db, userId, previousMonthStart) {
    try {
      // Get user's categories to generate realistic sample data
      const categories = await new Promise((resolve, reject) => {
        db.all('SELECT id, name, color FROM categories WHERE user_id = ?', [userId], (err, rows) => {
          if (err) reject(err);
          else resolve(rows || []);
        });
      });

      if (categories.length === 0) {
        console.log('No categories found for user, using generic sample data');
        return this.getGenericSampleData(previousMonthStart);
      }

      // Generate sample transactions based on user's actual categories
      const sampleTransactions = [];
      const daysInMonth = getDaysInMonth(previousMonthStart);

      // Define sample spending patterns for different category types
      const categoryPatterns = {
        'Food': [
          { amount: 450, description: 'Grocery shopping' },
          { amount: 280, description: 'Restaurant dinner' },
          { amount: 150, description: 'Coffee and snacks' },
          { amount: 320, description: 'Weekly groceries' },
          { amount: 180, description: 'Lunch expenses' }
        ],
        'Travel': [
          { amount: 850, description: 'Monthly transport pass' },
          { amount: 120, description: 'Taxi fare' },
          { amount: 200, description: 'Fuel expenses' },
          { amount: 300, description: 'Weekend trip' }
        ],
        'Entertainment': [
          { amount: 300, description: 'Movie tickets' },
          { amount: 150, description: 'Streaming subscription' },
          { amount: 200, description: 'Concert tickets' },
          { amount: 100, description: 'Gaming expenses' }
        ],
        'Health': [
          { amount: 450, description: 'Doctor consultation' },
          { amount: 280, description: 'Pharmacy medicines' },
          { amount: 120, description: 'Health supplements' }
        ],
        'Shopping': [
          { amount: 650, description: 'Clothing purchase' },
          { amount: 320, description: 'Home supplies' },
          { amount: 180, description: 'Personal care items' }
        ],
        'Others': [
          { amount: 500, description: 'Utility bills' },
          { amount: 350, description: 'Internet subscription' },
          { amount: 250, description: 'Miscellaneous expenses' }
        ]
      };

      // Generate transactions for each category
      categories.forEach(category => {
        const categoryName = category.name;
        let patterns = categoryPatterns[categoryName];
        
        // If no specific pattern, use generic pattern
        if (!patterns) {
          patterns = [
            { amount: 200, description: `${categoryName} expense` },
            { amount: 150, description: `${categoryName} purchase` },
            { amount: 300, description: `${categoryName} payment` }
          ];
        }

        // Add 2-4 transactions per category
        const transactionCount = Math.floor(Math.random() * 3) + 2;
        for (let i = 0; i < transactionCount && i < patterns.length; i++) {
          const pattern = patterns[i];
          const randomDay = Math.floor(Math.random() * daysInMonth) + 1;
          const transactionDate = new Date(previousMonthStart);
          transactionDate.setDate(randomDay);

          sampleTransactions.push({
            id: `sample_${category.id}_${i}`,
            amount: pattern.amount,
            description: `[Sample] ${pattern.description}`,
            transaction_date: transactionDate.toISOString().split('T')[0],
            created_at: transactionDate.toISOString(),
            category_name: categoryName,
            category_color: category.color || '#6B7280'
          });
        }
      });

      console.log(`Generated ${sampleTransactions.length} sample transactions for previous month comparison`);
      return sampleTransactions;

    } catch (error) {
      console.error('Error generating default previous data:', error);
      return this.getGenericSampleData(previousMonthStart);
    }
  }

  /**
   * Get generic sample data when no categories are available
   * @param {Date} previousMonthStart - Start of previous month
   * @returns {Array} Array of generic sample transactions
   */
  static getGenericSampleData(previousMonthStart) {
    const daysInMonth = getDaysInMonth(previousMonthStart);
    const genericTransactions = [
      { amount: 500, description: '[Sample] Food expenses', category_name: 'Food' },
      { amount: 300, description: '[Sample] Transportation', category_name: 'Travel' },
      { amount: 200, description: '[Sample] Entertainment', category_name: 'Entertainment' },
      { amount: 400, description: '[Sample] Utilities', category_name: 'Others' },
      { amount: 250, description: '[Sample] Shopping', category_name: 'Shopping' },
      { amount: 150, description: '[Sample] Health expenses', category_name: 'Health' }
    ];

    return genericTransactions.map((transaction, index) => {
      const randomDay = Math.floor(Math.random() * daysInMonth) + 1;
      const transactionDate = new Date(previousMonthStart);
      transactionDate.setDate(randomDay);

      return {
        id: `generic_sample_${index}`,
        amount: transaction.amount,
        description: transaction.description,
        transaction_date: transactionDate.toISOString().split('T')[0],
        created_at: transactionDate.toISOString(),
        category_name: transaction.category_name,
        category_color: '#6B7280'
      };
    });
  }
  
  static getTransactionsForPeriod(db, userId, startDate, endDate) {
    return new Promise((resolve, reject) => {
      const query = `
        SELECT 
          t.id,
          t.amount,
          t.description,
          COALESCE(t.transaction_date, DATE(t.created_at)) as transaction_date,
          t.created_at,
          c.name as category_name,
          c.color as category_color
        FROM transactions t
        LEFT JOIN categories c ON t.category_id = c.id
        WHERE t.user_id = ? 
          AND DATE(COALESCE(t.transaction_date, DATE(t.created_at))) >= DATE(?) 
          AND DATE(COALESCE(t.transaction_date, DATE(t.created_at))) <= DATE(?)
          AND t.status IN ('success', 'user-confirmed')
        ORDER BY COALESCE(t.transaction_date, DATE(t.created_at)) ASC
      `;
      
      const startDateStr = startDate.toISOString().split('T')[0];
      const endDateStr = endDate.toISOString().split('T')[0];
      
      db.all(query, [userId, startDateStr, endDateStr], (err, rows) => {
        if (err) {
          console.error('Database error in getTransactionsForPeriod:', err);
          reject(err);
        } else {
          console.log(`Found ${rows?.length || 0} transactions for user ${userId} between ${startDateStr} and ${endDateStr}`);
          resolve(rows || []);
        }
      });
    });
  }
  
  /**
   * Process monthly transaction data into daily and category aggregations
   */
  static processMonthlyData(transactions, monthStart) {
    const daysInMonth = getDaysInMonth(monthStart);
    const dailySpending = new Array(daysInMonth).fill(0);
    const categorySpending = {};
    let totalSpending = 0;
    
    transactions.forEach(transaction => {
      const amount = parseFloat(transaction.amount) || 0;
      let transactionDate;
      
      // Use transaction_date if available, otherwise use created_at
      if (transaction.transaction_date) {
        transactionDate = parseISO(transaction.transaction_date);
      } else {
        transactionDate = parseISO(transaction.created_at);
      }
      
      if (isValid(transactionDate)) {
        const dayOfMonth = transactionDate.getDate();
        
        // Daily aggregation (1-indexed to 0-indexed)
        if (dayOfMonth >= 1 && dayOfMonth <= daysInMonth) {
          dailySpending[dayOfMonth - 1] += amount;
        }
        
        // Category aggregation
        const categoryName = transaction.category_name || 'Uncategorized';
        if (!categorySpending[categoryName]) {
          categorySpending[categoryName] = {
            total: 0,
            count: 0,
            color: transaction.category_color || '#6B7280'
          };
        }
        categorySpending[categoryName].total += amount;
        categorySpending[categoryName].count += 1;
        
        totalSpending += amount;
      }
    });
    
    return {
      dailySpending,
      categorySpending,
      totalSpending,
      transactionCount: transactions.length,
      daysInMonth
    };
  }
  
  /**
   * Generate chart-ready datasets
   */
  static generateChartData(currentData, previousData, currentMonth, previousMonth) {
    const maxDays = Math.max(currentData.daysInMonth, previousData.daysInMonth);
    const labels = Array.from({ length: maxDays }, (_, i) => `Day ${i + 1}`);
    
    // Pad shorter month with zeros
    const currentMonthData = [...currentData.dailySpending];
    const previousMonthData = [...previousData.dailySpending];
    
    while (currentMonthData.length < maxDays) currentMonthData.push(0);
    while (previousMonthData.length < maxDays) previousMonthData.push(0);
    
    return {
      labels,
      datasets: [
        {
          label: format(currentMonth, 'MMMM yyyy'),
          data: currentMonthData,
          borderColor: '#10B981',
          backgroundColor: 'rgba(16, 185, 129, 0.1)',
          tension: 0.4
        },
        {
          label: format(previousMonth, 'MMMM yyyy'),
          data: previousMonthData,
          borderColor: '#6B7280',
          backgroundColor: 'rgba(107, 114, 128, 0.1)',
          tension: 0.4
        }
      ]
    };
  }
  
  /**
   * Calculate summary statistics for comparison
   */
  static calculateSummaryStats(currentData, previousData) {
    const currentTotal = currentData.totalSpending;
    const previousTotal = previousData.totalSpending;
    
    // Calculate percentage change
    let percentageChange = 0;
    if (previousTotal > 0) {
      percentageChange = ((currentTotal - previousTotal) / previousTotal) * 100;
    } else if (currentTotal > 0) {
      percentageChange = 100; // First month with spending
    }
    
    // Find highest spending days
    const currentHighestDay = this.findHighestSpendingDay(currentData.dailySpending);
    const previousHighestDay = this.findHighestSpendingDay(previousData.dailySpending);
    
    // Compare categories
    const categoryComparison = this.compareCategorySpending(
      currentData.categorySpending, 
      previousData.categorySpending
    );
    
    // Determine trend
    const trend = this.determineTrend(percentageChange, currentData, previousData);
    
    return {
      currentTotal,
      previousTotal,
      percentageChange,
      absoluteChange: currentTotal - previousTotal,
      currentHighestDay,
      previousHighestDay,
      categoryComparison,
      trend,
      currentTransactionCount: currentData.transactionCount,
      previousTransactionCount: previousData.transactionCount
    };
  }
  
  /**
   * Find the day with highest spending
   */
  static findHighestSpendingDay(dailySpending) {
    let maxAmount = 0;
    let maxDay = 1;
    
    dailySpending.forEach((amount, index) => {
      if (amount > maxAmount) {
        maxAmount = amount;
        maxDay = index + 1;
      }
    });
    
    return { day: maxDay, amount: maxAmount };
  }
  
  /**
   * Compare category spending between months
   */
  static compareCategorySpending(currentCategories, previousCategories) {
    const comparison = [];
    const allCategories = new Set([
      ...Object.keys(currentCategories),
      ...Object.keys(previousCategories)
    ]);
    
    allCategories.forEach(category => {
      const currentAmount = currentCategories[category]?.total || 0;
      const previousAmount = previousCategories[category]?.total || 0;
      const change = currentAmount - previousAmount;
      
      let percentageChange = 0;
      if (previousAmount > 0) {
        percentageChange = (change / previousAmount) * 100;
      } else if (currentAmount > 0) {
        percentageChange = 100;
      }
      
      comparison.push({
        category,
        currentAmount,
        previousAmount,
        change,
        percentageChange,
        color: currentCategories[category]?.color || previousCategories[category]?.color || '#6B7280'
      });
    });
    
    // Sort by absolute change (highest impact first)
    return comparison.sort((a, b) => Math.abs(b.change) - Math.abs(a.change));
  }
  
  /**
   * Determine spending trend
   */
  static determineTrend(percentageChange, currentData, previousData) {
    if (Math.abs(percentageChange) < 5) {
      return 'stable';
    } else if (percentageChange > 0) {
      return 'increasing';
    } else {
      return 'decreasing';
    }
  }
  
  /**
   * Prepare AI-ready summary (NO calculations by AI)
   * AI will ONLY interpret this pre-computed data
   */
  static prepareAISummary(summary, currentMonth, previousMonth, isDefaultData = false) {
    const topCategoryChanges = summary.categoryComparison.slice(0, 3);
    
    return {
      monthNames: {
        current: format(currentMonth, 'MMMM yyyy'),
        previous: format(previousMonth, 'MMMM yyyy')
      },
      totals: {
        current: Math.round(summary.currentTotal * 100) / 100,
        previous: Math.round(summary.previousTotal * 100) / 100,
        change: Math.round(summary.absoluteChange * 100) / 100,
        percentageChange: Math.round(summary.percentageChange * 100) / 100
      },
      trend: summary.trend,
      highestSpendingDays: {
        current: summary.currentHighestDay,
        previous: summary.previousHighestDay
      },
      topCategoryChanges: topCategoryChanges.map(cat => ({
        category: cat.category,
        change: Math.round(cat.change * 100) / 100,
        percentageChange: Math.round(cat.percentageChange * 100) / 100,
        direction: cat.change > 0 ? 'increased' : cat.change < 0 ? 'decreased' : 'unchanged'
      })),
      transactionCounts: {
        current: summary.currentTransactionCount,
        previous: summary.previousTransactionCount
      },
      isDefaultData,
      dataNote: isDefaultData ? 
        'Previous month data is simulated for comparison purposes. Actual spending patterns may vary.' :
        'Data represents actual spending from both months.'
    };
  }
}

module.exports = MonthlyComparisonService;