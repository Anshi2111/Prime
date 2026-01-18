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
          
          // Generate JWT token with reasonable expiry
          try {
            const token = jwt.sign(
              { userId, email },
              process.env.JWT_SECRET || 'fallback_secret_change_in_production',
              { expiresIn: '1h' } // 1 hour for security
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
            { expiresIn: '1h' } // 1 hour for security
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

// Update user profile
router.put('/profile', [
  authenticateToken,
  body('name').optional().isLength({ min: 1, max: 100 }).withMessage('Name must be between 1 and 100 characters'),
  body('monthlySalary').optional().isFloat({ min: 0 }).withMessage('Monthly salary must be a positive number'),
  body('themePreference').optional().isIn(['light', 'dark', 'system']).withMessage('Invalid theme preference')
], async (req, res) => {
  console.log('PUT /profile route hit');
  console.log('Request body:', req.body);
  console.log('User from token:', req.user);
  
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      console.log('Validation errors:', errors.array());
      return res.status(400).json({ 
        error: 'Validation failed',
        details: errors.array().map(err => err.msg)
      });
    }

    const { name, monthlySalary, themePreference } = req.body;
    const db = getDatabase();

    // Get current user data to check if salary is changing
    const currentUser = await new Promise((resolve, reject) => {
      db.get('SELECT monthly_salary FROM users WHERE id = ?', [req.user.userId], (err, user) => {
        if (err) reject(err);
        else resolve(user);
      });
    });

    if (!currentUser) {
      return res.status(404).json({ error: 'User not found' });
    }

    const salaryChanged = monthlySalary !== undefined && parseFloat(monthlySalary) !== parseFloat(currentUser.monthly_salary);
    
    console.log('Salary change detection:');
    console.log('- monthlySalary from request:', monthlySalary, typeof monthlySalary);
    console.log('- currentUser.monthly_salary:', currentUser.monthly_salary, typeof currentUser.monthly_salary);
    console.log('- salaryChanged:', salaryChanged);

    // Build dynamic update query based on provided fields
    const updates = [];
    const values = [];

    if (name !== undefined) {
      updates.push('name = ?');
      values.push(name);
    }

    if (monthlySalary !== undefined) {
      updates.push('monthly_salary = ?');
      values.push(monthlySalary);
    }

    if (themePreference !== undefined) {
      updates.push('theme_preference = ?');
      values.push(themePreference);
    }

    if (updates.length === 0) {
      console.log('No valid fields provided for update');
      return res.status(400).json({ error: 'No valid fields provided for update' });
    }

    // Add updated_at timestamp
    updates.push('updated_at = datetime("now")');
    values.push(req.user.userId);

    const query = `UPDATE users SET ${updates.join(', ')} WHERE id = ?`;
    console.log('Update query:', query);
    console.log('Update values:', values);

    // Update user profile
    await new Promise((resolve, reject) => {
      db.run(query, values, function(err) {
        if (err) {
          console.error('Database error updating profile:', err);
          reject(err);
        } else {
          console.log('Update successful, changes:', this.changes);
          if (this.changes === 0) {
            reject(new Error('User not found'));
          } else {
            resolve();
          }
        }
      });
    });

    // If salary changed, automatically reallocate existing categories
    if (salaryChanged && monthlySalary > 0) {
      console.log('Salary changed, reallocating categories...');
      
      try {
        // Get all categories for this user
        const categories = await new Promise((resolve, reject) => {
          db.all('SELECT * FROM categories WHERE user_id = ?', [req.user.userId], (err, rows) => {
            if (err) reject(err);
            else resolve(rows || []);
          });
        });

        if (categories.length > 0) {
          console.log(`Found ${categories.length} categories to reallocate`);
          
          // Reallocate each category
          const reallocationPromises = categories.map(category => {
            return new Promise((resolve, reject) => {
              let newBalance;
              
              if (category.allocation_type === 'percentage') {
                newBalance = Math.round((monthlySalary * category.allocation_percentage) / 100);
              } else {
                newBalance = category.fixed_amount;
              }

              // Get spent amount for this category
              db.get(
                'SELECT COALESCE(SUM(amount), 0) as spent FROM transactions WHERE category_id = ? AND status = "user-confirmed"',
                [category.id],
                (err, spentResult) => {
                  if (err) {
                    console.error('Error calculating spent amount for category:', category.name, err);
                    reject(err);
                    return;
                  }

                  const spentAmount = spentResult.spent || 0;
                  const finalBalance = Math.max(0, newBalance - spentAmount);

                  db.run(
                    'UPDATE categories SET current_balance = ?, updated_at = datetime("now") WHERE id = ?',
                    [finalBalance, category.id],
                    (err) => {
                      if (err) {
                        console.error('Error updating category balance:', category.name, err);
                        reject(err);
                      } else {
                        console.log(`Updated category ${category.name}: ₹${finalBalance}`);
                        resolve({
                          ...category,
                          current_balance: finalBalance,
                          allocated_amount: newBalance,
                          spent_amount: spentAmount
                        });
                      }
                    }
                  );
                }
              );
            });
          });

          await Promise.all(reallocationPromises);
          console.log('All categories reallocated successfully');
        }
      } catch (reallocationError) {
        console.error('Error during category reallocation:', reallocationError);
        // Don't fail the profile update if reallocation fails, just log it
        // The user can manually recalculate if needed
      }
    }

    // Return updated user data
    const updatedUser = await new Promise((resolve, reject) => {
      db.get(
        'SELECT id, email, monthly_salary, theme_preference, name, avatar_url, onboarding_completed, terms_accepted FROM users WHERE id = ?',
        [req.user.userId],
        (err, user) => {
          if (err) {
            console.error('Error fetching updated profile:', err);
            reject(err);
          } else {
            resolve(user);
          }
        }
      );
    });

    console.log('Returning updated user:', updatedUser);

    const responseMessage = salaryChanged && monthlySalary > 0 
      ? 'Profile updated and budget categories reallocated successfully'
      : 'Profile updated successfully';

    res.json({
      message: responseMessage,
      salaryChanged,
      user: {
        id: updatedUser.id,
        email: updatedUser.email,
        monthlySalary: updatedUser.monthly_salary,
        themePreference: updatedUser.theme_preference,
        name: updatedUser.name,
        avatarUrl: updatedUser.avatar_url,
        onboardingCompleted: updatedUser.onboarding_completed,
        termsAccepted: updatedUser.terms_accepted
      }
    });
  } catch (error) {
    console.error('Profile update error:', error);
    
    if (error.message === 'User not found') {
      return res.status(404).json({ error: 'User not found' });
    }
    
    res.status(500).json({ error: 'Internal server error' });
  }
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

// Test reallocation endpoint (for debugging)
router.post('/test-reallocation', authenticateToken, async (req, res) => {
  try {
    const { newSalary } = req.body;
    const userId = req.user.userId;
    
    console.log(`Testing reallocation for user ${userId} with salary ${newSalary}`);
    
    const db = getDatabase();
    
    // Get all categories
    const categories = await new Promise((resolve, reject) => {
      db.all('SELECT * FROM categories WHERE user_id = ?', [userId], (err, rows) => {
        if (err) reject(err);
        else resolve(rows || []);
      });
    });
    
    if (categories.length === 0) {
      return res.json({ message: 'No categories found', categories: [] });
    }
    
    // Reallocate each category
    const results = [];
    for (const category of categories) {
      let newBalance;
      
      if (category.allocation_type === 'percentage') {
        newBalance = Math.round((newSalary * category.allocation_percentage) / 100);
      } else {
        newBalance = category.fixed_amount;
      }

      // Get spent amount
      const spentResult = await new Promise((resolve, reject) => {
        db.get(
          'SELECT COALESCE(SUM(amount), 0) as spent FROM transactions WHERE category_id = ? AND status = "user-confirmed"',
          [category.id],
          (err, result) => {
            if (err) reject(err);
            else resolve(result);
          }
        );
      });

      const spentAmount = spentResult.spent || 0;
      const finalBalance = Math.max(0, newBalance - spentAmount);

      // Update the category
      await new Promise((resolve, reject) => {
        db.run(
          'UPDATE categories SET current_balance = ?, updated_at = datetime("now") WHERE id = ?',
          [finalBalance, category.id],
          (err) => {
            if (err) reject(err);
            else resolve();
          }
        );
      });
      
      results.push({
        name: category.name,
        oldBalance: category.current_balance,
        newBalance: finalBalance,
        allocated: newBalance,
        spent: spentAmount
      });
    }
    
    res.json({
      message: 'Reallocation completed',
      results
    });
    
  } catch (error) {
    console.error('Test reallocation error:', error);
    res.status(500).json({ error: 'Reallocation failed' });
  }
});

module.exports = router;