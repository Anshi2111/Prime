import React from 'react';
import { Link } from 'react-router-dom';
import './Legal.css';

const TermsAndConditions = () => {
  return (
    <div className="legal-container">
      <div className="legal-content">
        <div className="legal-header">
          <h1>SmartKarch Terms & Conditions</h1>
          <p className="legal-subtitle">"Pehle frustrate ho lo, baad mein regret nahi"</p>
          <p className="legal-date">Last updated: January 17, 2026</p>
        </div>

        <div className="legal-body">
          <section className="legal-section">
            <h2>1. Acceptance of Terms</h2>
            <p>
              By accessing and using SmartKarch ("the App"), you accept and agree to be bound by the terms and provision of this agreement. SmartKarch is a budget-enforcing system designed to make you think BEFORE spending, not after.
            </p>
          </section>

          <section className="legal-section">
            <h2>2. CRITICAL FINANCIAL DISCLAIMERS</h2>
            <div className="disclaimer-box">
              <h3>🚨 MANDATORY UNDERSTANDING:</h3>
              <ul>
                <li><strong>NO Bank Account Access:</strong> SmartKarch does NOT access, store, or interact with your bank accounts in any way.</li>
                <li><strong>NO UPI PIN Collection:</strong> We never ask for or store your UPI PINs, bank passwords, or any banking credentials.</li>
                <li><strong>UPI Redirection Only:</strong> Payments happen ONLY through redirection to your chosen UPI app (Google Pay, PhonePe, Paytm, etc.).</li>
                <li><strong>Manual Payment Confirmation:</strong> You must manually confirm payment completion. We cannot auto-detect payment status.</li>
                <li><strong>NO Payment Responsibility:</strong> SmartKarch is NOT responsible for payment failures, delays, wrong payments, or any financial losses.</li>
                <li><strong>Budget Tool Only:</strong> This is a budgeting and expense tracking tool, NOT a payment processor or financial service.</li>
              </ul>
            </div>
          </section>

          <section className="legal-section">
            <h2>3. How SmartKarch Works</h2>
            <p>
              SmartKarch is a budget-enforcing system that forces users to think BEFORE spending. The App:
            </p>
            <ul>
              <li>Divides your monthly income into spending categories</li>
              <li>Tracks available balance in each category</li>
              <li>Prevents overspending by showing real-time category balances</li>
              <li>Redirects to UPI apps for actual payments</li>
              <li>Requires manual confirmation of payment completion</li>
              <li>Deducts amounts from categories only after user confirmation</li>
            </ul>
          </section>

          <section className="legal-section">
            <h2>4. User Responsibilities</h2>
            <p>As a user of SmartKarch, you agree to:</p>
            <ul>
              <li>Provide accurate information about your monthly income</li>
              <li>Set realistic budget categories and allocations</li>
              <li>Verify all payment details in your UPI app before confirming transactions</li>
              <li>Manually confirm payment completion in SmartKarch after UPI transactions</li>
              <li>Keep your account credentials secure</li>
              <li>Use the App responsibly for budget management</li>
              <li>Accept that SmartKarch is a tool to help you think before spending</li>
            </ul>
          </section>

          <section className="legal-section">
            <h2>5. Limitation of Liability</h2>
            <p>
              SmartKarch and its developers shall not be liable for any direct, indirect, incidental, special, or consequential damages resulting from:
            </p>
            <ul>
              <li>Use or inability to use the App</li>
              <li>UPI payment processing errors or failures</li>
              <li>Incorrect payment amounts or recipients</li>
              <li>Failed or delayed payments</li>
              <li>Loss of data or budget information</li>
              <li>Third-party UPI service interruptions</li>
              <li>Any financial losses, overspending, or budget miscalculations</li>
              <li>User error in payment confirmation or budget management</li>
            </ul>
          </section>

          <section className="legal-section">
            <h2>6. Privacy and Data</h2>
            <p>
              Your privacy is important to us. Please review our Privacy Policy to understand how we collect, use, and protect your information.
            </p>
          </section>

          <section className="legal-section">
            <h2>7. Modifications</h2>
            <p>
              We reserve the right to modify these terms at any time. Users will be notified of significant changes, and continued use of the App constitutes acceptance of modified terms.
            </p>
          </section>

          <section className="legal-section">
            <h2>8. Contact Information</h2>
            <p>
              If you have any questions about these Terms & Conditions, please contact us at support@smartkarch.app
            </p>
          </section>
        </div>

        <div className="legal-footer">
          <Link to="/login" className="btn btn-primary">
            Back to App
          </Link>
        </div>
      </div>
    </div>
  );
};

export default TermsAndConditions;