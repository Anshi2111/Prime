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

  // Check if category exists and has sufficient balance
  db.get(
    'SELECT c.*, u.monthly_salary FROM categories c JOIN users u ON c.user_id = u.id WHERE c.id = ? AND c.user_id = ?',
    [categoryId, req.user.userId],
    (err, result) => {
      if (err) {
        console.error('Database error fetching category:', err);
        return res.status(500).json({ error: 'Database error occurred. Please try again.' });
      }

      if (!result) {
        return res.status(404).json({ error: 'Budget category not found. Please refresh and try again.' });
      }

      const category = result;

      // Check if user has monthly salary set
      if (!category.monthly_salary || category.monthly_salary <= 0) {
        return res.status(400).json({ 
          error: 'Monthly salary not set. Please update your profile before making payments.' 
        });
      }

      // Check balance
      if (category.current_balance < roundedAmount) {
        return res.status(400).json({ 
          error: `Insufficient balance in ${category.name} category. Available: ₹${category.current_balance.toLocaleString('en-IN')}, Required: ₹${roundedAmount.toLocaleString('en-IN')}`,
          availableBalance: category.current_balance,
          requestedAmount: roundedAmount,
          shortfall: roundedAmount - category.current_balance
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
        availableBalance: category.current_balance,
        remainingBalance: category.current_balance - roundedAmount,
        upiIntents,
        description: transactionNote,
        transactionRef,
        merchantVPA,
        merchantName,
        warning: roundedAmount > (category.current_balance * 0.8) ? 
          'This payment will use more than 80% of your category budget.' : null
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

    // Verify category and balance again (with row lock)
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

        // Double-check balance to prevent race conditions
        if (category.current_balance < roundedAmount) {
          db.run('ROLLBACK');
          return res.status(400).json({ 
            error: `Insufficient balance in ${category.name} category. Available: ₹${category.current_balance.toLocaleString('en-IN')}, Required: ₹${roundedAmount.toLocaleString('en-IN')}`,
            availableBalance: category.current_balance,
            requestedAmount: roundedAmount
          });
        }

        // Create transaction record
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
            const newBalance = Math.max(0, category.current_balance - roundedAmount);

            // Update category balance
            db.run(
              'UPDATE categories SET current_balance = ?, updated_at = datetime("now") WHERE id = ?',
              [newBalance, categoryId],
              (err) => {
                if (err) {
                  db.run('ROLLBACK');
                  console.error('Failed to update category balance:', err);
                  return res.status(500).json({ error: 'Failed to update balance. Please try again.' });
                }

                // Commit transaction
                db.run('COMMIT', (err) => {
                  if (err) {
                    console.error('Failed to commit transaction:', err);
                    return res.status(500).json({ error: 'Transaction failed. Please try again.' });
                  }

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
                      previousBalance: category.current_balance,
                      newBalance,
                      amountSpent: roundedAmount
                    },
                    warning: newBalance === 0 ? 
                      `${category.name} category budget is now exhausted.` : 
                      newBalance < (category.current_balance * 0.2) ? 
                      `${category.name} category has less than 20% budget remaining.` : null
                  });
                });
              }
            );
          }
        );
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