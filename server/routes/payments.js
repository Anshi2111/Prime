const express = require('express');
const { body, validationResult } = require('express-validator');
const { getDatabase } = require('../database/init');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

// Initiate payment
router.post('/initiate', [
  authenticateToken,
  body('categoryId').isInt({ min: 1 }),
  body('amount').isFloat({ min: 0.01 }),
  body('description').optional().trim().isLength({ max: 255 })
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const { categoryId, amount, description = '' } = req.body;
  const db = getDatabase();

  // Check if category exists and has sufficient balance
  db.get(
    'SELECT * FROM categories WHERE id = ? AND user_id = ?',
    [categoryId, req.user.userId],
    (err, category) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }

      if (!category) {
        return res.status(404).json({ error: 'Category not found' });
      }

      if (category.current_balance < amount) {
        return res.status(400).json({ 
          error: 'Insufficient balance in category',
          availableBalance: category.current_balance
        });
      }

      // Create pending transaction
      db.run(
        'INSERT INTO transactions (user_id, category_id, amount, description, status) VALUES (?, ?, ?, ?, ?)',
        [req.user.userId, categoryId, amount, description, 'pending'],
        function(err) {
          if (err) {
            return res.status(500).json({ error: 'Failed to create transaction' });
          }

          const transactionId = this.lastID;

          // Generate UPI payment intent
          const upiIntent = generateUpiIntent(amount, description, transactionId);

          res.json({
            transactionId,
            upiIntent,
            message: 'Payment initiated successfully'
          });
        }
      );
    }
  );
});

// Handle payment callback
router.post('/callback', [
  authenticateToken,
  body('transactionId').isInt({ min: 1 }),
  body('status').isIn(['success', 'failed', 'pending']),
  body('upiTransactionId').optional().trim()
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const { transactionId, status, upiTransactionId } = req.body;
  const db = getDatabase();

  // Get transaction details
  db.get(
    'SELECT t.*, c.current_balance FROM transactions t JOIN categories c ON t.category_id = c.id WHERE t.id = ? AND t.user_id = ?',
    [transactionId, req.user.userId],
    (err, transaction) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }

      if (!transaction) {
        return res.status(404).json({ error: 'Transaction not found' });
      }

      if (transaction.status !== 'pending') {
        return res.status(400).json({ error: 'Transaction already processed' });
      }

      // Update transaction status
      db.run(
        'UPDATE transactions SET status = ?, upi_transaction_id = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
        [status, upiTransactionId || null, transactionId],
        function(err) {
          if (err) {
            return res.status(500).json({ error: 'Failed to update transaction' });
          }

          // If payment successful, deduct from category balance
          if (status === 'success') {
            const newBalance = transaction.current_balance - transaction.amount;
            
            db.run(
              'UPDATE categories SET current_balance = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
              [newBalance, transaction.category_id],
              (err) => {
                if (err) {
                  console.error('Failed to update category balance:', err);
                  return res.status(500).json({ error: 'Failed to update balance' });
                }

                res.json({
                  message: 'Payment processed successfully',
                  status,
                  newBalance
                });
              }
            );
          } else {
            res.json({
              message: 'Payment status updated',
              status
            });
          }
        }
      );
    }
  );
});

// Get payment status
router.get('/status/:transactionId', authenticateToken, (req, res) => {
  const transactionId = req.params.transactionId;
  const db = getDatabase();

  db.get(
    'SELECT * FROM transactions WHERE id = ? AND user_id = ?',
    [transactionId, req.user.userId],
    (err, transaction) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }

      if (!transaction) {
        return res.status(404).json({ error: 'Transaction not found' });
      }

      res.json({
        transactionId: transaction.id,
        status: transaction.status,
        amount: transaction.amount,
        description: transaction.description,
        createdAt: transaction.created_at,
        updatedAt: transaction.updated_at
      });
    }
  );
});

// Generate UPI payment intent URL
function generateUpiIntent(amount, description, transactionId) {
  // This is a simplified UPI intent generation
  // In production, you would integrate with actual UPI payment providers
  const merchantId = process.env.UPI_MERCHANT_ID || 'SPENDLY001';
  const merchantName = 'Spendly';
  
  const upiParams = new URLSearchParams({
    pa: `${merchantId}@paytm`, // Payment address
    pn: merchantName,
    am: amount.toString(),
    cu: 'INR',
    tn: description || `Payment via Spendly - ${transactionId}`,
    tr: transactionId.toString()
  });

  return `upi://pay?${upiParams.toString()}`;
}

module.exports = router;