import React, { useState, useRef, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { 
  FiHome, 
  FiCreditCard, 
  FiBarChart2, 
  FiHelpCircle, 
  FiTarget,
  FiUser,
  FiSun,
  FiMoon,
  FiLogOut,
  FiMenu,
  FiX,
  FiDollarSign,
  FiSettings,
  FiLock,
  FiZap,
  FiTrendingUp
} from 'react-icons/fi';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import './TopNavbar.css';

const TopNavbar = () => {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();
  const [showProfileDropdown, setShowProfileDropdown] = useState(false);
  const [showMobileMenu, setShowMobileMenu] = useState(false);
  const [showTooltip, setShowTooltip] = useState(false);
  const profileRef = useRef(null);
  const tooltipRef = useRef(null);

  const hasMonthlyIncome = user?.monthlySalary > 0;

  // Navigation items configuration
  const navItems = [
    {
      name: 'Home',
      path: '/dashboard',
      icon: FiHome,
      enabled: true
    },
    {
      name: 'Transactions',
      path: '/transactions',
      icon: FiCreditCard,
      enabled: hasMonthlyIncome,
      tooltip: !hasMonthlyIncome ? 'Set monthly income to unlock transactions' : null
    },
    {
      name: 'Analytics',
      path: '/analytics',
      icon: FiBarChart2,
      enabled: hasMonthlyIncome,
      tooltip: !hasMonthlyIncome ? 'Set monthly income to unlock analytics' : null
    },
    {
      name: 'Monthly Compare',
      path: '/monthly-comparison',
      icon: FiTrendingUp,
      enabled: hasMonthlyIncome,
      tooltip: !hasMonthlyIncome ? 'Set monthly income to unlock monthly comparison' : null
    },
    {
      name: 'AI Guidance',
      path: '/ai-guidance',
      icon: FiZap,
      enabled: hasMonthlyIncome,
      tooltip: !hasMonthlyIncome ? 'Set monthly income to unlock AI guidance' : null
    },
    {
      name: 'Budget',
      path: '/budget',
      icon: FiTarget,
      enabled: hasMonthlyIncome,
      tooltip: !hasMonthlyIncome ? 'Set monthly income to unlock budgeting features' : null
    },
    {
      name: 'How App Works',
      path: '/how-it-works',
      icon: FiHelpCircle,
      enabled: true
    }
  ];

  // Close dropdowns when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (profileRef.current && !profileRef.current.contains(event.target)) {
        setShowProfileDropdown(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Close mobile menu on route change
  useEffect(() => {
    setShowMobileMenu(false);
  }, [location.pathname]);

  const isActiveRoute = (path) => {
    if (path === '/budget') {
      return location.pathname === '/budget' || location.pathname === '/budget-planning';
    }
    if (path === '/dashboard') {
      return location.pathname === '/dashboard' || location.pathname === '/';
    }
    return location.pathname === path;
  };

  const handleNavClick = (item, e) => {
    if (!item.enabled) {
      e.preventDefault();
      // Show tooltip for disabled items
      return;
    }
  };

  const handleProfileClick = () => {
    setShowProfileDropdown(!showProfileDropdown);
  };

  const handleEditIncome = () => {
    setShowProfileDropdown(false);
    navigate('/settings', { state: { focusIncome: true } });
  };

  const handleLogout = () => {
    setShowProfileDropdown(false);
    logout();
    navigate('/login');
  };

  const handleLogoHover = () => {
    setShowTooltip(true);
  };

  const handleLogoLeave = () => {
    setShowTooltip(false);
  };

  return (
    <nav className="top-navbar">
      <div className="navbar-container">
        {/* Left Section - Logo */}
        <div className="navbar-left">
          <Link 
            to="/dashboard" 
            className="navbar-logo"
            onMouseEnter={handleLogoHover}
            onMouseLeave={handleLogoLeave}
          >
            <div className="logo-icon">
              <img src="/logo-icon.svg" alt="SmartKharch" width="24" height="24" />
            </div>
            <span className="logo-text">SmartKharch</span>
            
            {/* Tooltip */}
            {showTooltip && (
              <div className="logo-tooltip" ref={tooltipRef}>
                "Pehle pata chale, baad mein problem nahi"
              </div>
            )}
          </Link>
        </div>

        {/* Center Section - Navigation Links (Desktop) */}
        <div className="navbar-center">
          <div className="nav-links">
            {navItems.map((item) => (
              <div key={item.name} className="nav-item-wrapper">
                <Link
                  to={item.path}
                  className={`nav-link ${isActiveRoute(item.path) ? 'active' : ''} ${!item.enabled ? 'disabled' : ''}`}
                  onClick={(e) => handleNavClick(item, e)}
                  title={item.tooltip || item.name}
                  data-tooltip={item.name}
                >
                  <item.icon size={18} />
                  <span>{item.name}</span>
                  {!item.enabled && <FiLock size={14} className="lock-icon" />}
                </Link>
                
                {/* Tooltip for disabled items */}
                {!item.enabled && item.tooltip && (
                  <div className="nav-tooltip">
                    {item.tooltip}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Right Section - Profile & Controls */}
        <div className="navbar-right">
          {/* Theme Toggle */}
          <button
            className="theme-toggle"
            onClick={toggleTheme}
            aria-label="Toggle theme"
          >
            {theme === 'dark' ? <FiSun size={20} /> : <FiMoon size={20} />}
          </button>

          {/* Profile Dropdown */}
          <div className="profile-section" ref={profileRef}>
            <button
              className="profile-button"
              onClick={handleProfileClick}
              aria-label="Profile menu"
              title="Click to open profile menu"
            >
              <div className="profile-avatar">
                {user?.avatarUrl ? (
                  <img src={user.avatarUrl} alt="Profile" />
                ) : (
                  <FiUser size={20} />
                )}
              </div>
              <div className="profile-info">
                <span className="profile-name">
                  {user?.name || user?.email?.split('@')[0] || 'User'}
                </span>
                <span className="profile-email">{user?.email}</span>
              </div>
              <div className="profile-dropdown-indicator">
                <svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor">
                  <path d="M6 8L2 4h8L6 8z"/>
                </svg>
              </div>
            </button>

            {/* Profile Dropdown Menu */}
            {showProfileDropdown && (
              <div className="profile-dropdown">
                <div className="dropdown-header">
                  <div className="user-info">
                    <div className="user-name">{user?.name || 'User'}</div>
                    <div className="user-email">{user?.email}</div>
                    <div className="user-income">
                      {hasMonthlyIncome ? (
                        <span className="income-set">
                          <FiDollarSign size={14} />
                          ₹{user.monthlySalary?.toLocaleString('en-IN')}
                        </span>
                      ) : (
                        <span className="income-not-set">
                          <FiLock size={14} />
                          Income not set
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                
                <div className="dropdown-divider" />
                
                <div className="dropdown-menu">
                  <button
                    className="dropdown-item"
                    onClick={() => {
                      setShowProfileDropdown(false);
                      navigate('/settings');
                    }}
                  >
                    <FiSettings size={16} />
                    View Profile
                  </button>
                  
                  <button
                    className="dropdown-item"
                    onClick={handleEditIncome}
                  >
                    <FiDollarSign size={16} />
                    Edit Monthly Income
                  </button>
                  
                  <div className="dropdown-divider" />
                  
                  <button
                    className="dropdown-item logout"
                    onClick={handleLogout}
                  >
                    <FiLogOut size={16} />
                    Logout
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Mobile Menu Toggle */}
          <button
            className="mobile-menu-toggle"
            onClick={() => setShowMobileMenu(!showMobileMenu)}
            aria-label="Toggle mobile menu"
          >
            {showMobileMenu ? <FiX size={24} /> : <FiMenu size={24} />}
          </button>
        </div>
      </div>

      {/* Mobile Menu */}
      {showMobileMenu && (
        <div className="mobile-menu">
          <div className="mobile-nav-links">
            {navItems.map((item) => (
              <Link
                key={item.name}
                to={item.path}
                className={`mobile-nav-link ${isActiveRoute(item.path) ? 'active' : ''} ${!item.enabled ? 'disabled' : ''}`}
                onClick={(e) => handleNavClick(item, e)}
                title={item.tooltip || item.name}
              >
                <item.icon size={20} />
                <div className="mobile-nav-text">
                  <span className="mobile-nav-name">{item.name}</span>
                  {!item.enabled && item.tooltip && (
                    <span className="mobile-nav-tooltip">{item.tooltip}</span>
                  )}
                </div>
                {!item.enabled && <FiLock size={16} className="lock-icon" />}
              </Link>
            ))}
          </div>
          
          <div className="mobile-menu-divider" />
          
          <div className="mobile-menu-footer">
            <div className="mobile-user-info">
              <div className="mobile-user-name">{user?.name || user?.email}</div>
              <div className="mobile-user-income">
                {hasMonthlyIncome ? (
                  <span>Monthly Income: ₹{user.monthlySalary?.toLocaleString('en-IN')}</span>
                ) : (
                  <span className="income-warning">⚠️ Set monthly income to unlock features</span>
                )}
              </div>
            </div>
            
            <div className="mobile-menu-actions">
              <button
                className="mobile-action-btn"
                onClick={() => {
                  setShowMobileMenu(false);
                  navigate('/settings');
                }}
              >
                <FiSettings size={16} />
                Settings
              </button>
              <button
                className="mobile-action-btn logout"
                onClick={() => {
                  setShowMobileMenu(false);
                  handleLogout();
                }}
              >
                <FiLogOut size={16} />
                Logout
              </button>
            </div>
          </div>
        </div>
      )}
    </nav>
  );
};

export default TopNavbar;