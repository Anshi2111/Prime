/**
 * Production Environment Validator
 * 
 * Validates all required environment variables and system dependencies
 * before starting the server to ensure production readiness.
 */

const fs = require('fs');
const path = require('path');

class EnvironmentValidator {
  constructor() {
    this.errors = [];
    this.warnings = [];
  }

  /**
   * Validate all environment requirements
   * @returns {Object}
   */
  validate() {
    this.validateRequiredEnvVars();
    this.validateOptionalEnvVars();
    this.validateFileSystem();
    this.validateDatabasePath();
    
    return {
      isValid: this.errors.length === 0,
      errors: this.errors,
      warnings: this.warnings,
      summary: {
        totalErrors: this.errors.length,
        totalWarnings: this.warnings.length,
        isProductionReady: this.errors.length === 0 && this.warnings.length === 0
      }
    };
  }

  /**
   * Validate required environment variables
   */
  validateRequiredEnvVars() {
    const required = [
      'JWT_SECRET',
      'NODE_ENV'
    ];

    required.forEach(envVar => {
      const value = process.env[envVar];
      
      if (!value || value.trim() === '') {
        this.errors.push({
          type: 'MISSING_ENV_VAR',
          message: `Required environment variable ${envVar} is not set`,
          variable: envVar,
          severity: 'error'
        });
      } else if (this.isPlaceholderValue(value)) {
        this.errors.push({
          type: 'PLACEHOLDER_ENV_VAR',
          message: `Environment variable ${envVar} contains placeholder value`,
          variable: envVar,
          value: value,
          severity: 'error'
        });
      }
    });

    // Validate JWT_SECRET strength
    const jwtSecret = process.env.JWT_SECRET;
    if (jwtSecret && jwtSecret.length < 32) {
      this.warnings.push({
        type: 'WEAK_JWT_SECRET',
        message: 'JWT_SECRET should be at least 32 characters long for security',
        variable: 'JWT_SECRET',
        severity: 'warning'
      });
    }

    // Validate NODE_ENV
    const nodeEnv = process.env.NODE_ENV;
    if (nodeEnv && !['development', 'production', 'test'].includes(nodeEnv)) {
      this.warnings.push({
        type: 'INVALID_NODE_ENV',
        message: `NODE_ENV should be 'development', 'production', or 'test', got '${nodeEnv}'`,
        variable: 'NODE_ENV',
        severity: 'warning'
      });
    }
  }

  /**
   * Validate optional environment variables
   */
  validateOptionalEnvVars() {
    const optional = [
      'GOOGLEKEY',
      'OPENAI_API_KEY',
      'CLIENT_URL',
      'PORT'
    ];

    optional.forEach(envVar => {
      const value = process.env[envVar];
      
      if (!value || value.trim() === '') {
        this.warnings.push({
          type: 'MISSING_OPTIONAL_ENV_VAR',
          message: `Optional environment variable ${envVar} is not set - related features will be disabled`,
          variable: envVar,
          severity: 'warning'
        });
      } else if (this.isPlaceholderValue(value)) {
        this.warnings.push({
          type: 'PLACEHOLDER_OPTIONAL_ENV_VAR',
          message: `Optional environment variable ${envVar} contains placeholder value - related features will be disabled`,
          variable: envVar,
          value: value,
          severity: 'warning'
        });
      }
    });

    // Validate PORT
    const port = process.env.PORT;
    if (port && (isNaN(port) || parseInt(port) < 1 || parseInt(port) > 65535)) {
      this.errors.push({
        type: 'INVALID_PORT',
        message: `PORT must be a valid number between 1 and 65535, got '${port}'`,
        variable: 'PORT',
        severity: 'error'
      });
    }

    // Validate CLIENT_URL format
    const clientUrl = process.env.CLIENT_URL;
    if (clientUrl && !this.isValidUrl(clientUrl)) {
      this.warnings.push({
        type: 'INVALID_CLIENT_URL',
        message: `CLIENT_URL should be a valid URL, got '${clientUrl}'`,
        variable: 'CLIENT_URL',
        severity: 'warning'
      });
    }
  }

  /**
   * Validate file system permissions and paths
   */
  validateFileSystem() {
    const paths = [
      { path: path.join(__dirname, '../database'), type: 'directory', required: true },
      { path: path.join(__dirname, '../data'), type: 'directory', required: false },
      { path: path.join(__dirname, '../../.env'), type: 'file', required: false }
    ];

    paths.forEach(({ path: filePath, type, required }) => {
      try {
        const stats = fs.statSync(filePath);
        
        if (type === 'directory' && !stats.isDirectory()) {
          this.errors.push({
            type: 'INVALID_PATH_TYPE',
            message: `Expected directory but found file: ${filePath}`,
            path: filePath,
            severity: 'error'
          });
        } else if (type === 'file' && !stats.isFile()) {
          this.errors.push({
            type: 'INVALID_PATH_TYPE',
            message: `Expected file but found directory: ${filePath}`,
            path: filePath,
            severity: 'error'
          });
        }
      } catch (error) {
        if (required) {
          this.errors.push({
            type: 'MISSING_REQUIRED_PATH',
            message: `Required ${type} not found: ${filePath}`,
            path: filePath,
            error: error.message,
            severity: 'error'
          });
        } else {
          this.warnings.push({
            type: 'MISSING_OPTIONAL_PATH',
            message: `Optional ${type} not found: ${filePath}`,
            path: filePath,
            severity: 'warning'
          });
        }
      }
    });
  }

  /**
   * Validate database path and permissions
   */
  validateDatabasePath() {
    const dbPath = path.join(__dirname, '../database');
    
    try {
      // Check if database directory exists and is writable
      fs.accessSync(dbPath, fs.constants.F_OK | fs.constants.W_OK);
    } catch (error) {
      this.errors.push({
        type: 'DATABASE_PATH_ERROR',
        message: `Database directory is not accessible or writable: ${dbPath}`,
        path: dbPath,
        error: error.message,
        severity: 'error'
      });
    }
  }

  /**
   * Check if a value is a placeholder
   * @param {string} value 
   * @returns {boolean}
   */
  isPlaceholderValue(value) {
    const placeholders = [
      'your-api-key-here',
      'your-secret-here',
      'your-google-gemini-api-key-here',
      'your-openai-api-key-here',
      'change-this-secret',
      'placeholder',
      'example',
      'test-key'
    ];
    
    return placeholders.some(placeholder => 
      value.toLowerCase().includes(placeholder.toLowerCase())
    );
  }

  /**
   * Validate URL format
   * @param {string} url 
   * @returns {boolean}
   */
  isValidUrl(url) {
    try {
      new URL(url);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Get validation summary for logging
   * @returns {string}
   */
  getSummary() {
    const validation = this.validate();
    
    let summary = `Environment Validation Summary:\n`;
    summary += `- Errors: ${validation.summary.totalErrors}\n`;
    summary += `- Warnings: ${validation.summary.totalWarnings}\n`;
    summary += `- Production Ready: ${validation.summary.isProductionReady ? 'YES' : 'NO'}\n`;
    
    if (validation.errors.length > 0) {
      summary += `\nErrors:\n`;
      validation.errors.forEach(error => {
        summary += `  - ${error.message}\n`;
      });
    }
    
    if (validation.warnings.length > 0) {
      summary += `\nWarnings:\n`;
      validation.warnings.forEach(warning => {
        summary += `  - ${warning.message}\n`;
      });
    }
    
    return summary;
  }
}

module.exports = EnvironmentValidator;