/**
 * Structured Error Logging Utility
 * 
 * Provides structured logging with severity levels and prevents
 * sensitive data from being logged in production.
 */

const fs = require('fs');
const path = require('path');

class Logger {
  constructor() {
    this.logLevels = {
      ERROR: 0,
      WARN: 1,
      INFO: 2,
      DEBUG: 3
    };
    
    this.currentLevel = process.env.LOG_LEVEL 
      ? this.logLevels[process.env.LOG_LEVEL.toUpperCase()] || this.logLevels.INFO
      : this.logLevels.INFO;
    
    this.isProduction = process.env.NODE_ENV === 'production';
    this.logDir = path.join(__dirname, '../logs');
    
    // Ensure log directory exists
    this.ensureLogDirectory();
  }

  /**
   * Ensure log directory exists
   */
  ensureLogDirectory() {
    try {
      if (!fs.existsSync(this.logDir)) {
        fs.mkdirSync(this.logDir, { recursive: true });
      }
    } catch (error) {
      console.error('Failed to create log directory:', error.message);
    }
  }

  /**
   * Log error with structured format
   * @param {string} message 
   * @param {Object} context 
   * @param {Error} error 
   */
  error(message, context = {}, error = null) {
    if (this.currentLevel >= this.logLevels.ERROR) {
      const logEntry = this.createLogEntry('ERROR', message, context, error);
      this.writeLog(logEntry);
      console.error(this.formatConsoleOutput(logEntry));
    }
  }

  /**
   * Log warning with structured format
   * @param {string} message 
   * @param {Object} context 
   */
  warn(message, context = {}) {
    if (this.currentLevel >= this.logLevels.WARN) {
      const logEntry = this.createLogEntry('WARN', message, context);
      this.writeLog(logEntry);
      console.warn(this.formatConsoleOutput(logEntry));
    }
  }

  /**
   * Log info with structured format
   * @param {string} message 
   * @param {Object} context 
   */
  info(message, context = {}) {
    if (this.currentLevel >= this.logLevels.INFO) {
      const logEntry = this.createLogEntry('INFO', message, context);
      this.writeLog(logEntry);
      console.log(this.formatConsoleOutput(logEntry));
    }
  }

  /**
   * Log debug with structured format
   * @param {string} message 
   * @param {Object} context 
   */
  debug(message, context = {}) {
    if (this.currentLevel >= this.logLevels.DEBUG) {
      const logEntry = this.createLogEntry('DEBUG', message, context);
      this.writeLog(logEntry);
      console.log(this.formatConsoleOutput(logEntry));
    }
  }

  /**
   * Log calculation errors specifically
   * @param {string} operation 
   * @param {Object} input 
   * @param {Error} error 
   */
  calculationError(operation, input, error) {
    this.error(`Calculation Error: ${operation}`, {
      type: 'CALCULATION_ERROR',
      operation,
      input: this.sanitizeData(input),
      errorMessage: error?.message,
      stack: this.isProduction ? null : error?.stack
    }, error);
  }

  /**
   * Log network errors specifically
   * @param {string} endpoint 
   * @param {number} statusCode 
   * @param {string} method 
   * @param {Error} error 
   */
  networkError(endpoint, statusCode, method = 'GET', error = null) {
    this.error(`Network Error: ${method} ${endpoint}`, {
      type: 'NETWORK_ERROR',
      endpoint,
      method,
      statusCode,
      errorMessage: error?.message
    }, error);
  }

  /**
   * Log AI service errors specifically
   * @param {string} service 
   * @param {string} operation 
   * @param {Error} error 
   */
  aiError(service, operation, error) {
    this.error(`AI Service Error: ${service} - ${operation}`, {
      type: 'AI_ERROR',
      service,
      operation,
      errorMessage: error?.message,
      stack: this.isProduction ? null : error?.stack
    }, error);
  }

