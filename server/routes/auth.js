const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { body, validationResult } = require('express-validator');
const passport = require('passport');
const { getDatabase } = require('../database/init');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

// Register
router.post('/register', [
  body('email').isEmail().normalizeEmail().withMessage('Please provide a valid email address'),
  body('password').optional().isLength({ min: 6 }).withMessage('Password must be at least 6 characters long'),
  body('termsAccepted').equals('true').withMessage('You must accept the Terms and Conditions to continue')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ 
        error: 'Validation failed',
        details: errors.array().map(err => err.msg)
      });
    }

    const { email, password, termsAccepted } = req.body;
    
    // Additional email validation
    if (!email || email.length === 0) {
      return res.status(400).json({ error: 'Email is required' });
    }

    const db = getDatabase();

    // Check if user exists
    db.get('SELECT id FROM users WHERE email = ?', [email], async (err, row) => {
      if (err) {
        console.error('Database error checking user:', err);
        return res.status(500).json({ error: 'Database error occurred. Please try again.' });
      }
      
      if (row) {
        return res.status(409).json({ error: 'An account with this email already exists. Please sign in instead.' });
      }

      // Validate password if provided
      if (password && password.length < 6) {
        return res.status(400).json({ error: 'Password must be at least 6 characters long' });
      }

      // Hash password (only if provided - Google users might not have password)
      let passwordHash = '';
      if (password) {
        try {
          const saltRounds = 12;
          passwordHash = await bcrypt.hash(password, saltRounds);
        } catch (hashError) {
          console.error('Password hashing error:', hashError);
          return res.status(500).json({ error: 'Failed to process password. Please try again.' });
        }
      }

      // Create user (onboarding will be completed separately)
      db.run(
        'INSERT INTO users (email, password_hash, monthly_salary, terms_accepted, onboarding_completed, created_at) VALUES (?, ?, ?, ?, ?, datetime("now"))',
        [email, passwordHash, 0, termsAccepted === 'true', false],
        function(err) {
          if (err) {
            console.error('Database error creating user:', err);
            if (err.code === 'SQLITE_CONSTRAINT_UNIQUE') {
              return res.status(409).json({ error: 'An account with this email already exists' });
            }
            return res.status(500).json({ error: 'Failed to create account. Please try again.' });
          }

          const userId = this.lastID;
          
          // Generate JWT token
          try {
            const token = jwt.sign(
              { userId, email },
              process.env.JWT_SECRET || 'fallback_secret_change_in_production',
              { expiresIn: '7d' }
            );

            res.status(201).json({
              message: 'Account created successfully',
              token,
              user: { 
                id: userId, 
                email, 
                monthlySalary: 0,
                onboardingCompleted: false,
                termsAccepted: true
              }
            });
          } catch (tokenError) {
            console.error('Token generation error:', tokenError);
            return res.status(500).json({ error: 'Account created but login failed. Please sign in manually.' });
          }
        }
      );
    });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ error: 'Internal server error. Please try again later.' });
  }
});

// Login
router.post('/login', [
  body('email').isEmail().normalizeEmail().withMessage('Please provide a valid email address'),
  body('password').notEmpty().withMessage('Password is required')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ 
        error: 'Validation failed',
        details: errors.array().map(err => err.msg)
      });
    }

    const { email, password } = req.body;
    
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    const db = getDatabase();

    db.get(
      'SELECT id, email, password_hash, monthly_salary, name, avatar_url, onboarding_completed FROM users WHERE email = ?',
      [email],
      async (err, user) => {
        if (err) {
          console.error('Database error during login:', err);
          return res.status(500).json({ error: 'Database error occurred. Please try again.' });
        }

        if (!user) {
          return res.status(401).json({ error: 'Invalid email or password' });
        }

        // Check if user has a password (Google users might not)
        if (!user.password_hash || user.password_hash.length === 0) {
          return res.status(401).json({ 
            error: 'This account was created with Google Sign-In. Please use the "Continue with Google" button.' 
          });
        }

        try {
          const isValidPassword = await bcrypt.compare(password, user.password_hash);
          if (!isValidPassword) {
            return res.status(401).json({ error: 'Invalid email or password' });
          }

          const token = jwt.sign(
            { userId: user.id, email: user.email },
            process.env.JWT_SECRET || 'fallback_secret_change_in_production',
            { expiresIn: '7d' }
          );

          res.json({
            message: 'Login successful',
            token,
            user: {
              id: user.id,
              email: user.email,
              monthlySalary: user.monthly_salary,
              name: user.name,
              avatarUrl: user.avatar_url,
              onboardingCompleted: user.onboarding_completed
            }
          });
        } catch (bcryptError) {
          console.error('Password comparison error:', bcryptError);
          return res.status(500).json({ error: 'Authentication failed. Please try again.' });
        }
      }
    );
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Internal server error. Please try again later.' });
  }
});

