import React, { useState, useEffect } from 'react';
import axios from '../../utils/axiosConfig';
import { toast } from 'react-toastify';
import { 
  FiZap, 
  FiAlertTriangle, 
  FiTrendingUp, 
  FiBookOpen,
  FiEye,
  FiRefreshCw,
  FiInfo,
  FiX,
  FiWifi,
  FiWifiOff
} from 'react-icons/fi';
import { useAuth } from '../../contexts/AuthContext';
import './AIInsights.css';

const AIInsights = ({ onClose }) => {
  const { user } = useAuth();
  const [insights, setInsights] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [serviceStatus, setServiceStatus] = useState(null);

  useEffect(() => {
    if (user?.monthlySalary > 0) {
      fetchAIInsights();
      checkServiceStatus();
    }
  }, [user]);

  const fetchAIInsights = async () => {
    try {
      setLoading(true);
      setError(null);
      
      const response = await axios.get('/api/ai-insights/financial-insights');
      setInsights(response.data);
      
      if (response.data.fallback) {
        toast.info('Using fallback insights - AI service unavailable');
      }
    } catch (error) {
      console.error('Failed to fetch AI insights:', error);
      
      let errorMessage = 'Failed to load AI insights';
      if (error.response?.status === 503) {
        errorMessage = error.response.data.message || 'AI service temporarily unavailable';
      } else if (error.response?.status === 502) {
        errorMessage = 'Network connectivity issue';
      }
      
      setError(errorMessage);
      toast.error(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const checkServiceStatus = async () => {
    try {
      const response = await axios.get('/api/ai-insights/status');
      setServiceStatus(response.data);
    } catch (error) {
      console.error('Failed to check AI service status:', error);
    }
  };

  const handleRefresh = () => {
    fetchAIInsights();
  };

  const handleForceRefresh = async () => {
    try {
      setLoading(true);
      setError(null);
      
      const response = await axios.post('/api/ai-insights/refresh');
      setInsights(response.data);
      
      if (response.data.refreshed) {
        toast.success('AI insights refreshed with latest data');
      }
      
      if (response.data.fallback) {
        toast.info('Using fallback insights - AI service unavailable');
      }
    } catch (error) {
      console.error('Failed to force refresh AI insights:', error);
      
      let errorMessage = 'Failed to refresh AI insights';
      if (error.response?.status === 503) {
        errorMessage = error.response.data.message || 'AI service temporarily unavailable';
      } else if (error.response?.status === 502) {
        errorMessage = 'Network connectivity issue';
      }
      
      setError(errorMessage);
      toast.error(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const clearCache = async () => {
    try {
      await axios.delete('/api/ai-insights/cache');
      toast.success('Cache cleared - refreshing insights...');
      fetchAIInsights();
    } catch (error) {
      toast.error('Failed to clear cache');
    }
  };

  if (!user?.monthlySalary || user.monthlySalary <= 0) {
    return null; // Don't show if user hasn't completed onboarding
  }

  return (
    <div className="ai-insights-overlay">
      <div className="ai-insights-modal">
        <div className="ai-insights-header">
          <div className="header-left">
            <div className="header-icon">
              <FiZap size={24} />
            </div>
            <div>
              <h2 className="ai-insights-title">AI Financial Insights</h2>
              <p className="ai-insights-subtitle">
                Powered by Google Gemini • Educational guidance only
              </p>
            </div>
          </div>
          <div className="header-right">
            {serviceStatus && (
              <div className={`service-status ${serviceStatus.available ? 'online' : 'offline'}`}>
                {serviceStatus.available ? <FiWifi size={16} /> : <FiWifiOff size={16} />}
                <span>{serviceStatus.available ? 'AI Online' : 'AI Offline'}</span>
              </div>
            )}
            <button className="refresh-btn" onClick={handleRefresh} disabled={loading} title="Refresh insights">
              <FiRefreshCw size={16} className={loading ? 'spinning' : ''} />
            </button>
            <button className="refresh-btn" onClick={handleForceRefresh} disabled={loading} title="Force refresh (clears cache)">
              <FiZap size={16} />
            </button>
            <button className="close-btn" onClick={onClose}>
              <FiX size={20} />
            </button>
          </div>
        </div>

        <div className="ai-insights-content">
          {loading && (
            <div className="loading-state">
              <div className="loading-spinner">
                <FiZap size={32} className="spinning" />
              </div>
              <p>Analyzing your financial behavior...</p>
            </div>
          )}

          {error && (
            <div className="error-state">
              <div className="error-icon">
                <FiAlertTriangle size={32} />
              </div>
              <h3>AI Insights Unavailable</h3>
              <p>{error}</p>
              <button className="retry-btn" onClick={handleRefresh}>
                Try Again
              </button>
            </div>
          )}

          {insights && !loading && (
            <>
              {/* Key Insight Banner */}
              <div className="key-insight-banner">
                <div className="insight-icon">
                  <FiEye size={20} />
                </div>
                <div className="insight-content">
                  <h3>Key Insight</h3>
                  <p>{insights.insights.keyInsight}</p>
                </div>
              </div>

              {/* Insights Grid */}
              <div className="insights-grid">
                {/* Behavior Analysis */}
                <div className="insight-card behavior">
                  <div className="card-header">
                    <div className="card-icon">
                      <FiTrendingUp size={20} />
                    </div>
                    <h4>Spending Behavior</h4>
                  </div>
                  <p className="insight-text">{insights.insights.behaviorAnalysis}</p>
                </div>

                {/* Risk Awareness */}
                <div className="insight-card risk">
                  <div className="card-header">
                    <div className="card-icon">
                      <FiAlertTriangle size={20} />
                    </div>
                    <h4>Risk Awareness</h4>
                  </div>
                  <p className="insight-text">{insights.insights.riskAwareness}</p>
                </div>

                {/* Savings Habits */}
                <div className="insight-card savings">
                  <div className="card-header">
                    <div className="card-icon">
                      <FiTrendingUp size={20} />
                    </div>
                    <h4>Savings Habits</h4>
                  </div>
                  <p className="insight-text">{insights.insights.savingsHabits}</p>
                </div>

                {/* Investment Education */}
                <div className="insight-card education">
                  <div className="card-header">
                    <div className="card-icon">
                      <FiBookOpen size={20} />
                    </div>
                    <h4>Investment Education</h4>
                  </div>
                  <p className="insight-text">{insights.insights.investmentEducation}</p>
                </div>
              </div>

              {/* Data Summary */}
              <div className="data-summary">
                <h4>Analysis Based On:</h4>
                <div className="summary-grid">
                  <div className="summary-item">
                    <span className="summary-label">Current Month:</span>
                    <span className="summary-value">{insights.transactionData?.current_month_count || 0} transactions</span>
                  </div>
                  <div className="summary-item">
                    <span className="summary-label">Previous Month:</span>
                    <span className="summary-value">{insights.transactionData?.previous_month_count || 0} transactions</span>
                  </div>
                  <div className="summary-item">
                    <span className="summary-label">Total Savings:</span>
                    <span className="summary-value">₹{insights.transactionData?.total_savings?.toFixed(2) || '0.00'}</span>
                  </div>
                  <div className="summary-item">
                    <span className="summary-label">Confidence Level:</span>
                    <span className={`summary-value confidence-${insights.insights.confidenceLevel?.toLowerCase()}`}>
                      {insights.insights.confidenceLevel || 'Medium'}
                    </span>
                  </div>
                </div>
                
                {(insights.transactionData?.current_month_count + insights.transactionData?.previous_month_count) < 5 && (
                  <div className="data-warning">
                    <FiAlertTriangle size={16} />
                    <span>More transactions needed for better insights. Keep using SmartKharch!</span>
                  </div>
                )}
              </div>

              {/* Disclaimer */}
              <div className="ai-disclaimer">
                <div className="disclaimer-icon">
                  <FiInfo size={16} />
                </div>
                <p>
                  <strong>Important:</strong> {insights.insights.disclaimer}
                  Always consult with qualified financial advisors for investment decisions.
                </p>
              </div>

              {/* Debug Info (only in development) */}
              {process.env.NODE_ENV === 'development' && (
                <div className="debug-info">
                  <details>
                    <summary>Debug Information</summary>
                    <div className="debug-content">
                      <p><strong>Generated:</strong> {insights.generatedAt}</p>
                      <p><strong>Cached:</strong> {insights.cached ? 'Yes' : 'No'}</p>
                      <p><strong>Fallback:</strong> {insights.insights.fallback ? 'Yes' : 'No'}</p>
                      <button onClick={clearCache} className="clear-cache-btn">
                        Clear Cache
                      </button>
                    </div>
                  </details>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default AIInsights;