/**
 * Client-side Budget Calculation Service
 * 
 * Provides a clean interface to interact with the deterministic budget calculation engine.
 * All calculations are performed on the server to ensure consistency and accuracy.
 */

import axios from 'axios';

class BudgetCalculationService {
  /**
   * Get complete budget calculation for a specific month
   * @param {string} month - Format: YYYY-MM
   * @returns {Promise<Object>}
   */
  async getCompleteBudget(month = null) {
    try {
      const params = month ? { month } : {};
      const response = await axios.get('/api/budget-engine/calculate', { params });
      return response.data;
    } catch (error) {
      throw new Error(error.response?.data?.error || 'Failed to calculate budget');
    }
  }

  /**
   * Get month-to-month comparison
   * @param {string} currentMonth - Format: YYYY-MM
   * @param {string} previousMonth - Format: YYYY-MM
   * @returns {Promise<Object>}
   */
  async getMonthComparison(currentMonth = null, previousMonth = null) {
    try {
      const params = {};
      if (currentMonth) params.current = currentMonth;
      if (previousMonth) params.previous = previousMonth;
      
      const response = await axios.get('/api/budget-engine/compare', { params });
      return response.data;
    } catch (error) {
      throw new Error(error.response?.data?.error || 'Failed to calculate comparison');
    }
  }

  /**
   * Validate a transaction before processing
   * @param {number} categoryId 
   * @param {number} amount 
   * @param {string} month - Format: YYYY-MM
   * @returns {Promise<Object>}
   */
  async validateTransaction(categoryId, amount, month = null) {
    try {
      const response = await axios.post('/api/budget-engine/validate-transaction', {
        categoryId,
        amount,
        month
      });
      return response.data;
    } catch (error) {
      throw new Error(error.response?.data?.error || 'Failed to validate transaction');
    }
  }

  /**
   * Get category spending for a specific month
   * @param {number} categoryId 
   * @param {string} month - Format: YYYY-MM
   * @returns {Promise<Object>}
   */
  async getCategorySpending(categoryId, month = null) {
    try {
      const params = month ? { month } : {};
      const response = await axios.get(`/api/budget-engine/category-spending/${categoryId}`, { params });
      return response.data;
    } catch (error) {
      throw new Error(error.response?.data?.error || 'Failed to get category spending');
    }
  }

  /**
   * Recalculate and update all budget data
   * @param {string} month - Format: YYYY-MM
   * @returns {Promise<Object>}
   */
  async recalculateBudget(month = null) {
    try {
      const response = await axios.post('/api/budget-engine/recalculate', { month });
      return response.data;
    } catch (error) {
      throw new Error(error.response?.data?.error || 'Failed to recalculate budget');
    }
  }

  /**
   * Get analytics data with strict mathematical accuracy
   * @param {string} month - Format: YYYY-MM
   * @param {boolean} includeFixed - Include fixed expenses in charts
   * @returns {Promise<Object>}
   */
  async getAnalytics(month = null, includeFixed = true) {
    try {
      const params = { includeFixed: includeFixed.toString() };
      if (month) params.month = month;
      
      const response = await axios.get('/api/budget-engine/analytics', { params });
      return response.data;
    } catch (error) {
      throw new Error(error.response?.data?.error || 'Failed to get analytics');
    }
  }

  /**
   * Get current month in YYYY-MM format
   * @returns {string}
   */
  getCurrentMonth() {
    return new Date().toISOString().slice(0, 7);
  }

  /**
   * Get previous month in YYYY-MM format
   * @returns {string}
   */
  getPreviousMonth() {
    const date = new Date();
    date.setMonth(date.getMonth() - 1);
    return date.toISOString().slice(0, 7);
  }

  /**
   * Format currency for display
   * @param {number} amount 
   * @returns {string}
   */
  formatCurrency(amount) {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(amount);
  }

  /**
   * Calculate percentage with proper rounding
   * @param {number} value 
   * @param {number} total 
   * @returns {number}
   */
  calculatePercentage(value, total) {
    if (total === 0) return 0;
    return Math.round((value / total) * 100 * 100) / 100; // Round to 2 decimal places
  }

  /**
   * Validate that pie chart data sums to 100%
   * @param {Array} chartData 
   * @returns {boolean}
   */
  validatePieChartData(chartData) {
    const totalPercentage = chartData.reduce((sum, item) => sum + (item.percentage || 0), 0);
    return Math.abs(totalPercentage - 100) < 0.01; // Allow for small floating point errors
  }

  /**
   * Get budget status indicators
   * @param {Object} budgetData 
   * @returns {Object}
   */
  getBudgetStatus(budgetData) {
    if (!budgetData || !budgetData.isValid) {
      return {
        status: 'invalid',
        message: budgetData?.error || 'Budget calculation failed',
        color: '#EF4444'
      };
    }

    const { savings, budget } = budgetData;

    if (savings.isNegative) {
      return {
        status: 'over-budget',
        message: `Over budget by ${this.formatCurrency(Math.abs(savings.amount))}`,
        color: '#EF4444'
      };
    }

    if (budget.utilizationPercentage > 90) {
      return {
        status: 'high-utilization',
        message: `${budget.utilizationPercentage.toFixed(1)}% budget utilized`,
        color: '#F59E0B'
      };
    }

    if (budget.utilizationPercentage > 70) {
      return {
        status: 'moderate-utilization',
        message: `${budget.utilizationPercentage.toFixed(1)}% budget utilized`,
        color: '#3B82F6'
      };
    }

    return {
      status: 'healthy',
      message: `${budget.utilizationPercentage.toFixed(1)}% budget utilized`,
      color: '#22C55E'
    };
  }

  /**
   * Get spending trend analysis
   * @param {Array} comparisonData 
   * @returns {Object}
   */
  getSpendingTrends(comparisonData) {
    if (!comparisonData || comparisonData.length === 0) {
      return {
        totalCategories: 0,
        trends: {
          increased: 0,
          decreased: 0,
          unchanged: 0,
          new: 0
        },
        topIncreases: [],
        topDecreases: []
      };
    }

    const trends = {
      increased: comparisonData.filter(c => c.trend === 'increased').length,
      decreased: comparisonData.filter(c => c.trend === 'decreased').length,
      unchanged: comparisonData.filter(c => c.trend === 'unchanged').length,
      new: comparisonData.filter(c => c.isNewSpending).length
    };

    const topIncreases = comparisonData
      .filter(c => c.delta > 0)
      .sort((a, b) => b.delta - a.delta)
      .slice(0, 3);

    const topDecreases = comparisonData
      .filter(c => c.delta < 0)
      .sort((a, b) => a.delta - b.delta)
      .slice(0, 3);

    return {
      totalCategories: comparisonData.length,
      trends,
      topIncreases,
      topDecreases
    };
  }
}

// Export singleton instance
export default new BudgetCalculationService();