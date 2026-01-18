import { useState, useEffect, useCallback } from 'react';
import { 
  LineChart, 
  Line, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  Legend, 
  ResponsiveContainer,
  BarChart,
  Bar
} from 'recharts';
import { 
  FiTrendingUp, 
  FiTrendingDown, 
  FiMinus, 
  FiCalendar,
  FiRefreshCw,
  FiZap,
  FiAlertCircle,
  FiBarChart2
} from 'react-icons/fi';
import axios from '../../utils/axiosConfig';
import { toast } from 'react-toastify';
import { format } from 'date-fns';
import './MonthlyComparison.css';

const MonthlyComparison = () => {
  const [comparisonData, setComparisonData] = useState(null);
  const [aiInsights, setAiInsights] = useState(null);
  const [loading, setLoading] = useState(true);
  const [aiLoading, setAiLoading] = useState(false);
  const [selectedMonth, setSelectedMonth] = useState(format(new Date(), 'yyyy-MM'));
  const [chartType, setChartType] = useState('line');
  const [error, setError] = useState(null);

  // Fetch AI insights
  const fetchAIInsights = useCallback(async (aiSummary) => {
    if (aiLoading) return; // Prevent multiple simultaneous requests
    
    setAiLoading(true);
    
    try {
      const response = await axios.post('/api/monthly-comparison/insights', {
        aiSummary
      });
      
      if (response.data.success) {
        setAiInsights(response.data.insights);
      } else {
        throw new Error(response.data.error || 'Failed to generate insights');
      }
    } catch (error) {
      console.error('Error fetching AI insights:', error);
      // Don't show error toast for AI insights - it's optional
      setAiInsights({
        overview: 'AI insights are temporarily unavailable.',
        whatChanged: 'Please check your spending data manually.',
        nextSteps: 'Continue monitoring your spending patterns.',
        disclaimer: 'AI insights are currently unavailable.'
      });
    } finally {
      setAiLoading(false);
    }
  }, [aiLoading]);

  // Fetch comparison data
  const fetchComparisonData = useCallback(async (month = null) => {
    setLoading(true);
    setError(null);
    
    try {
      const params = month ? { month } : {};
      const response = await axios.get('/api/monthly-comparison', { params });
      
      if (response.data.success) {
        setComparisonData(response.data.data);
        
        // Auto-fetch AI insights if data is available
        if (response.data.data.aiSummary) {
          fetchAIInsights(response.data.data.aiSummary);
        }
      } else {
        throw new Error(response.data.error || 'Failed to fetch comparison data');
      }
    } catch (error) {
      console.error('Error fetching comparison data:', error);
      setError(error.response?.data?.error || 'Failed to load comparison data');
      toast.error('Failed to load monthly comparison');
    } finally {
      setLoading(false);
    }
  }, [fetchAIInsights]);

  // Load data on component mount and when month changes
  useEffect(() => {
    fetchComparisonData(selectedMonth);
  }, [selectedMonth, fetchComparisonData]);

  // Handle month change
  const handleMonthChange = (e) => {
    const newMonth = e.target.value;
    setSelectedMonth(newMonth);
    setAiInsights(null); // Clear previous insights
  };

  // Refresh data
  const handleRefresh = () => {
    setAiInsights(null);
    fetchComparisonData(selectedMonth);
  };

  // Format chart data for display
  const formatChartData = (chartData) => {
    if (!chartData || !chartData.labels) return [];
    
    return chartData.labels.map((label, index) => ({
      day: label,
      current: chartData.datasets[0]?.data[index] || 0,
      previous: chartData.datasets[1]?.data[index] || 0
    }));
  };

  // Get trend icon and color
  const getTrendDisplay = (summary) => {
    if (!summary) return { icon: FiMinus, color: 'text-gray-500', text: 'No data' };
    
    const change = summary.percentageChange;
    if (Math.abs(change) < 5) {
      return { icon: FiMinus, color: 'text-blue-500', text: 'Stable' };
    } else if (change > 0) {
      return { icon: FiTrendingUp, color: 'text-red-500', text: `+${change.toFixed(1)}%` };
    } else {
      return { icon: FiTrendingDown, color: 'text-green-500', text: `${change.toFixed(1)}%` };
    }
  };

  if (loading) {
    return (
      <div className="monthly-comparison-loading">
        <div className="loading-spinner">
          <FiRefreshCw className="animate-spin" size={24} />
        </div>
        <p>Loading monthly comparison...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="monthly-comparison-error">
        <FiAlertCircle size={48} />
        <h3>Unable to Load Comparison</h3>
        <p>{error}</p>
        <button onClick={handleRefresh} className="btn btn-primary">
          <FiRefreshCw size={16} />
          Try Again
        </button>
      </div>
    );
  }

  const chartData = formatChartData(comparisonData?.chartData);
  const summary = comparisonData?.summary;
  const metadata = comparisonData?.metadata;
  const trendDisplay = getTrendDisplay(summary);

  return (
    <div className="monthly-comparison">
      <div className="comparison-header">
        <div className="header-content">
          <h1 className="page-title">
            <FiBarChart2 size={28} />
            Month-over-Month Comparison
          </h1>
          <p className="page-subtitle">
            Compare your spending patterns across months
          </p>
        </div>
        
        <div className="header-controls">
          <div className="month-selector">
            <FiCalendar size={16} />
            <select 
              value={selectedMonth} 
              onChange={handleMonthChange}
              className="month-select"
            >
              {/* Generate last 12 months */}
              {Array.from({ length: 12 }, (_, i) => {
                const date = new Date();
                date.setMonth(date.getMonth() - i);
                const value = format(date, 'yyyy-MM');
                const label = format(date, 'MMMM yyyy');
                return (
                  <option key={value} value={value}>
                    {label}
                  </option>
                );
              })}
            </select>
          </div>
          
          <button onClick={handleRefresh} className="btn btn-secondary">
            <FiRefreshCw size={16} />
            Refresh
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="comparison-summary">
        <div className="summary-card">
          <div className="card-header">
            <h3>Current Month</h3>
            <span className="month-label">{metadata?.currentMonth}</span>
          </div>
          <div className="card-value">
            ₹{summary?.currentTotal?.toFixed(2) || '0.00'}
          </div>
          <div className="card-meta">
            {summary?.currentTransactionCount || 0} transactions
          </div>
        </div>

        <div className="summary-card">
          <div className="card-header">
            <h3>Previous Month</h3>
            <span className="month-label">{metadata?.previousMonth}</span>
            {metadata?.isDefaultData && (
              <span className="sample-data-badge">Sample Data</span>
            )}
          </div>
          <div className="card-value">
            ₹{summary?.previousTotal?.toFixed(2) || '0.00'}
          </div>
          <div className="card-meta">
            {summary?.previousTransactionCount || 0} transactions
            {metadata?.isDefaultData && <span className="sample-indicator"> (simulated)</span>}
          </div>
        </div>

        <div className="summary-card trend-card">
          <div className="card-header">
            <h3>Change</h3>
            <trendDisplay.icon className={trendDisplay.color} size={20} />
          </div>
          <div className={`card-value ${trendDisplay.color}`}>
            {trendDisplay.text}
          </div>
          <div className="card-meta">
            ₹{Math.abs(summary?.absoluteChange || 0).toFixed(2)} difference
          </div>
        </div>
      </div>

      {/* Default Data Notice */}
      {metadata?.isDefaultData && (
        <div className="default-data-notice">
          <FiAlertCircle size={16} />
          <div className="notice-content">
            <strong>Sample Data Notice:</strong> Previous month data is simulated for comparison purposes since no actual data was found. 
            The comparison shows sample spending patterns based on your current categories.
          </div>
        </div>
      )}

      {/* Chart Section */}
      <div className="chart-section">
        <div className="chart-header">
          <h2>Daily Spending Comparison</h2>
          <div className="chart-controls">
            <button
              className={`chart-type-btn ${chartType === 'line' ? 'active' : ''}`}
              onClick={() => setChartType('line')}
            >
              Line Chart
            </button>
            <button
              className={`chart-type-btn ${chartType === 'bar' ? 'active' : ''}`}
              onClick={() => setChartType('bar')}
            >
              Bar Chart
            </button>
          </div>
        </div>

        <div className="chart-container">
          <ResponsiveContainer width="100%" height="100%">
            {chartType === 'line' ? (
              <LineChart data={chartData} margin={{ top: 20, right: 30, left: 20, bottom: 20 }}>
                <defs>
                  <linearGradient id="currentGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10B981" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="#10B981" stopOpacity={0.05}/>
                  </linearGradient>
                  <linearGradient id="previousGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6366F1" stopOpacity={0.2}/>
                    <stop offset="95%" stopColor="#6366F1" stopOpacity={0.05}/>
                  </linearGradient>
                  <filter id="glow">
                    <feGaussianBlur stdDeviation="3" result="coloredBlur"/>
                    <feMerge> 
                      <feMergeNode in="coloredBlur"/>
                      <feMergeNode in="SourceGraphic"/>
                    </feMerge>
                  </filter>
                </defs>
                <CartesianGrid 
                  strokeDasharray="2 4" 
                  stroke="var(--border-color)" 
                  strokeOpacity={0.3}
                  horizontal={true}
                  vertical={false}
                />
                <XAxis 
                  dataKey="day" 
                  stroke="var(--text-secondary)"
                  fontSize={11}
                  tickLine={false}
                  axisLine={{ stroke: 'var(--border-color)', strokeWidth: 1 }}
                  tick={{ fill: 'var(--text-secondary)' }}
                />
                <YAxis 
                  stroke="var(--text-secondary)"
                  fontSize={11}
                  tickLine={false}
                  axisLine={{ stroke: 'var(--border-color)', strokeWidth: 1 }}
                  tick={{ fill: 'var(--text-secondary)' }}
                  tickFormatter={(value) => `₹${value}`}
                />
                <Tooltip 
                  contentStyle={{
                    backgroundColor: 'var(--card-bg)',
                    border: '2px solid var(--primary-color)',
                    borderRadius: '12px',
                    boxShadow: '0 10px 25px rgba(0,0,0,0.15)',
                    padding: '12px 16px',
                    fontSize: '13px'
                  }}
                  labelStyle={{ color: 'var(--text-primary)', fontWeight: '600', marginBottom: '4px' }}
                  formatter={(value, name) => [
                    <span style={{ color: name === metadata?.currentMonth ? '#10B981' : '#6366F1', fontWeight: '600' }}>
                      ₹{value.toFixed(2)}
                    </span>, 
                    name
                  ]}
                  cursor={{ stroke: 'var(--primary-color)', strokeWidth: 1, strokeDasharray: '3 3' }}
                />
                <Legend 
                  wrapperStyle={{ paddingTop: '20px' }}
                  iconType="circle"
                />
                <Line
                  type="monotone"
                  dataKey="current"
                  stroke="#10B981"
                  strokeWidth={4}
                  dot={{ 
                    fill: '#10B981', 
                    strokeWidth: 3, 
                    r: 5,
                    stroke: '#ffffff',
                    filter: 'url(#glow)'
                  }}
                  activeDot={{ 
                    r: 7, 
                    fill: '#10B981',
                    stroke: '#ffffff',
                    strokeWidth: 3,
                    filter: 'url(#glow)'
                  }}
                  name={metadata?.currentMonth}
                  fill="url(#currentGradient)"
                />
                <Line
                  type="monotone"
                  dataKey="previous"
                  stroke="#6366F1"
                  strokeWidth={3}
                  strokeDasharray="8 4"
                  dot={{ 
                    fill: '#6366F1', 
                    strokeWidth: 2, 
                    r: 4,
                    stroke: '#ffffff'
                  }}
                  activeDot={{ 
                    r: 6, 
                    fill: '#6366F1',
                    stroke: '#ffffff',
                    strokeWidth: 2
                  }}
                  name={metadata?.previousMonth}
                  fill="url(#previousGradient)"
                />
              </LineChart>
            ) : (
              <BarChart data={chartData} margin={{ top: 20, right: 30, left: 20, bottom: 20 }}>
                <defs>
                  <linearGradient id="currentBarGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#10B981" stopOpacity={1}/>
                    <stop offset="100%" stopColor="#059669" stopOpacity={0.8}/>
                  </linearGradient>
                  <linearGradient id="previousBarGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#6366F1" stopOpacity={1}/>
                    <stop offset="100%" stopColor="#4F46E5" stopOpacity={0.8}/>
                  </linearGradient>
                  <filter id="barShadow">
                    <feDropShadow dx="0" dy="2" stdDeviation="2" floodOpacity="0.2"/>
                  </filter>
                </defs>
                <CartesianGrid 
                  strokeDasharray="2 4" 
                  stroke="var(--border-color)" 
                  strokeOpacity={0.3}
                  horizontal={true}
                  vertical={false}
                />
                <XAxis 
                  dataKey="day" 
                  stroke="var(--text-secondary)"
                  fontSize={11}
                  tickLine={false}
                  axisLine={{ stroke: 'var(--border-color)', strokeWidth: 1 }}
                  tick={{ fill: 'var(--text-secondary)' }}
                />
                <YAxis 
                  stroke="var(--text-secondary)"
                  fontSize={11}
                  tickLine={false}
                  axisLine={{ stroke: 'var(--border-color)', strokeWidth: 1 }}
                  tick={{ fill: 'var(--text-secondary)' }}
                  tickFormatter={(value) => `₹${value}`}
                />
                <Tooltip 
                  contentStyle={{
                    backgroundColor: 'var(--card-bg)',
                    border: '2px solid var(--primary-color)',
                    borderRadius: '12px',
                    boxShadow: '0 10px 25px rgba(0,0,0,0.15)',
                    padding: '12px 16px',
                    fontSize: '13px'
                  }}
                  labelStyle={{ color: 'var(--text-primary)', fontWeight: '600', marginBottom: '4px' }}
                  formatter={(value, name) => [
                    <span style={{ color: name === metadata?.currentMonth ? '#10B981' : '#6366F1', fontWeight: '600' }}>
                      ₹{value.toFixed(2)}
                    </span>, 
                    name
                  ]}
                  cursor={{ fill: 'rgba(99, 102, 241, 0.1)' }}
                />
                <Legend 
                  wrapperStyle={{ paddingTop: '20px' }}
                  iconType="rect"
                />
                <Bar
                  dataKey="current"
                  fill="url(#currentBarGradient)"
                  name={metadata?.currentMonth}
                  radius={[4, 4, 0, 0]}
                  filter="url(#barShadow)"
                />
                <Bar
                  dataKey="previous"
                  fill="url(#previousBarGradient)"
                  name={metadata?.previousMonth}
                  radius={[4, 4, 0, 0]}
                  filter="url(#barShadow)"
                />
              </BarChart>
            )}
          </ResponsiveContainer>
        </div>
      </div>

      {/* AI Insights Section */}
      <div className="ai-insights-section">
        <div className="insights-header">
          <h2>
            <FiZap size={20} />
            AI Insights
          </h2>
          {aiLoading && (
            <div className="ai-loading">
              <FiRefreshCw className="animate-spin" size={16} />
              Generating insights...
            </div>
          )}
        </div>

        {aiInsights ? (
          <div className="insights-content">
            <div className="insight-section">
              <h3>Month-over-Month Overview</h3>
              <p>{aiInsights.overview}</p>
            </div>

            <div className="insight-section">
              <h3>What Changed & Why</h3>
              <p>{aiInsights.whatChanged}</p>
            </div>

            <div className="insight-section">
              <h3>What You Can Do Next</h3>
              <p>{aiInsights.nextSteps}</p>
            </div>

            <div className="insight-disclaimer">
              <FiAlertCircle size={14} />
              <span>{aiInsights.disclaimer}</span>
            </div>
          </div>
        ) : !aiLoading && (
          <div className="insights-placeholder">
            <p>AI insights will appear here once data is processed.</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default MonthlyComparison;