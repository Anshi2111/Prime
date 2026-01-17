import React from 'react';
import { 
  FiDollarSign, 
  FiTarget, 
  FiCreditCard, 
  FiShield,
  FiSmartphone,
  FiCheckCircle,
  FiAlertTriangle,
  FiLock
} from 'react-icons/fi';
import './HowItWorks.css';

const HowItWorks = () => {
  const steps = [
    {
      icon: FiDollarSign,
      title: 'Set Your Monthly Income',
      description: 'Start by entering your monthly salary or income. This is the foundation of your budget.',
      details: 'Your income is divided into spending categories to prevent overspending.'
    },
    {
      icon: FiTarget,
      title: 'Create Budget Categories',
      description: 'Divide your income into categories like Food, Shopping, Savings, Health, Travel, and Others.',
      details: 'Each category gets a percentage or fixed amount of your income.'
    },
    {
      icon: FiCreditCard,
      title: 'Make Smart Payments',
      description: 'When you want to spend, select a category and check if you have enough balance.',
      details: 'SmartKarch shows your available balance before you make any payment.'
    },
    {
      icon: FiSmartphone,
      title: 'UPI Integration',
      description: 'Pay through your favorite UPI app (Google Pay, PhonePe, Paytm, BHIM).',
      details: 'We redirect you to your UPI app - no bank details stored!'
    },
    {
      icon: FiCheckCircle,
      title: 'Confirm Payment',
      description: 'After completing payment in your UPI app, confirm it in SmartKarch.',
      details: 'Amount is deducted from your category balance only after confirmation.'
    }
  ];

  const features = [
    {
      icon: FiShield,
      title: 'No Bank Access',
      description: 'We never access your bank accounts or store banking credentials.',
      highlight: true
    },
    {
      icon: FiLock,
      title: 'UPI Intent Only',
      description: 'Payments happen through UPI app redirection - completely secure.',
      highlight: true
    },
    {
      icon: FiTarget,
      title: 'Budget Enforcement',
      description: 'Prevents overspending by showing real-time category balances.',
      highlight: false
    },
    {
      icon: FiAlertTriangle,
      title: 'Think Before Spending',
      description: 'Forces you to consider your budget before making any purchase.',
      highlight: false
    }
  ];

  return (
    <div className="how-it-works">
      <div className="how-it-works-header">
        <h1 className="how-it-works-title">How SmartKarch Works</h1>
        <p className="how-it-works-subtitle">
          "Pehle frustrate ho lo, baad mein regret nahi"
        </p>
        <p className="how-it-works-description">
          SmartKarch is a budget-enforcing system that helps you think BEFORE spending, not after.
          Here's how it works:
        </p>
      </div>

      {/* Steps Section */}
      <div className="steps-section">
        <h2 className="section-title">How to Use SmartKarch</h2>
        <div className="steps-container">
          {steps.map((step, index) => (
            <div key={index} className="step-card">
              <div className="step-number">{index + 1}</div>
              <div className="step-icon">
                <step.icon size={24} />
              </div>
              <div className="step-content">
                <h3 className="step-title">{step.title}</h3>
                <p className="step-description">{step.description}</p>
                <p className="step-details">{step.details}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Features Section */}
      <div className="features-section">
        <h2 className="section-title">Key Features & Security</h2>
        <div className="features-grid">
          {features.map((feature, index) => (
            <div key={index} className={`feature-card ${feature.highlight ? 'highlight' : ''}`}>
              <div className="feature-icon">
                <feature.icon size={24} />
              </div>
              <div className="feature-content">
                <h3 className="feature-title">{feature.title}</h3>
                <p className="feature-description">{feature.description}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Philosophy Section */}
      <div className="philosophy-section">
        <div className="philosophy-card">
          <h2 className="philosophy-title">Our Philosophy</h2>
          <div className="philosophy-content">
            <div className="philosophy-item">
              <h3>Prevention Over Tracking</h3>
              <p>Most apps track expenses after you spend. SmartKarch prevents overspending before it happens.</p>
            </div>
            <div className="philosophy-item">
              <h3>Conscious Spending</h3>
              <p>Every payment requires you to check your category balance, making you think about your budget.</p>
            </div>
            <div className="philosophy-item">
              <h3>Complete Security</h3>
              <p>We never touch your money or bank accounts. All payments happen through your trusted UPI apps.</p>
            </div>
          </div>
          <div className="philosophy-tagline">
            <strong>"Pehle frustrate ho lo, baad mein regret nahi"</strong>
            <p>It's better to be frustrated by budget limits now than regret overspending later.</p>
          </div>
        </div>
      </div>

      {/* CTA Section */}
      <div className="cta-section">
        <div className="cta-card">
          <h2 className="cta-title">Ready to Take Control?</h2>
          <p className="cta-description">
            Start your journey towards smarter spending with SmartKarch.
          </p>
          <div className="cta-buttons">
            <a href="/budget" className="btn btn-primary btn-lg">
              Set Up Budget
            </a>
            <a href="/dashboard" className="btn btn-secondary btn-lg">
              Go to Dashboard
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};

export default HowItWorks;