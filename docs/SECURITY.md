# Security Architecture

## Overview

Spendly implements comprehensive security measures to protect user data, financial information, and prevent unauthorized access. This document outlines the security architecture, threat model, and implementation details.

## Security Principles

### 1. Defense in Depth
Multiple layers of security controls to protect against various attack vectors.

### 2. Least Privilege
Users and systems have only the minimum permissions necessary to perform their functions.

### 3. Zero Trust
No implicit trust - all requests are verified regardless of source.

### 4. Data Minimization
Collect and store only the data necessary for application functionality.

## Authentication & Authorization

### User Authentication

**Password Security**:
- Minimum 6 characters (recommended 12+)
- bcrypt hashing with 12 salt rounds
- No password storage in plain text
- Password strength validation

**JWT Implementation**:
```javascript
// Token generation
const token = jwt.sign(
  { userId, email },
  process.env.JWT_SECRET,
  { expiresIn: '7d' }
);

// Token verification middleware
const authenticateToken = (req, res, next) => {
  const token = req.headers['authorization']?.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'Access token required' });
  
  jwt.verify(token, process.env.JWT_SECRET, (err, user) => {
    if (err) return res.status(403).json({ error: 'Invalid token' });
    req.user = user;
    next();
  });
};
```

**Session Management**:
- JWT tokens with 7-day expiration
- Secure token storage in localStorage
- Automatic token refresh (future enhancement)
- Session invalidation on logout

### Authorization

**Resource Access Control**:
- Users can only access their own data
- Category ownership verification
- Transaction ownership verification
- Admin role separation (future enhancement)

## Data Protection

### Encryption

**Data in Transit**:
- HTTPS/TLS 1.3 for all communications
- Certificate pinning (production)
- HSTS headers for HTTPS enforcement

**Data at Rest**:
- Database encryption (production)
- Encrypted backups
- Secure key management

### Sensitive Data Handling

**What We DON'T Store**:
- Bank account credentials
- UPI PINs or passwords
- Credit/debit card information
- Government ID numbers
- Social security numbers

**What We Store Securely**:
- Hashed passwords (bcrypt)
- Email addresses (encrypted in production)
- Transaction metadata (amounts, descriptions)
- Category allocations

### Data Sanitization

**Input Validation**:
```javascript
// Example validation middleware
const { body, validationResult } = require('express-validator');

const validatePayment = [
  body('amount').isFloat({ min: 0.01 }).toFloat(),
  body('categoryId').isInt({ min: 1 }).toInt(),
  body('description').optional().trim().escape().isLength({ max: 255 }),
  (req, res, next) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }
    next();
  }
];
```

**SQL Injection Prevention**:
- Parameterized queries only
- No dynamic SQL construction
- Input sanitization and validation
- ORM/query builder usage

## API Security

### Rate Limiting

```javascript
const rateLimit = require('express-rate-limit');

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per windowMs
  message: 'Too many requests from this IP',
  standardHeaders: true,
  legacyHeaders: false,
});
```

### CORS Configuration

```javascript
app.use(cors({
  origin: process.env.CLIENT_URL || 'http://localhost:3000',
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));
```

### Security Headers

```javascript
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", "data:", "https:"],
    },
  },
  hsts: {
    maxAge: 31536000,
    includeSubDomains: true,
    preload: true
  }
}));
```

## Financial Security

### Payment Processing

**UPI Integration Security**:
- No direct bank API integration
- Third-party UPI provider usage
- Transaction verification before balance deduction
- Audit trail for all financial operations

**Balance Protection**:
- Atomic database transactions
- Balance validation before payment
- Rollback capability for failed transactions
- Negative balance prevention

### Transaction Integrity

**Double-Entry Validation**:
```javascript
// Ensure transaction integrity
const processPayment = async (userId, categoryId, amount) => {
  const transaction = await db.beginTransaction();
  
  try {
    // Check balance
    const category = await db.query(
      'SELECT current_balance FROM categories WHERE id = ? AND user_id = ?',
      [categoryId, userId]
    );
    
    if (category.current_balance < amount) {
      throw new Error('Insufficient balance');
    }
    
    // Create transaction record
    const transactionId = await db.query(
      'INSERT INTO transactions (user_id, category_id, amount, status) VALUES (?, ?, ?, ?)',
      [userId, categoryId, amount, 'pending']
    );
    
    await transaction.commit();
    return transactionId;
  } catch (error) {
    await transaction.rollback();
    throw error;
  }
};
```