// Complete onboarding
router.post('/onboarding', [
  authenticateToken,
  body('monthlySalary').isFloat({ min: 0 }),
  body('termsAccepted').equals('true')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { monthlySalary, termsAccepted } = req.body;
    const db = getDatabase();

    db.run(
      'UPDATE users SET monthly_salary = ?, terms_accepted = ?, onboarding_completed = ? WHERE id = ?',
      [monthlySalary, termsAccepted, true, req.user.userId],
      function(err) {
        if (err) {
          return res.status(500).json({ error: 'Failed to complete onboarding' });
        }

        res.json({
          message: 'Onboarding completed successfully',
          user: {
            id: req.user.userId,
            email: req.user.email,
            monthlySalary,
            onboardingCompleted: true
          }
        });
      }
    );
  } catch (error) {
    console.error('Onboarding error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get user profile
router.get('/profile', authenticateToken, (req, res) => {
  const db = getDatabase();
  
  db.get(
    'SELECT id, email, monthly_salary, theme_preference, name, avatar_url, onboarding_completed, terms_accepted FROM users WHERE id = ?',
    [req.user.userId],
    (err, user) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }
      
      if (!user) {
        return res.status(404).json({ error: 'User not found' });
      }

      res.json({
        user: {
          id: user.id,
          email: user.email,
          monthlySalary: user.monthly_salary,
          themePreference: user.theme_preference,
          name: user.name,
          avatarUrl: user.avatar_url,
          onboardingCompleted: user.onboarding_completed,
          termsAccepted: user.terms_accepted
        }
      });
    }
  );
});

// Google OAuth routes
router.get('/google', (req, res, next) => {
  if (!process.env.GOOGLE_CLIENT_ID || process.env.GOOGLE_CLIENT_ID === 'your-google-client-id-from-google-cloud-console') {
    return res.status(400).json({ error: 'Google OAuth not configured' });
  }
  passport.authenticate('google', { scope: ['profile', 'email'] })(req, res, next);
});

router.get('/google/callback', (req, res, next) => {
  if (!process.env.GOOGLE_CLIENT_ID || process.env.GOOGLE_CLIENT_ID === 'your-google-client-id-from-google-cloud-console') {
    return res.redirect('/login?error=google_not_configured');
  }
  passport.authenticate('google', { failureRedirect: '/login' })(req, res, next);
}, (req, res) => {
  // Successful authentication
  const token = jwt.sign(
    { userId: req.user.id, email: req.user.email },
    process.env.JWT_SECRET || 'fallback_secret',
    { expiresIn: '7d' }
  );

  // Redirect to frontend with token
  res.redirect(`${process.env.CLIENT_URL}/auth/callback?token=${token}`);
});

// Google ID token verification (for frontend Google Sign-In)
router.post('/google/verify', async (req, res) => {
  if (!process.env.GOOGLE_CLIENT_ID || process.env.GOOGLE_CLIENT_ID === 'your-google-client-id-from-google-cloud-console') {
    return res.status(400).json({ error: 'Google OAuth not configured' });
  }

  try {
    const { OAuth2Client } = require('google-auth-library');
    const client = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);
    
    const { credential } = req.body;
    
    const ticket = await client.verifyIdToken({
      idToken: credential,
      audience: process.env.GOOGLE_CLIENT_ID,
    });
    
    const payload = ticket.getPayload();
    const { sub: googleId, email, name, picture } = payload;
    
    const db = getDatabase();
    
    // Check if user exists
    db.get('SELECT * FROM users WHERE email = ? OR google_id = ?', [email, googleId], async (err, existingUser) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }
      
      if (existingUser) {
        // User exists, generate token
        const token = jwt.sign(
          { userId: existingUser.id, email: existingUser.email },
          process.env.JWT_SECRET || 'fallback_secret',
          { expiresIn: '7d' }
        );
        
        return res.json({
          message: 'Login successful',
          token,
          user: {
            id: existingUser.id,
            email: existingUser.email,
            monthlyIncome: existingUser.monthly_income,
            name: existingUser.name,
            avatarUrl: existingUser.avatar_url
          }
        });
      } else {
        // Create new user
        db.run(
          'INSERT INTO users (email, password_hash, monthly_income, terms_accepted, google_id, name, avatar_url) VALUES (?, ?, ?, ?, ?, ?, ?)',
          [email, '', 0, true, googleId, name, picture],
          function(err) {
            if (err) {
              return res.status(500).json({ error: 'Failed to create user' });
            }
            
            const userId = this.lastID;
            
            // Create default categories
            const defaultCategories = [
              { name: 'Living', percentage: 40, color: '#EF4444' },
              { name: 'Food', percentage: 25, color: '#F59E0B' },
              { name: 'Travel', percentage: 15, color: '#10B981' },
              { name: 'Savings', percentage: 20, color: '#3B82F6' }
            ];

            let categoriesCreated = 0;
            defaultCategories.forEach(category => {
              db.run(
                'INSERT INTO categories (user_id, name, allocation_percentage, current_balance, color) VALUES (?, ?, ?, ?, ?)',
                [userId, category.name, category.percentage, 0, category.color],
                (err) => {
                  if (err) {
                    console.error('Error creating default category:', err);
                  }
                  categoriesCreated++;
                  if (categoriesCreated === defaultCategories.length) {
                    // Generate token
                    const token = jwt.sign(
                      { userId, email },
                      process.env.JWT_SECRET || 'fallback_secret',
                      { expiresIn: '7d' }
                    );

                    res.status(201).json({
                      message: 'User created successfully',
                      token,
                      user: { id: userId, email, monthlyIncome: 0, name, avatarUrl: picture }
                    });
                  }
                }
              );
            });
          }
        );
      }
    });
  } catch (error) {
    console.error('Google verification error:', error);
    res.status(400).json({ error: 'Invalid Google token' });
  }
});

module.exports = router;