/**
 * Financial Utilities for Production-Safe Money Calculations
 * 
 * All monetary values are handled with proper precision to prevent
 * floating-point drift and ensure mathematical accuracy.
 */

class FinancialUtils {
  /**
   * Round currency to 2 decimal places with proper floating-point handling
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
   * Multiply monetary amount with proper precision
   * @param {number} amount 
   * @param {number} multiplier 
   * @returns {number}
   */
  static multiplyMoney(amount, multiplier) {
    return this.roundCurrency((amount || 0) * (multiplier || 0));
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
   * Ensure pie chart percentages sum to exactly 100%
   * @param {Array} chartData - Array of objects with percentage property
   * @returns {Array}
   */
  static normalizePieChartData(chartData) {
    if (!chartData || chartData.length === 0) return [];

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
      percentage: index === largestIndex ? this.roundCurrency(newPercentage) : this.roundCurrency(item.percentage)
    }));
  }

  /**
   * Validate budget totals equal monthly income
   * @param {number} monthlyIncome 
   * @param {number} totalExpenses 
   * @param {number} savings 
   * @returns {Object}
   */
  static validateBudgetIntegrity(monthlyIncome, totalExpenses, savings) {
    const calculatedTotal = this.addMoney(totalExpenses, savings);
    const difference = Math.abs(calculatedTotal - monthlyIncome);
    
    return {
      isValid: difference < 0.01, // Allow 1 cent tolerance
      difference,
      monthlyIncome: this.roundCurrency(monthlyIncome),
      totalExpenses: this.roundCurrency(totalExpenses),
      savings: this.roundCurrency(savings),
      calculatedTotal: this.roundCurrency(calculatedTotal)
    };
  }

  /**
   * Format currency for display
   * @param {number} amount 
   * @returns {string}
   */
  static formatCurrency(amount) {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 0,
      maximumFractionDigits: 2
    }).format(this.roundCurrency(amount));
  }
}

module.exports = FinancialUtils;