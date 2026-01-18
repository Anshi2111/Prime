const express = require('express');
const { body, validationResult } = require('express-validator');
const { getDatabase } = require('../database/init');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

// Generate UPI intent
router.post('/generate-intent', [
  authenticateToken,
  body('categoryId').isInt({ min: 1 }).withMessage('Valid category ID is required'),
  body('amount').isFloat({ min: 0.01, max: 100000 }).withMessage('Amount must be between ₹0.01 and ₹1,00,000'),
  body('description').optional().trim().isLength({ max: 255 }).withMessage('Description too long')
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ 
      error: 'Validation failed',
      details: errors.array().map(err => err.msg)
    });
  }

  const { categoryId, amount, description = '' } = req.body;
  
  // Validate amount format
  if (isNaN(amount) || amount <= 0) {
    return res.status(400).json({ error: 'Invalid amount. Please enter a valid positive number.' });
  }

  // Round amount to 2 decimal places
  const roundedAmount = Math.round(amount * 100) / 100;

  const db = getDatabase();

  // STEP 1: Fetch category by ID (EXPLICIT - never inferred)
  db.get(
    'SELECT * FROM categories WHERE id = ? AND user_id = ?',
    [categoryId, req.user.userId],
    (err, category) => {
      if (err) {
        console.error('Database error fetching category:', err);
        return res.status(500).json({ error: 'Database error occurred. Please try again.' });
      }

      if (!category) {
        return res.status(404).json({ error: 'Budget category not found. Please refresh and try again.' });
      }

      // STEP 2: Get user's monthly salary for calculations
      db.get('SELECT monthly_salary FROM users WHERE id = ?', [req.user.userId], (err, user) => {
        if (err) {
          return res.status(500).json({ error: 'Database error occurred. Please try again.' });
        }

        const monthlyIncome = user?.monthly_salary || 0;

        // Check if user has monthly salary set
        if (!monthlyIncome || monthlyIncome <= 0) {
          return res.status(400).json({ 
            error: 'Monthly salary not set. Please update your profile before making payments.' 
          });
        }

        // STEP 3: Calculate allocated amount (SINGLE SOURCE OF TRUTH)
        let allocatedAmount;
        if (category.allocation_type === 'percentage') {
          allocatedAmount = Math.round((monthlyIncome * category.allocation_percentage) / 100);
        } else {
          allocatedAmount = Math.round(category.fixed_amount || 0);
        }

        // STEP 4: Calculate spent amount from transactions
        db.get(
          'SELECT COALESCE(SUM(amount), 0) as spentAmount FROM transactions WHERE category_id = ? AND user_id = ? AND status = "user-confirmed"',
          [categoryId, req.user.userId],
          (err, result) => {
            if (err) {
              console.error('Database error calculating spent amount:', err);
              return res.status(500).json({ error: 'Database error occurred. Please try again.' });
            }

            const spentAmount = result?.spentAmount || 0;
            const remainingBalance = allocatedAmount - spentAmount;

            // STEP 5: Validate balance
            if (remainingBalance < roundedAmount) {
              return res.status(400).json({ 
                error: `Insufficient balance in ${category.name} category. Available: ₹${remainingBalance.toLocaleString('en-IN')}, Required: ₹${roundedAmount.toLocaleString('en-IN')}`,
                availableBalance: remainingBalance,
                requestedAmount: roundedAmount,
                shortfall: roundedAmount - remainingBalance
              });
            }

            // Validate merchant configuration
            const merchantVPA = process.env.UPI_MERCHANT_VPA || 'smartkharch@paytm';
            const merchantName = process.env.UPI_MERCHANT_NAME || 'SmartKharch';
            
            if (!merchantVPA.includes('@')) {
              console.error('Invalid UPI merchant VPA configuration');
              return res.status(500).json({ error: 'Payment configuration error. Please contact support.' });
            }

            const transactionNote = description.trim() || `Payment from ${category.name}`;
            const transactionRef = `SK${Date.now()}${categoryId}`;

            const baseParams = {
              pa: merchantVPA,
              pn: merchantName,
              am: roundedAmount.toFixed(2),
              cu: 'INR',
              tn: transactionNote,
              tr: transactionRef
            };

            const upiIntents = {
              generic: `upi://pay?${new URLSearchParams(baseParams).toString()}`,
              googlepay: `tez://upi/pay?${new URLSearchParams(baseParams).toString()}`,
              phonepe: `phonepe://pay?${new URLSearchParams(baseParams).toString()}`,
              paytm: `paytmmp://pay?${new URLSearchParams(baseParams).toString()}`,
              bhim: `bhim://pay?${new URLSearchParams(baseParams).toString()}`
            };

            res.json({
              success: true,
              categoryId,
              categoryName: category.name,
              amount: roundedAmount,
              availableBalance: remainingBalance,
              remainingBalance: remainingBalance - roundedAmount,
              upiIntents,
              description: transactionNote,
              transactionRef,
              merchantVPA,
              merchantName,
              warning: roundedAmount > (remainingBalance * 0.8) ? 
                'This payment will use more than 80% of your category budget.' : null
            });
          }
        );
      });
    }
  );
});