  /**
   * Log database errors specifically
   * @param {string} query 
   * @param {Array} params 
   * @param {Error} error 
   */
  databaseError(query, params, error) {
    this.error(`Database Error`, {
      type: 'DATABASE_ERROR',
      query: this.sanitizeQuery(query),
      params: this.sanitizeData(params),
      errorMessage: error?.message
    }, error);
  }

  /**
   * Create structured log entry
   * @param {string} level 
   * @param {string} message 
   * @param {Object} context 
   * @param {Error} error 
   * @returns {Object}
   */
  createLogEntry(level, message, context = {}, error = null) {
    const entry = {
      timestamp: new Date().toISOString(),
      level,
      message,
      context: this.sanitizeData(context),
      environment: process.env.NODE_ENV || 'development',
      processId: process.pid
    };

    if (error) {
      entry.error = {
        name: error.name,
        message: error.message,
        stack: this.isProduction ? null : error.stack
      };
    }

    return entry;
  }

  /**
   * Sanitize data to remove sensitive information
   * @param {any} data 
   * @returns {any}
   */
  sanitizeData(data) {
    if (!data || typeof data !== 'object') {
      return data;
    }

    const sensitiveKeys = [
      'password', 'token', 'secret', 'key', 'auth', 'authorization',
      'jwt', 'session', 'cookie', 'api_key', 'apikey', 'googlekey',
      'openai_api_key', 'jwt_secret'
    ];

    const sanitized = Array.isArray(data) ? [] : {};

    for (const [key, value] of Object.entries(data)) {
      const keyLower = key.toLowerCase();
      
      if (sensitiveKeys.some(sensitive => keyLower.includes(sensitive))) {
        sanitized[key] = '[REDACTED]';
      } else if (typeof value === 'object' && value !== null) {
        sanitized[key] = this.sanitizeData(value);
      } else {
        sanitized[key] = value;
      }
    }

    return sanitized;
  }

  /**
   * Sanitize SQL query for logging
   * @param {string} query 
   * @returns {string}
   */
  sanitizeQuery(query) {
    if (!query || typeof query !== 'string') {
      return query;
    }

    // Remove potential sensitive data patterns from queries
    return query
      .replace(/password\s*=\s*'[^']*'/gi, "password = '[REDACTED]'")
      .replace(/token\s*=\s*'[^']*'/gi, "token = '[REDACTED]'")
      .replace(/secret\s*=\s*'[^']*'/gi, "secret = '[REDACTED]'");
  }

  /**
   * Format log entry for console output
   * @param {Object} logEntry 
   * @returns {string}
   */
  formatConsoleOutput(logEntry) {
    const timestamp = new Date(logEntry.timestamp).toLocaleString();
    let output = `[${timestamp}] ${logEntry.level}: ${logEntry.message}`;
    
    if (Object.keys(logEntry.context).length > 0) {
      output += ` | Context: ${JSON.stringify(logEntry.context)}`;
    }
    
    if (logEntry.error && !this.isProduction) {
      output += `\n  Error: ${logEntry.error.message}`;
      if (logEntry.error.stack) {
        output += `\n  Stack: ${logEntry.error.stack}`;
      }
    }
    
    return output;
  }

  /**
   * Write log entry to file
   * @param {Object} logEntry 
   */
  writeLog(logEntry) {
    if (!this.isProduction) {
      return; // Only write to files in production
    }

    try {
      const logFile = path.join(this.logDir, `app-${new Date().toISOString().split('T')[0]}.log`);
      const logLine = JSON.stringify(logEntry) + '\n';
      
      fs.appendFileSync(logFile, logLine);
    } catch (error) {
      console.error('Failed to write log file:', error.message);
    }
  }

  /**
   * Get log statistics
   * @returns {Object}
   */
  getStats() {
    return {
      currentLevel: Object.keys(this.logLevels).find(
        key => this.logLevels[key] === this.currentLevel
      ),
      isProduction: this.isProduction,
      logDirectory: this.logDir
    };
  }
}

// Create singleton instance
const logger = new Logger();

module.exports = logger;