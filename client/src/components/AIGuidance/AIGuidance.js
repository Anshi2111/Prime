import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import { 
  FiZap, 
  FiTarget, 
  FiShield, 
  FiHeart,
  FiAlertTriangle,
  FiCheckCircle,
  FiInfo,
  FiX,
  FiTrendingUp,
  FiTrendingDown,
  FiDollarSign,
  FiCalendar
} from 'react-icons/fi';
import { useAuth } from '../../contexts/AuthContext';
import LoadingSpinner from '../UI/LoadingSpinner';
import IncomeRequired from '../UI/IncomeRequired';
import './AIGuidance.css';

const AIGuidance = () => {
  const { user } = useAuth();
  const [guidance, setGuidance] = useState(null);
  const [savingsAnalysis, setSavingsAnalysis] = useState(null);
  const [loading, setLoading] = useState(true);
  const [dismissedAdvice, setDismissedAdvice] = useState(new Set());

  useEffect(() => {
    if (user?.monthlySalary > 0) {
      fetchAIGuidance();
      fetchSavingsAnalysis();
    } else {
      setLoading(false);
    }
  }, [user]);

  // Check if user has set monthly income
  if (!loading && (!user?.monthlySalary || user.monthlySalary <= 0)) {
    return <IncomeRequired />;
  }

  const fetchAIGuidance = async () => {
    try {
      setLoading(true);
      const response = await axios.get('/api/ai-guidance/weekly-guidance');
      setGuidance(response.data);
    } catch (error) {
      console.error('Failed to fetch AI guidance:', error);
      toast.error('Failed to load AI guidance');
    } finally {
      setLoading(false);
    }
  };

  const fetchSavingsAnalysis = async () => {
    try {
      const response = await axios.get('/api/ai-guidance/savings-analysis');
      setSavingsAnalysis(response.data);
    } catch (error) {
      console.error('Failed to fetch savings analysis:', error);
    }
  };

  const dismissAdvice = async (adviceIndex) => {
    try {
      // For now, just hide it locally since we don't have advice IDs
      setDismissedAdvice(prev => new Set([...prev, adviceIndex]));
      toast.success('Advice dismissed');
    } catch (error) {
      console.error('Failed to dismiss advice:', error);
      toast.error('Failed to dismiss advice');
    }
  };

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(amount);
  };

  const getAdviceIcon = (type) => {
    switch (type) {
      case 'critical': return FiAlertTriangle;
      case 'warning': return FiAlertTriangle;
      case 'behavioral': return FiZap;
      case 'positive': return FiCheckCircle;
      default: return FiInfo;
    }
  };

  const getAdviceColor = (type) => {
    switch (type) {
      case 'critical': return 'critical';
      case 'warning': return 'warning';
      case 'behavioral': return 'behavioral';
      case 'positive': return 'positive';
      default: return 'info';
    }
  };

  if (loading) {
    return <LoadingSpinner />;
  }

  return (
    <div className="ai-guidance">
      <div className="ai-guidance-header">
        <div className="header-content">
          <div className="header-icon">
            <FiZap size={32} />
          </div>
          <div>
            <h1 className="ai-guidance-title">AI Financial Guidance</h1>
            <p className="ai-guidance-subtitle">
              Smart, data-driven insights based on your spending behavior
            </p>
          </div>
        </div>
        {guidance && (
          <div className="guidance-timestamp">
            <FiCalendar size={16} />
            <span>Updated: {new Date(guidance.calculatedAt).toLocaleString('en-IN')}</span>
          </div>
        )}
      </div>

      {guidance && (
        <>
          {/* Weekly Spending Cap */}
          <div className="weekly-cap-section">
            <div className="cap-card main-cap">
              <div className="cap-header">
                <div className="cap-icon">
                  <FiTarget size={24} />
                </div>
                <div>
                  <h2 className="cap-title">Safe Weekly Spending Limit</h2>
                  <p className="cap-subtitle">Based on your remaining budget and behavior</p>
                </div>
              </div>
              <div className="cap-amount">
                {formatCurrency(guidance.guidance.weeklyCap)}
              </div>
              <div className="cap-details">
                <div className="detail-item">
                  <span className="detail-label">Days remaining in month:</span>
                  <span className="detail-value">{guidance.guidance.daysRemaining}</span>
                </div>
                <div className="detail-item">
                  <span className="detail-label">Remaining budget:</span>
                  <span className="detail-value">{formatCurrency(guidance.guidance.calculations.remainingBudget)}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Category Breakdown */}
          <div className="category-breakdown-section">
            <h3 className="section-title">Weekly Budget Breakdown</h3>
            <div className="breakdown-cards">
              <div className="breakdown-card needs">
                <div className="breakdown-header">
                  <div className="breakdown-icon">
                    <FiHeart size={20} />
                  </div>
                  <div>
                    <h4 className="breakdown-title">Needs</h4>
                    <p className="breakdown-description">{guidance.guidance.categoryBreakdown.needs.description}</p>
                  </div>
                </div>
                <div className="breakdown-amount">
                  {formatCurrency(guidance.guidance.categoryBreakdown.needs.amount)}
                </div>
                {guidance.guidance.categoryBreakdown.needs.protected && (
                  <div className="protected-badge">
                    <FiShield size={14} />
                    Protected
                  </div>
                )}
              </div>

              <div className="breakdown-card wants">
                <div className="breakdown-header">
                  <div className="breakdown-icon">
                    <FiTarget size={20} />
                  </div>
                  <div>
                    <h4 className="breakdown-title">Wants</h4>
                    <p className="breakdown-description">{guidance.guidance.categoryBreakdown.wants.description}</p>
                  </div>
                </div>
                <div className="breakdown-amount">
                  {formatCurrency(guidance.guidance.categoryBreakdown.wants.amount)}
                </div>
                <div className="flexible-badge">
                  Flexible
                </div>
              </div>

              <div className="breakdown-card emergency">
                <div className="breakdown-header">
                  <div className="breakdown-icon">
                    <FiShield size={20} />
                  </div>
                  <div>
                    <h4 className="breakdown-title">Emergency Buffer</h4>
                    <p className="breakdown-description">{guidance.guidance.categoryBreakdown.emergency.description}</p>
                  </div>
                </div>
                <div className="breakdown-amount">
                  {formatCurrency(guidance.guidance.categoryBreakdown.emergency.amount)}
                </div>
                <div className="protected-badge">
                  <FiShield size={14} />
                  Protected
                </div>
              </div>
            </div>
          </div>

          {/* Behavior Adjustment Explanation */}
          {guidance.guidance.behaviorAdjustment.reasons.length > 0 && (
            <div className="behavior-section">
              <h3 className="section-title">Behavioral Adjustment</h3>
              <div className="behavior-card">
                <div className="behavior-header">
                  <div className="behavior-icon">
                    <FiZap size={20} />
                  </div>
                  <div>
                    <h4 className="behavior-title">AI Analysis</h4>
                    <p className="behavior-multiplier">
                      Adjustment Factor: {(guidance.guidance.behaviorAdjustment.multiplier * 100).toFixed(0)}%
                    </p>
                  </div>
                </div>
                <p className="behavior-explanation">
                  {guidance.guidance.behaviorAdjustment.explanation}
                </p>
              </div>
            </div>
          )}

          {/* AI Advice */}
          {guidance.guidance.advice.length > 0 && (
            <div className="advice-section">
              <h3 className="section-title">Smart Recommendations</h3>
              <div className="advice-list">
                {guidance.guidance.advice.map((advice, index) => {
                  if (dismissedAdvice.has(index)) return null;
                  
                  const IconComponent = getAdviceIcon(advice.type);
                  const colorClass = getAdviceColor(advice.type);
                  
                  return (
                    <div key={index} className={`advice-card ${colorClass}`}>
                      <div className="advice-content">
                        <div className="advice-icon">
                          <IconComponent size={20} />
                        </div>
                        <div className="advice-text">
                          <p className="advice-message">{advice.message}</p>
                          <p className="advice-action">{advice.action}</p>
                        </div>
                      </div>
                      <button
                        className="dismiss-btn"
                        onClick={() => dismissAdvice(index)}
                        aria-label="Dismiss advice"
                      >
                        <FiX size={16} />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Calculation Transparency */}
          <div className="calculations-section">
            <h3 className="section-title">How We Calculated This</h3>
            <div className="calculations-card">
              <div className="calculation-grid">
                <div className="calculation-item">
                  <span className="calc-label">Monthly Budget:</span>
                  <span className="calc-value">{formatCurrency(guidance.guidance.calculations.totalBudget)}</span>
                </div>
                <div className="calculation-item">
                  <span className="calc-label">Spent So Far:</span>
                  <span className="calc-value">{formatCurrency(guidance.guidance.calculations.spentSoFar)}</span>
                </div>
                <div className="calculation-item">
                  <span className="calc-label">Fixed Expenses:</span>
                  <span className="calc-value">{formatCurrency(guidance.guidance.calculations.estimatedFixedExpenses)}</span>
                </div>
                <div className="calculation-item">
                  <span className="calc-label">Weeks Remaining:</span>
                  <span className="calc-value">{guidance.guidance.calculations.weeksRemaining}</span>
                </div>
                <div className="calculation-item">
                  <span className="calc-label">Base Weekly Cap:</span>
                  <span className="calc-value">{formatCurrency(guidance.guidance.calculations.baseWeeklyCap)}</span>
                </div>
                <div className="calculation-item">
                  <span className="calc-label">After Behavior Adjustment:</span>
                  <span className="calc-value final">{formatCurrency(guidance.guidance.weeklyCap)}</span>
                </div>
              </div>
              <div className="data-source">
                <p>
                  <strong>Data analyzed:</strong> {guidance.dataSource.transactionsAnalyzed} transactions, 
                  {guidance.dataSource.daysInMonth} days in month, 
                  ₹{guidance.dataSource.monthlySalary.toLocaleString('en-IN')} monthly salary
                </p>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Savings Analysis */}
      {savingsAnalysis && (
        <div className="savings-section">
          <h3 className="section-title">Savings Trend Analysis</h3>
          <div className="savings-overview">
            <div className="savings-metric">
              <div className="metric-icon">
                <FiDollarSign size={24} />
              </div>
              <div>
                <div className="metric-value">{savingsAnalysis.analysis.avgSavingsRate}%</div>
                <div className="metric-label">Average Savings Rate</div>
              </div>
            </div>
            <div className="savings-trend">
              <div className="trend-icon">
                {savingsAnalysis.analysis.trend === 'improving' ? (
                  <FiTrendingUp size={24} className="trend-up" />
                ) : savingsAnalysis.analysis.trend === 'declining' ? (
                  <FiTrendingDown size={24} className="trend-down" />
                ) : (
                  <FiTarget size={24} className="trend-stable" />
                )}
              </div>
              <div>
                <div className="trend-label">
                  {savingsAnalysis.analysis.trend === 'improving' ? 'Improving' :
                   savingsAnalysis.analysis.trend === 'declining' ? 'Declining' : 'Stable'}
                </div>
                <div className="trend-description">Savings Trend</div>
              </div>
            </div>
          </div>

          {savingsAnalysis.analysis.recommendations.length > 0 && (
            <div className="savings-recommendations">
              {savingsAnalysis.analysis.recommendations.map((rec, index) => {
                const IconComponent = getAdviceIcon(rec.type);
                const colorClass = getAdviceColor(rec.type);
                
                return (
                  <div key={index} className={`savings-rec ${colorClass}`}>
                    <div className="rec-icon">
                      <IconComponent size={18} />
                    </div>
                    <div className="rec-content">
                      <p className="rec-message">{rec.message}</p>
                      <p className="rec-action">{rec.action}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {!guidance && !loading && (
        <div className="empty-state">
          <div className="empty-icon">
            <FiZap size={64} />
          </div>
          <h3 className="empty-title">AI Guidance Not Available</h3>
          <p className="empty-description">
            Start making transactions to get personalized financial guidance based on your spending behavior.
          </p>
        </div>
      )}
    </div>
  );
};

export default AIGuidance;