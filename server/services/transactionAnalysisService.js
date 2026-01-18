const { getDatabase } = require('../database/init');
const { startOfMonth, endOfMonth, subMonths, format, parseISO } = require('date-fns');

class TransactionAnalysisService {
  async prepareTransactionDataForAI(userId) {
    const db = getDatabase();
    
    try {
      const currentDate = new Date();
      const currentMonthStart = startOfMonth(currentDate);
      const currentMonthEnd = endOfMonth(currentDate);
      const previousMonthStart = startOfMonth(subMonths(currentDate, 1));
      const previousMonthEnd = endOfMonth(subMonths(currentDate, 1));

      // Get current month transactions
      const currentMonthTransactions = await this.getTransactionsForPeriod(
        db, userId, currentMonthStart, currentMonthEnd
      );

      // Get previous month transactions
      const previousMonthTransactions = await this.getTransactionsForPeriod(
        db, userId, previousMonthStart, previousMonthEnd
      );

      // Get user's current savings (total balance across categories)
      const savingsData = await this.getUserSavings(db, userId);

      // Prepare data in the format expected by AI
      const transactionData = {
        current_month: {
          period: `${format(currentMonthStart, 'yyyy-MM-dd')} to ${format(currentMonthEnd, 'yyyy-MM-dd')}`,
          transactions: this.formatTransactionsForAI(currentMonthTransactions)
        },
        previous_month: {
          period: `${format(previousMonthStart, 'yyyy-MM-dd')} to ${format(previousMonthEnd, 'yyyy-MM-dd')}`,
          transactions: this.formatTransactionsForAI(previousMonthTransactions)
        },
        total_savings: savingsData.totalSavings,
        available_balance: savingsData.availableBalance,
        data_sufficiency: {
          current_month_transactions: currentMonthTransactions.length,
          previous_month_transactions: previousMonthTransactions.length,
          total_transactions: currentMonthTransactions.length + previousMonthTransactions.length
        }
      };

      return transactionData;
    } catch (error) {
      console.error('Error preparing transaction data for AI:', error);
      throw new Error('Failed to prepare transaction data for analysis');
    }
  }

  async getTransactionsForPeriod(db, userId, startDate, endDate) {
    return new Promise((resolve, reject) => {
      const query = `
        SELECT 
          t.id,
          t.amount,
          t.description,
          t.transaction_date,
          t.created_at,
          t.status,
          c.name as category_name,
          CASE 
            WHEN c.name IN ('Salary', 'Bonus', 'Investment Returns', 'Other Income') THEN 'income'
            ELSE 'expense'
          END as type
        FROM transactions t
        JOIN categories c ON t.category_id = c.id
        WHERE t.user_id = ? 
          AND t.status = 'user-confirmed'
          AND (
            (t.transaction_date >= ? AND t.transaction_date <= ?) OR
            (t.transaction_date IS NULL AND t.created_at >= ? AND t.created_at <= ?)
          )
        ORDER BY COALESCE(t.transaction_date, t.created_at) DESC
      `;
      
      const startDateStr = format(startDate, 'yyyy-MM-dd');
      const endDateStr = format(endDate, 'yyyy-MM-dd');
      
      db.all(query, [userId, startDateStr, endDateStr, startDateStr, endDateStr], (err, rows) => {
        if (err) {
          console.error('Database error fetching transactions:', err);
          reject(err);
        } else {
          resolve(rows || []);
        }
      });
    });
  }

  async getUserSavings(db, userId) {
    return new Promise((resolve, reject) => {
      const query = `
        SELECT 
          SUM(current_balance) as total_savings,
          COUNT(*) as total_categories
        FROM categories 
        WHERE user_id = ?
      `;
      
      db.get(query, [userId], (err, result) => {
        if (err) {
          console.error('Database error fetching savings:', err);
          reject(err);
        } else {
          resolve({
            totalSavings: result?.total_savings || 0,
            availableBalance: result?.total_savings || 0,
            totalCategories: result?.total_categories || 0
          });
        }
      });
    });
  }

  formatTransactionsForAI(transactions) {
    return transactions.map(transaction => ({
      date: transaction.transaction_date || transaction.created_at,
      amount: parseFloat(transaction.amount),
      category: transaction.category_name,
      type: transaction.type,
      description: transaction.description || ''
    }));
  }

  // Helper method to get transaction summary statistics
  getTransactionSummary(transactions) {
    const summary = {
      total_transactions: transactions.length,
      total_amount: 0,
      categories: {},
      expense_total: 0,
      income_total: 0
    };

    transactions.forEach(transaction => {
      const amount = parseFloat(transaction.amount);
      summary.total_amount += amount;

      if (transaction.type === 'expense') {
        summary.expense_total += amount;
      } else if (transaction.type === 'income') {
        summary.income_total += amount;
      }

      if (!summary.categories[transaction.category]) {
        summary.categories[transaction.category] = {
          count: 0,
          total: 0,
          type: transaction.type
        };
      }

      summary.categories[transaction.category].count++;
      summary.categories[transaction.category].total += amount;
    });

    return summary;
  }
}

module.exports = new TransactionAnalysisService();