// Confirm payment (user confirmation)
router.post('/confirm-payment', [
  authenticateToken,
  body('categoryId').isInt({ min: 1 }).withMessage('Valid category ID is required'),
  body('amount').isFloat({ min: 0.01, max: 100000 }).withMessage('Amount must be between ₹0.01 and ₹1,00,000'),
  body('description').optional().trim().isLength({ max: 255 }).withMessage('Description too long'),
  body('upiApp').optional().trim().isLength({ max: 50 }).withMessage('UPI app name too long'),
  body('transactionRef').optional().trim().isLength({ max: 100 }).withMessage('Transaction reference too long')
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ 
      error: 'Validation failed',
      details: errors.array().map(err => err.msg)
    });
  }

  const { categoryId, amount, description = '', upiApp = 'UPI', transactionRef = '' } = req.body;
  
  // Validate amount
  if (isNaN(amount) || amount <= 0) {
    return res.status(400).json({ error: 'Invalid amount. Please enter a valid positive number.' });
  }

  const roundedAmount = Math.round(amount * 100) / 100;
  const db = getDatabase();

  // Start transaction to ensure data consistency
  db.serialize(() => {
    db.run('BEGIN TRANSACTION');

    // STEP 1: Fetch category by ID (EXPLICIT - never inferred)
    db.get(
      'SELECT * FROM categories WHERE id = ? AND user_id = ?',
      [categoryId, req.user.userId],
      (err, category) => {
        if (err) {
          db.run('ROLLBACK');
          console.error('Database error fetching category:', err);
          return res.status(500).json({ error: 'Database error occurred. Please try again.' });
        }

        if (!category) {
          db.run('ROLLBACK');
          return res.status(404).json({ error: 'Budget category not found. Please refresh and try again.' });
        }

        // DEBUGGING: Log fetched category

        // STEP 2: Calculate allocated amount (SINGLE SOURCE OF TRUTH)
        let allocatedAmount;
        if (category.allocation_type === 'percentage') {
          // Get user's monthly salary for percentage calculation
          db.get('SELECT monthly_salary FROM users WHERE id = ?', [req.user.userId], (err, user) => {
            if (err) {
              db.run('ROLLBACK');
              return res.status(500).json({ error: 'Database error occurred. Please try again.' });
            }
            
            const monthlyIncome = user?.monthly_salary || 0;
            allocatedAmount = Math.round((monthlyIncome * category.allocation_percentage) / 100);
            
            // Continue with balance calculation
            calculateAndValidateBalance(allocatedAmount);
          });
        } else {
          allocatedAmount = Math.round(category.fixed_amount || 0);
          // Continue with balance calculation
          calculateAndValidateBalance(allocatedAmount);
        }

        function calculateAndValidateBalance(allocatedAmount) {
          // STEP 3: Calculate spent amount from transactions (SINGLE SOURCE OF TRUTH)
          db.get(
            'SELECT COALESCE(SUM(amount), 0) as spentAmount FROM transactions WHERE category_id = ? AND user_id = ? AND status = "user-confirmed"',
            [categoryId, req.user.userId],
            (err, result) => {
              if (err) {
                db.run('ROLLBACK');
                console.error('Database error calculating spent amount:', err);
                return res.status(500).json({ error: 'Database error occurred. Please try again.' });
              }

              const spentAmount = result?.spentAmount || 0;
              const remainingBalance = allocatedAmount - spentAmount;

              // STEP 4: Validate balance (CRITICAL VALIDATION)
              if (remainingBalance < roundedAmount) {
                db.run('ROLLBACK');
                const errorMessage = `Insufficient balance in ${category.name} category. Available: ₹${remainingBalance.toLocaleString('en-IN')}, Required: ₹${roundedAmount.toLocaleString('en-IN')}`;
                return res.status(400).json({ 
                  error: errorMessage,
                  availableBalance: remainingBalance,
                  requestedAmount: roundedAmount
                });
              }

              // STEP 5: Create transaction record
              db.run(
                'INSERT INTO transactions (user_id, category_id, amount, description, status, payment_method, upi_app, transaction_ref, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, datetime("now"))',
                [req.user.userId, categoryId, roundedAmount, description.trim(), 'user-confirmed', 'UPI', upiApp, transactionRef],
                function(err) {
                  if (err) {
                    db.run('ROLLBACK');
                    console.error('Failed to create transaction:', err);
                    return res.status(500).json({ error: 'Failed to record transaction. Please try again.' });
                  }

                  const transactionId = this.lastID;
                  const newRemainingBalance = remainingBalance - roundedAmount;

                  // Commit transaction
                  db.run('COMMIT', (err) => {
                    if (err) {
                      console.error('Failed to commit transaction:', err);
                      return res.status(500).json({ error: 'Transaction failed. Please try again.' });
                    }

                    // Invalidate finance state cache to ensure fresh data
                    const FinanceStateService = require('../services/financeStateService');
                    FinanceStateService.invalidateCache(req.user.userId);

                    res.json({
                      success: true,
                      message: 'Payment confirmed successfully! Your budget has been updated.',
                      transaction: {
                        id: transactionId,
                        categoryId,
                        categoryName: category.name,
                        amount: roundedAmount,
                        description: description.trim(),
                        status: 'user-confirmed',
                        upiApp,
                        transactionRef,
                        timestamp: new Date().toISOString()
                      },
                      balanceUpdate: {
                        previousBalance: remainingBalance,
                        newBalance: newRemainingBalance,
                        amountSpent: roundedAmount
                      },
                      warning: newRemainingBalance === 0 ? 
                        `${category.name} category budget is now exhausted.` : 
                        newRemainingBalance < (allocatedAmount * 0.2) ? 
                        `${category.name} category has less than 20% budget remaining.` : null
                    });
                  });
                }
              );
            }
          );
        }
      }
    );
  });
});

// Get UPI apps list
router.get('/apps', (req, res) => {
  const upiApps = [
    {
      id: 'googlepay',
      name: 'Google Pay',
      packageName: 'com.google.android.apps.nbu.paisa.user',
      scheme: 'tez://',
      icon: '🟢'
    },
    {
      id: 'phonepe',
      name: 'PhonePe',
      packageName: 'com.phonepe.app',
      scheme: 'phonepe://',
      icon: '🟣'
    },
    {
      id: 'paytm',
      name: 'Paytm',
      packageName: 'net.one97.paytm',
      scheme: 'paytmmp://',
      icon: '🔵'
    },
    {
      id: 'bhim',
      name: 'BHIM',
      packageName: 'in.org.npci.upiapp',
      scheme: 'bhim://',
      icon: '🟠'
    },
    {
      id: 'generic',
      name: 'Other UPI Apps',
      packageName: 'generic',
      scheme: 'upi://',
      icon: '💳'
    }
  ];

  res.json({ upiApps });
});

module.exports = router;