## Threat Model

### Identified Threats

1. **Authentication Bypass**
   - Mitigation: Strong JWT implementation, token validation
   
2. **SQL Injection**
   - Mitigation: Parameterized queries, input validation
   
3. **Cross-Site Scripting (XSS)**
   - Mitigation: Input sanitization, CSP headers
   
4. **Cross-Site Request Forgery (CSRF)**
   - Mitigation: SameSite cookies, CSRF tokens (future)
   
5. **Man-in-the-Middle Attacks**
   - Mitigation: HTTPS enforcement, certificate pinning
   
6. **Data Breaches**
   - Mitigation: Encryption, access controls, monitoring
   
7. **Financial Fraud**
   - Mitigation: Transaction verification, audit trails

### Risk Assessment Matrix

| Threat | Likelihood | Impact | Risk Level | Mitigation Status |
|--------|------------|--------|------------|-------------------|
| Auth Bypass | Medium | High | High | ✅ Implemented |
| SQL Injection | Low | High | Medium | ✅ Implemented |
| XSS | Medium | Medium | Medium | ✅ Implemented |
| CSRF | Low | Medium | Low | 🔄 Planned |
| MITM | Low | High | Medium | ✅ Implemented |
| Data Breach | Low | High | Medium | ✅ Implemented |
| Financial Fraud | Medium | High | High | ✅ Implemented |

## Monitoring & Incident Response

### Security Monitoring

**Automated Monitoring**:
- Failed login attempt tracking
- Unusual payment pattern detection
- API abuse monitoring
- Database access logging

**Alerting System**:
- Real-time security alerts
- Failed authentication notifications
- Suspicious transaction alerts
- System health monitoring

### Incident Response Plan

1. **Detection**: Automated monitoring and user reports
2. **Assessment**: Severity classification and impact analysis
3. **Containment**: Immediate threat isolation
4. **Investigation**: Root cause analysis
5. **Recovery**: System restoration and data recovery
6. **Lessons Learned**: Process improvement and prevention

## Compliance & Legal

### Data Protection Regulations

**GDPR Compliance** (if applicable):
- User consent management
- Right to data portability
- Right to be forgotten
- Data processing transparency

**Indian Data Protection**:
- Data localization requirements
- Consent management
- Data breach notification
- User rights protection

### Financial Regulations

**RBI Guidelines**:
- Digital payment compliance
- KYC requirements (future)
- Transaction reporting
- Security standards adherence

## Security Testing

### Automated Testing

**Static Analysis**:
- Code vulnerability scanning
- Dependency vulnerability checks
- Security linting rules
- Configuration validation

**Dynamic Testing**:
- Penetration testing
- Vulnerability assessments
- Load testing with security focus
- API security testing

### Manual Testing

**Security Reviews**:
- Code review for security issues
- Architecture security assessment
- Threat modeling updates
- Compliance audits

## Production Security

### Deployment Security

**Infrastructure**:
- Secure server configuration
- Network segmentation
- Firewall rules
- Intrusion detection systems

**Application Security**:
- Environment variable protection
- Secure configuration management
- Regular security updates
- Backup encryption

### Operational Security

**Access Control**:
- Multi-factor authentication for admin access
- Role-based access control
- Audit logging for all admin actions
- Regular access reviews

**Monitoring**:
- 24/7 security monitoring
- Automated threat detection
- Incident response procedures
- Regular security assessments

## Security Roadmap

### Short Term (1-3 months)
- [ ] CSRF protection implementation
- [ ] Enhanced rate limiting
- [ ] Security headers optimization
- [ ] Automated security testing

### Medium Term (3-6 months)
- [ ] Two-factor authentication
- [ ] Advanced threat detection
- [ ] Security incident management system
- [ ] Compliance audit preparation

### Long Term (6+ months)
- [ ] Zero-trust architecture
- [ ] Advanced encryption implementation
- [ ] Biometric authentication
- [ ] AI-powered fraud detection

This security architecture provides comprehensive protection while maintaining usability and performance. Regular reviews and updates ensure continued effectiveness against evolving threats.