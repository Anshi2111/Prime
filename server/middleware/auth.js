const jwt = require('jsonwebtoken');

const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

  if (!token) {
    return res.status(401).json({ 
      error: 'Access token required',
      code: 'TOKEN_MISSING'
    });
  }

  jwt.verify(token, process.env.JWT_SECRET || 'fallback_secret_change_in_production', (err, user) => {
    if (err) {
      console.error('Token verification error:', err.name, err.message);
      
      if (err.name === 'TokenExpiredError') {
        return res.status(401).json({ 
          error: 'Token has expired. Please log in again.',
          code: 'TOKEN_EXPIRED'
        });
      } else if (err.name === 'JsonWebTokenError') {
        return res.status(401).json({ 
          error: 'Invalid token. Please log in again.',
          code: 'TOKEN_INVALID'
        });
      } else {
        return res.status(401).json({ 
          error: 'Token verification failed. Please log in again.',
          code: 'TOKEN_VERIFICATION_FAILED'
        });
      }
    }
    
    req.user = user;
    next();
  });
};

module.exports = {
  authenticateToken
};