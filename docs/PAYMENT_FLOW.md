# Payment Flow Architecture

## Overview

Spendly implements a secure, real-time payment flow that prevents overspending by checking category balances before payment execution. The system integrates with UPI providers while maintaining strict financial safety protocols.

## Payment Flow Diagram

```
User Initiates Payment
         ↓
Check Category Balance
         ↓
    [Sufficient?] ──No──→ Reject Payment
         ↓ Yes
Create Pending Transaction
         ↓
Generate UPI Intent
         ↓
Redirect to UPI App
         ↓
User Completes Payment
         ↓
UPI Provider Callback
         ↓
Update Transaction Status
         ↓
Deduct Category Balance (if success)
         ↓
Send Confirmation
```

## Implementation Details

### 1. Payment Initiation

**Endpoint**: `POST /api/payments/initiate`

**Process**:
1. Validate user authentication
2. Verify category ownership
3. Check sufficient balance
4. Create pending transaction record
5. Generate UPI payment intent
6. Return transaction ID and UPI intent URL

**Security Checks**:
- User must own the category
- Amount must be positive
- Category balance must be sufficient
- Input validation and sanitization

### 2. UPI Intent Generation

```javascript
function generateUpiIntent(amount, description, transactionId) {
  const merchantId = process.env.UPI_MERCHANT_ID;
  const upiParams = new URLSearchParams({
    pa: `${merchantId}@paytm`,
    pn: 'Spendly',
    am: amount.toString(),
    cu: 'INR',
    tn: description || `Payment via Spendly - ${transactionId}`,
    tr: transactionId.toString()
  });
  
  return `upi://pay?${upiParams.toString()}`;
}
```

### 3. Payment Callback Handling

**Endpoint**: `POST /api/payments/callback`

**Process**:
1. Verify transaction ownership
2. Check transaction is still pending
3. Update transaction status
4. If successful, deduct from category balance
5. Send confirmation response

**Status Types**:
- `pending` - Payment initiated but not completed
- `success` - Payment completed successfully
- `failed` - Payment failed or cancelled

### 4. Balance Management

**Real-time Balance Updates**:
- Balances are only deducted after confirmed payment success
- Failed payments don't affect balances
- Pending payments show as "reserved" but don't deduct balance
- Category balance cannot go negative

## Security Considerations

### Financial Safety

1. **No Bank Credentials**: App never stores or accesses bank login details
2. **Third-Party Processing**: All payments handled by established UPI providers
3. **Transaction Verification**: Multiple verification steps before balance deduction
4. **Audit Trail**: Complete transaction history maintained

### Data Protection

1. **Encrypted Communication**: All API calls use HTTPS
2. **JWT Authentication**: Secure token-based authentication
3. **Input Validation**: All inputs validated and sanitized
4. **Rate Limiting**: API endpoints protected against abuse

### Error Handling

1. **Graceful Failures**: Payment failures don't corrupt data
2. **Rollback Capability**: Failed transactions can be safely retried
3. **Timeout Handling**: Long-running payments have timeout protection
4. **User Feedback**: Clear error messages for all failure scenarios

## Transaction States

### State Transitions

```
INITIATED → PENDING → SUCCESS
                  ↘ FAILED
                  ↘ TIMEOUT
```

### State Descriptions

- **INITIATED**: Payment request created, UPI intent generated
- **PENDING**: User redirected to UPI app, awaiting completion
- **SUCCESS**: Payment confirmed by UPI provider, balance deducted
- **FAILED**: Payment rejected or cancelled by user/provider
- **TIMEOUT**: Payment took too long, automatically marked as failed

## Integration Points

### UPI Providers

Currently supports major UPI apps:
- PhonePe
- Google Pay (GPay)
- Paytm
- BHIM
- Other UPI-enabled apps

### Future Enhancements

1. **Multiple Payment Methods**: Credit cards, net banking
2. **Recurring Payments**: Subscription and bill payments
3. **Split Payments**: Divide payment across multiple categories
4. **Payment Scheduling**: Schedule future payments
5. **Merchant Integration**: Direct merchant payment APIs

## Monitoring and Analytics

### Transaction Metrics

- Payment success rates
- Average transaction amounts
- Category-wise spending patterns
- Failed payment reasons
- User payment behavior

### Alerts and Notifications

- Low balance warnings
- Large payment confirmations
- Failed payment notifications
- Monthly spending summaries

## Compliance and Legal

### Financial Regulations

- PCI DSS compliance for payment data
- RBI guidelines for digital payments
- Data localization requirements
- KYC compliance (future enhancement)

### User Agreements

- Clear terms of service
- Payment processing disclaimers
- User responsibility clauses
- Privacy policy compliance

## Testing Strategy

### Unit Tests

- Payment validation logic
- Balance calculation functions
- UPI intent generation
- Error handling scenarios

### Integration Tests

- End-to-end payment flows
- UPI provider integration
- Database transaction integrity
- API endpoint security

### Load Testing

- Concurrent payment processing
- Database performance under load
- API response times
- Error rate monitoring

## Deployment Considerations

### Production Setup

1. **Environment Variables**: Secure configuration management
2. **Database Scaling**: PostgreSQL for production workloads
3. **Load Balancing**: Multiple server instances
4. **Monitoring**: Real-time payment monitoring
5. **Backup Strategy**: Regular database backups

### Disaster Recovery

1. **Transaction Recovery**: Ability to recover incomplete transactions
2. **Data Backup**: Regular automated backups
3. **Failover Strategy**: Backup payment processing
4. **Incident Response**: Clear escalation procedures

This payment flow architecture ensures secure, reliable, and user-friendly payment processing while maintaining strict financial safety standards.