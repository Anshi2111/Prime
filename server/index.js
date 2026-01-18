const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const session = require('express-session');
const path = require('path');
const passport = require('./config/passport');
const EnvironmentValidator = require('./utils/environmentValidator');
const logger = require('./utils/logger');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

// Validate environment before starting server
const envValidator = new EnvironmentValidator();
const envValidation = envValidator.validate();

if (!envValidation.isValid) {
  logger.error('Environment validation failed - server cannot start', {
    type: 'STARTUP_ERROR',
    errors: envValidation.errors,
    warnings: envValidation.warnings
  });
  console.error('\n' + envValidator.getSummary());
  process.exit(1);
}

if (envValidation.warnings.length > 0) {
  logger.warn('Environment validation completed with warnings', {
    type: 'STARTUP_WARNING',
    warnings: envValidation.warnings
  });
  console.warn('\n' + envValidator.getSummary());
}

const authRoutes = require('./routes/auth');
const categoryRoutes = require('./routes/categories');
const transactionRoutes = require('./routes/transactions');
const basicTransactionRoutes = require('./routes/basicTransactions');
const paymentRoutes = require('./routes/payments');
const budgetRoutes = require('./routes/budget');
const upiRoutes = require('./routes/upi');
const analyticsRoutes = require('./routes/analytics');
const financeStateRoutes = require('./routes/finance-state');
const aiGuidanceRoutes = require('./routes/ai-guidance');
const aiInsightsRoutes = require('./routes/ai-insights');
const monthlyComparisonRoutes = require('./routes/monthly-comparison');
const geminiAIRoutes = require('./routes/gemini-ai');
const fixedExpensesRoutes = require('./routes/fixed-expenses');
const budgetEngineRoutes = require('./routes/budget-engine');
const budgetIntegrityRoutes = require('./routes/budget-integrity');
const expenseBudgetRoutes = require('./routes/expense-budget');
const { initDatabase } = require('./database/init');

const app = express();
const PORT = process.env.PORT || 5000;

// Trust proxy for rate limiting
app.set('trust proxy', 1);

// Security middleware
app.use(helmet());
app.use(cors({
  origin: process.env.CLIENT_URL || 'http://localhost:3000',
  credentials: true
}));

// Session configuration for Google OAuth
app.use(session({
  secret: process.env.JWT_SECRET || 'fallback_secret',
  resave: false,
  saveUninitialized: false,
  cookie: {
    secure: process.env.NODE_ENV === 'production',
    maxAge: 24 * 60 * 60 * 1000 // 24 hours
  }
}));

// Passport middleware
app.use(passport.initialize());
app.use(passport.session());

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: process.env.NODE_ENV === 'production' ? 100 : 1000 // Higher limit for development
});
app.use(limiter);

// Body parsing middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/transactions', transactionRoutes);
app.use('/api/basic-transactions', basicTransactionRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/budget', budgetRoutes);
app.use('/api/upi', upiRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/finance-state', financeStateRoutes);
app.use('/api/ai-guidance', aiGuidanceRoutes);
app.use('/api/ai-insights', aiInsightsRoutes);
app.use('/api/monthly-comparison', monthlyComparisonRoutes);
app.use('/api/gemini-ai', geminiAIRoutes);
app.use('/api/fixed-expenses', fixedExpensesRoutes);
app.use('/api/budget-engine', budgetEngineRoutes);
app.use('/api/budget-integrity', budgetIntegrityRoutes);
app.use('/api/expense-budget', expenseBudgetRoutes);

// Serve static files from React build in production
if (process.env.NODE_ENV === 'production') {
  app.use(express.static(path.join(__dirname, '../client/build')));
  
  // Handle React routing - send all non-API requests to React app
  app.get('*', (req, res) => {
    if (!req.path.startsWith('/api/')) {
      res.sendFile(path.join(__dirname, '../client/build', 'index.html'));
    } else {
      res.status(404).json({ error: 'API route not found' });
    }
  });
}

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'OK', timestamp: new Date().toISOString() });
});

// Error handling middleware
app.use((err, req, res, next) => {
  logger.error('Unhandled server error', {
    type: 'SERVER_ERROR',
    url: req?.url,
    method: req?.method,
    userAgent: req?.get('User-Agent')
  }, err);
  
  res.status(500).json({ 
    error: 'Something went wrong!',
    message: process.env.NODE_ENV === 'development' ? err.message : 'Internal server error'
  });
});

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

// Initialize database and start server
initDatabase()
  .then(() => {
    logger.info('Database initialized successfully');
    
    // Check AI service configurations
    const geminiAIService = require('./services/geminiAIService');
    
    if (!process.env.GOOGLEKEY || process.env.GOOGLEKEY === 'your-google-gemini-api-key-here') {
      logger.warn('Google Gemini API key not configured - AI features will be disabled');
    } else {
      logger.info('Google Gemini API key found - checking service...');
      if (geminiAIService.isAvailable()) {
        logger.info('Google Gemini AI service initialized successfully');
      } else {
        logger.warn('Google Gemini AI service failed to initialize');
      }
    }
    
    if (!process.env.OPENAI_API_KEY || process.env.OPENAI_API_KEY === 'your-openai-api-key-here') {
      logger.warn('OpenAI API key not configured - OpenAI insights will be disabled');
    } else {
      logger.info('OpenAI API key configured');
    }
    
    app.listen(PORT, () => {
      logger.info(`Server started successfully on port ${PORT}`, {
        type: 'SERVER_START',
        port: PORT,
        environment: process.env.NODE_ENV,
        nodeVersion: process.version
      });
    });
  })
  .catch(err => {
    logger.error('Failed to initialize database - server cannot start', {
      type: 'DATABASE_INIT_ERROR'
    }, err);
    process.exit(1);
  });