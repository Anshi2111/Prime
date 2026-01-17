import React from 'react';
import { Link } from 'react-router-dom';
import './Legal.css';

const PrivacyPolicy = () => {
  return (
    <div className="legal-container">
      <div className="legal-content">
        <div className="legal-header">
          <h1>Privacy Policy</h1>
          <p className="legal-date">Last updated: January 17, 2026</p>
        </div>

        <div className="legal-body">
          <section className="legal-section">
            <h2>1. Information We Collect</h2>
            <p>
              Spendly collects the following types of information to provide our services:
            </p>
            
            <h3>Personal Information:</h3>
            <ul>
              <li>Email address (for account creation and authentication)</li>
              <li>Monthly income amount (for budget allocation)</li>
              <li>Spending categories and preferences</li>
            </ul>

            <h3>Transaction Data:</h3>
            <ul>
              <li>Payment amounts and descriptions</li>
              <li>Category allocations and balances</li>
              <li>Transaction timestamps and status</li>
            </ul>

            <h3>Technical Information:</h3>
            <ul>
              <li>Device information and browser type</li>
              <li>IP address and location data</li>
              <li>App usage patterns and preferences</li>
            </ul>
          </section>

          <section className="legal-section">
            <h2>2. What We DON'T Collect</h2>
            <div className="disclaimer-box">
              <h3>IMPORTANT: We DO NOT collect or store:</h3>
              <ul>
                <li><strong>Bank account credentials or passwords</strong></li>
                <li><strong>Credit/debit card information</strong></li>
                <li><strong>UPI PINs or payment passwords</strong></li>
                <li><strong>Banking login details</strong></li>
                <li><strong>Social security or government ID numbers</strong></li>
              </ul>
            </div>
          </section>

          <section className="legal-section">
            <h2>3. How We Use Your Information</h2>
            <p>We use your information to:</p>
            <ul>
              <li>Provide and maintain the Spendly service</li>
              <li>Process and track your spending across categories</li>
              <li>Send balance alerts and spending notifications</li>
              <li>Improve our app functionality and user experience</li>
              <li>Provide customer support</li>
              <li>Comply with legal obligations</li>
            </ul>
          </section>

          <section className="legal-section">
            <h2>4. Information Sharing</h2>
            <p>
              We do not sell, trade, or rent your personal information to third parties. We may share information only in the following circumstances:
            </p>
            <ul>
              <li><strong>With your consent:</strong> When you explicitly agree to share information</li>
              <li><strong>Service providers:</strong> With trusted third-party services that help us operate the app</li>
              <li><strong>Legal requirements:</strong> When required by law or to protect our rights</li>
              <li><strong>Business transfers:</strong> In case of merger, acquisition, or sale of assets</li>
            </ul>
          </section>

          <section className="legal-section">
            <h2>5. Data Security</h2>
            <p>
              We implement appropriate security measures to protect your information:
            </p>
            <ul>
              <li>Encryption of sensitive data in transit and at rest</li>
              <li>Secure authentication and session management</li>
              <li>Regular security audits and updates</li>
              <li>Limited access to personal information by employees</li>
              <li>Secure data centers and infrastructure</li>
            </ul>
          </section>

          <section className="legal-section">
            <h2>6. Your Rights</h2>
            <p>You have the right to:</p>
            <ul>
              <li><strong>Access:</strong> Request a copy of your personal information</li>
              <li><strong>Correct:</strong> Update or correct inaccurate information</li>
              <li><strong>Delete:</strong> Request deletion of your account and data</li>
              <li><strong>Export:</strong> Download your data in a portable format</li>
              <li><strong>Opt-out:</strong> Unsubscribe from marketing communications</li>
            </ul>
          </section>

          <section className="legal-section">
            <h2>7. Data Retention</h2>
            <p>
              We retain your information for as long as necessary to provide our services and comply with legal obligations. When you delete your account, we will delete your personal information within 30 days, except where retention is required by law.
            </p>
          </section>

          <section className="legal-section">
            <h2>8. Third-Party Services</h2>
            <p>
              Spendly integrates with third-party UPI payment providers. These services have their own privacy policies, and we encourage you to review them. We are not responsible for the privacy practices of third-party services.
            </p>
          </section>

          <section className="legal-section">
            <h2>9. Changes to This Policy</h2>
            <p>
              We may update this Privacy Policy from time to time. We will notify you of any material changes by posting the new policy on this page and updating the "Last updated" date.
            </p>
          </section>

          <section className="legal-section">
            <h2>10. Contact Us</h2>
            <p>
              If you have any questions about this Privacy Policy or our data practices, please contact us at:
            </p>
            <ul>
              <li>Email: privacy@spendly.app</li>
              <li>Support: support@spendly.app</li>
            </ul>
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

export default PrivacyPolicy;