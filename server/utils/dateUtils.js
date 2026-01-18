/**
 * Date Utilities for Production-Safe Date Handling
 * 
 * All date operations are normalized to UTC to prevent timezone issues
 * and ensure consistent month boundary calculations across different environments.
 */

class DateUtils {
  /**
   * Get normalized month start date in UTC
   * @param {string|Date} date - Date string (YYYY-MM) or Date object
   * @returns {Date}
   */
  static getMonthStart(date) {
    let targetDate;
    
    if (typeof date === 'string') {
      // Handle YYYY-MM format
      const [year, month] = date.split('-').map(Number);
      targetDate = new Date(Date.UTC(year, month - 1, 1, 0, 0, 0, 0));
    } else if (date instanceof Date) {
      targetDate = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1, 0, 0, 0, 0));
    } else {
      targetDate = new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), 1, 0, 0, 0, 0));
    }
    
    return targetDate;
  }

  /**
   * Get normalized month end date in UTC
   * @param {string|Date} date - Date string (YYYY-MM) or Date object
   * @returns {Date}
   */
  static getMonthEnd(date) {
    let targetDate;
    
    if (typeof date === 'string') {
      // Handle YYYY-MM format
      const [year, month] = date.split('-').map(Number);
      targetDate = new Date(Date.UTC(year, month, 0, 23, 59, 59, 999));
    } else if (date instanceof Date) {
      targetDate = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0, 23, 59, 59, 999));
    } else {
      const now = new Date();
      targetDate = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0, 23, 59, 59, 999));
    }
    
    return targetDate;
  }

  /**
   * Get current month in YYYY-MM format (UTC)
   * @returns {string}
   */
  static getCurrentMonth() {
    const now = new Date();
    const year = now.getUTCFullYear();
    const month = String(now.getUTCMonth() + 1).padStart(2, '0');
    return `${year}-${month}`;
  }

  /**
   * Get previous month in YYYY-MM format (UTC)
   * @param {string} currentMonth - Current month in YYYY-MM format
   * @returns {string}
   */
  static getPreviousMonth(currentMonth) {
    const [year, month] = currentMonth.split('-').map(Number);
    const prevDate = new Date(Date.UTC(year, month - 2, 1)); // month - 2 because month is 1-based
    const prevYear = prevDate.getUTCFullYear();
    const prevMonth = String(prevDate.getUTCMonth() + 1).padStart(2, '0');
    return `${prevYear}-${prevMonth}`;
  }

  /**
   * Get next month in YYYY-MM format (UTC)
   * @param {string} currentMonth - Current month in YYYY-MM format
   * @returns {string}
   */
  static getNextMonth(currentMonth) {
    const [year, month] = currentMonth.split('-').map(Number);
    const nextDate = new Date(Date.UTC(year, month, 1)); // month is 1-based, so this gives us next month
    const nextYear = nextDate.getUTCFullYear();
    const nextMonth = String(nextDate.getUTCMonth() + 1).padStart(2, '0');
    return `${nextYear}-${nextMonth}`;
  }

  /**
   * Normalize transaction date to UTC
   * @param {string|Date} date - Transaction date
   * @returns {string} - ISO string in UTC
   */
  static normalizeTransactionDate(date) {
    let targetDate;
    
    if (typeof date === 'string') {
      targetDate = new Date(date);
    } else if (date instanceof Date) {
      targetDate = date;
    } else {
      targetDate = new Date();
    }
    
    // Ensure we have a valid date
    if (isNaN(targetDate.getTime())) {
      targetDate = new Date();
    }
    
    return targetDate.toISOString();
  }

  /**
   * Get month from date string or Date object
   * @param {string|Date} date 
   * @returns {string} - YYYY-MM format
   */
  static getMonthFromDate(date) {
    let targetDate;
    
    if (typeof date === 'string') {
      targetDate = new Date(date);
    } else if (date instanceof Date) {
      targetDate = date;
    } else {
      targetDate = new Date();
    }
    
    const year = targetDate.getUTCFullYear();
    const month = String(targetDate.getUTCMonth() + 1).padStart(2, '0');
    return `${year}-${month}`;
  }

  /**
   * Check if a date falls within a specific month
   * @param {string|Date} date - Date to check
   * @param {string} month - Month in YYYY-MM format
   * @returns {boolean}
   */
  static isDateInMonth(date, month) {
    const dateMonth = this.getMonthFromDate(date);
    return dateMonth === month;
  }

  /**
   * Get date range for SQL queries (month boundaries)
   * @param {string} month - Month in YYYY-MM format
   * @returns {Object}
   */
  static getMonthDateRange(month) {
    const startDate = this.getMonthStart(month);
    const endDate = this.getMonthEnd(month);
    
    return {
      startDate: startDate.toISOString().split('T')[0], // YYYY-MM-DD format for SQL
      endDate: endDate.toISOString().split('T')[0],
      startDateTime: startDate.toISOString(),
      endDateTime: endDate.toISOString()
    };
  }

  /**
   * Validate month format (YYYY-MM)
   * @param {string} month 
   * @returns {boolean}
   */
  static isValidMonthFormat(month) {
    if (typeof month !== 'string') return false;
    
    const monthRegex = /^\d{4}-\d{2}$/;
    if (!monthRegex.test(month)) return false;
    
    const [year, monthNum] = month.split('-').map(Number);
    return year >= 1900 && year <= 2100 && monthNum >= 1 && monthNum <= 12;
  }

  /**
   * Get months between two dates (inclusive)
   * @param {string} startMonth - Start month in YYYY-MM format
   * @param {string} endMonth - End month in YYYY-MM format
   * @returns {Array<string>} - Array of months in YYYY-MM format
   */
  static getMonthsBetween(startMonth, endMonth) {
    if (!this.isValidMonthFormat(startMonth) || !this.isValidMonthFormat(endMonth)) {
      return [];
    }
    
    const months = [];
    let current = startMonth;
    
    while (current <= endMonth) {
      months.push(current);
      current = this.getNextMonth(current);
      
      // Safety check to prevent infinite loop
      if (months.length > 120) { // Max 10 years
        break;
      }
    }
    
    return months;
  }
}

module.exports = DateUtils;