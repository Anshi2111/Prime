/**
 * Budget Integrity Service
 * 
 * Client-side service for validating budget integrity and handling
 * financial calculation errors gracefully.
 */

import axios from 'axios';

class BudgetIntegrityService {
  /**
   * Validate complete budget integrity
   * @returns {Promise<Object>}
   */
  static async validateBudgetIntegrity() {
    try {
      const response = await axios.get('/api/budget-integrity/validate');
      return {
        success: true,
        data: response.data
      };
    } catch (error) {
      console.error('Budget integrity validation failed:', error);
      return {
        success: false,
        error: error.response?.data?.message || error.message
      };
    }
  }

  /**
   * Validate budget integrity for a specific month
   * @param {string} month - Month in YYYY-MM format
   * @returns {Promise<Object>}
   */
  static async validateMonthlyBudget(month) {
    try {
      const response = await axios.get(`/api/budget-integrity/validate/${month}`);
      return {
        success: true,
        data: response.data
      };
    } catch (error) {
      console.error('Monthly budget validation failed:', error);
      return {
        success: false,
        error: error.response?.data?.message || error.message
      };
    }
  }

  /**
   * Attempt to fix budget integrity issues
   * @param {string} month - Month in YYYY-MM format
   * @param {string} fixType - Type of fix to apply
   * @returns {Promise<Object>}
   */
  static async fixBudgetIntegrity(month, fixType = 'auto') {
    try {
      const response = await axios.post('/api/budget-integrity/fix', {
        month,
        fixType
      });
      return {
        success: true,
        data: response.data
      };
    } catch (error) {
      console.error('Budget integrity fix failed:', error);
      return {
        success: false,
        error: error.response?.data?.message || error.message
      };
    }
  }

  /**
   * Get financial health status
   * @returns {Promise<Object>}
   */
  static async getFinancialHealth() {
    try {
      const response = await axios.get('/api/budget-integrity/health');
      return {
        success: true,
        data: response.data
      };
    } catch (error) {
      console.error('Financial health check failed:', error);
      return {
        success: false,
        error: error.response?.data?.message || error.message
      };
    }
  }

  /**
   * Validate pie chart data sums to 100%
   * @param {Array} chartData - Array of chart data objects with percentage property
   * @returns {Object}
   */
  static validateChartData(chartData) {
    if (!Array.isArray(chartData) || chartData.length === 0) {
      return {
        isValid: true,
        totalPercentage: 0,
        message: 'No chart data to validate'
      };
    }

    const totalPercentage = chartData.reduce((sum, item) => {
      return sum + (parseFloat(item.percentage) || 0);
    }, 0);

    const isValid = Math.abs(totalPercentage - 100) < 0.01;

    return {
      isValid,
      totalPercentage: Math.round(totalPercentage * 100) / 100,
      difference: Math.round((totalPercentage - 100) * 100) / 100,
      message: isValid 
        ? 'Chart data is valid' 
        : `Chart data sums to ${totalPercentage}% instead of 100%`
    };
  }

  /**
   * Validate budget totals match income
   * @param {number} monthlyIncome 
   * @param {number} totalExpenses 
   * @param {number} savings 
   * @returns {Object}
   */
  static validateBudgetTotals(monthlyIncome, totalExpenses, savings) {
    const calculatedTotal = totalExpenses + savings;
    const difference = Math.abs(calculatedTotal - monthlyIncome);
    const isValid = difference < 0.01; // Allow 1 cent tolerance

    return {
      isValid,
      monthlyIncome: Math.round(monthlyIncome * 100) / 100,
      totalExpenses: Math.round(totalExpenses * 100) / 100,
      savings: Math.round(savings * 100) / 100,
      calculatedTotal: Math.round(calculatedTotal * 100) / 100,
      difference: Math.round(difference * 100) / 100,
      message: isValid 
        ? 'Budget totals are mathematically correct' 
        : `Budget totals don't match income by ₹${difference.toFixed(2)}`
    };
  }

  /**
   * Format currency with proper precision
   * @param {number} amount 
   * @returns {string}
   */
  static formatCurrency(amount) {
    if (typeof amount !== 'number' || isNaN(amount)) {
      return '₹0';
    }

    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 0,
      maximumFractionDigits: 2
    }).format(Math.round(amount * 100) / 100);
  }

  /**
   * Round currency to prevent floating-point issues
   * @param {number} amount 
   * @returns {number}
   */
  static roundCurrency(amount) {
    if (typeof amount !== 'number' || isNaN(amount)) {
      return 0;
    }
    return Math.round((amount + Number.EPSILON) * 100) / 100;
  }

  /**
   * Add two monetary amounts with proper precision
   * @param {number} a 
   * @param {number} b 
   * @returns {number}
   */
  static addMoney(a, b) {
    return this.roundCurrency((a || 0) + (b || 0));
  }

  /**
   * Subtract two monetary amounts with proper precision
   * @param {number} a 
   * @param {number} b 
   * @returns {number}
   */
  static subtractMoney(a, b) {
    return this.roundCurrency((a || 0) - (b || 0));
  }

  /**
   * Calculate percentage with safe division
   * @param {number} value 
   * @param {number} total 
   * @returns {number}
   */
  static calculatePercentage(value, total) {
    if (!total || total === 0) return 0;
    return this.roundCurrency((value / total) * 100);
  }

  /**
   * Normalize pie chart data to sum to exactly 100%
   * @param {Array} chartData 
   * @returns {Array}
   */
  static normalizePieChartData(chartData) {
    if (!Array.isArray(chartData) || chartData.length === 0) {
      return [];
    }

    // Calculate current total
    const currentTotal = chartData.reduce((sum, item) => sum + (item.percentage || 0), 0);
    
    if (Math.abs(currentTotal - 100) < 0.01) {
      return chartData; // Already normalized
    }

    // Find the largest slice to adjust
    let largestIndex = 0;
    let largestValue = 0;
    
    chartData.forEach((item, index) => {
      if (item.percentage > largestValue) {
        largestValue = item.percentage;
        largestIndex = index;
      }
    });

    // Adjust the largest slice
    const adjustment = 100 - currentTotal;
    const newPercentage = Math.max(0, chartData[largestIndex].percentage + adjustment);
    
    return chartData.map((item, index) => ({
      ...item,
      percentage: index === largestIndex 
        ? this.roundCurrency(newPercentage) 
        : this.roundCurrency(item.percentage)
    }));
  }

  /**
   * Check if current month data is stale
   * @param {string} lastUpdated - ISO timestamp
   * @param {number} maxAgeMinutes - Maximum age in minutes
   * @returns {boolean}
   */
  static isDataStale(lastUpdated, maxAgeMinutes = 5) {
    if (!lastUpdated) return true;
    
    const lastUpdateTime = new Date(lastUpdated);
    const now = new Date();
    const ageMinutes = (now - lastUpdateTime) / (1000 * 60);
    
    return ageMinutes > maxAgeMinutes;
  }

  /**
   * Get current month in YYYY-MM format
   * @returns {string}
   */
  static getCurrentMonth() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    return `${year}-${month}`;
  }

  /**
   * Get previous month in YYYY-MM format
   * @param {string} currentMonth 
   * @returns {string}
   */
  static getPreviousMonth(currentMonth) {
    const [year, month] = currentMonth.split('-').map(Number);
    const prevDate = new Date(year, month - 2, 1); // month - 2 because month is 1-based
    const prevYear = prevDate.getFullYear();
    const prevMonth = String(prevDate.getMonth() + 1).padStart(2, '0');
    return `${prevYear}-${prevMonth}`;
  }
}

export default BudgetIntegrityService;