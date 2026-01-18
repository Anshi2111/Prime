import React, { useState } from 'react';
import { toast } from 'react-toastify';
import { FiMoon, FiSun, FiMonitor, FiUser, FiLock, FiLogOut } from 'react-icons/fi';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import ProfileEditModal from './ProfileEditModal';
import './Settings.css';

const Settings = () => {
  const { user, logout } = useAuth();
  const { theme, changeTheme } = useTheme();
  const [activeSection, setActiveSection] = useState('profile');
  const [showProfileEditModal, setShowProfileEditModal] = useState(false);

  const handleThemeChange = (newTheme) => {
    changeTheme(newTheme);
    toast.success(`Theme changed to ${newTheme}`);
  };

  const handleLogout = () => {
    if (window.confirm('Are you sure you want to logout?')) {
      logout();
    }
  };

  const handleProfileUpdate = (updatedUser) => {
    // The user context is already updated by the modal
    toast.success('Profile updated successfully');
  };

  const themeOptions = [
    {
      value: 'light',
      label: 'Light',
      icon: FiSun,
      description: 'Light theme'
    },
    {
      value: 'dark',
      label: 'Dark',
      icon: FiMoon,
      description: 'Dark theme'
    },
    {
      value: 'system',
      label: 'System',
      icon: FiMonitor,
      description: 'Follow system preference'
    }
  ];

  const sections = [
    {
      id: 'profile',
      label: 'Profile',
      icon: FiUser
    },
    {
      id: 'appearance',
      label: 'Appearance',
      icon: FiMoon
    },
    {
      id: 'security',
      label: 'Security',
      icon: FiLock
    }
  ];

  return (
    <div className="settings-page">
      <div className="settings-header">
        <h1 className="settings-title">Settings</h1>
        <p className="settings-subtitle">
          Manage your account preferences and app settings
        </p>
      </div>

      <div className="settings-content">
        {/* Settings Navigation */}
        <div className="settings-nav">
          {sections.map(section => (
            <button
              key={section.id}
              className={`settings-nav-item ${activeSection === section.id ? 'active' : ''}`}
              onClick={() => setActiveSection(section.id)}
            >
              <section.icon size={20} />
              <span>{section.label}</span>
            </button>
          ))}
        </div>

        {/* Settings Panels */}
        <div className="settings-panels">
          {/* Profile Section */}
          {activeSection === 'profile' && (
            <div className="settings-panel">
              <div className="panel-header">
                <h2 className="panel-title">Profile Information</h2>
                <p className="panel-description">
                  View and manage your account information
                </p>
              </div>

              <div className="settings-group">
                <div className="setting-item">
                  <div className="setting-label">Email Address</div>
                  <div className="setting-value">{user?.email}</div>
                </div>

                <div className="setting-item">
                  <div className="setting-label">Monthly Income</div>
                  <div className="setting-value">₹{user?.monthlySalary?.toFixed(2) || '0.00'}</div>
                </div>

                <div className="setting-item">
                  <div className="setting-label">Account Created</div>
                  <div className="setting-value">January 2026</div>
                </div>
              </div>

              <div className="panel-actions">
                <button 
                  className="btn btn-secondary"
                  onClick={() => setShowProfileEditModal(true)}
                >
                  Edit Profile
                </button>
              </div>
            </div>
          )}

          {/* Appearance Section */}
          {activeSection === 'appearance' && (
            <div className="settings-panel">
              <div className="panel-header">
                <h2 className="panel-title">Appearance</h2>
                <p className="panel-description">
                  Customize how Spendly looks and feels
                </p>
              </div>

              <div className="settings-group">
                <div className="setting-item">
                  <div className="setting-label">Theme</div>
                  <div className="setting-description">
                    Choose your preferred color scheme
                  </div>
                </div>

                <div className="theme-options">
                  {themeOptions.map(option => (
                    <button
                      key={option.value}
                      className={`theme-option ${theme === option.value ? 'active' : ''}`}
                      onClick={() => handleThemeChange(option.value)}
                    >
                      <div className="theme-option-icon">
                        <option.icon size={20} />
                      </div>
                      <div className="theme-option-content">
                        <div className="theme-option-label">{option.label}</div>
                        <div className="theme-option-description">{option.description}</div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Security Section */}
          {activeSection === 'security' && (
            <div className="settings-panel">
              <div className="panel-header">
                <h2 className="panel-title">Security</h2>
                <p className="panel-description">
                  Manage your account security and privacy
                </p>
              </div>

              <div className="settings-group">
                <div className="setting-item">
                  <div className="setting-label">Password</div>
                  <div className="setting-description">
                    Last changed: Never
                  </div>
                  <button className="btn btn-secondary btn-sm">
                    Change Password
                  </button>
                </div>

                <div className="setting-item">
                  <div className="setting-label">Two-Factor Authentication</div>
                  <div className="setting-description">
                    Add an extra layer of security to your account
                  </div>
                  <button className="btn btn-secondary btn-sm">
                    Enable 2FA
                  </button>
                </div>

                <div className="setting-item">
                  <div className="setting-label">Active Sessions</div>
                  <div className="setting-description">
                    Manage devices that are signed in to your account
                  </div>
                  <button className="btn btn-secondary btn-sm">
                    View Sessions
                  </button>
                </div>
              </div>

              <div className="danger-zone">
                <div className="danger-zone-header">
                  <h3 className="danger-zone-title">Danger Zone</h3>
                  <p className="danger-zone-description">
                    These actions cannot be undone
                  </p>
                </div>

                <div className="danger-actions">
                  <button 
                    className="btn btn-danger"
                    onClick={handleLogout}
                  >
                    <FiLogOut size={16} />
                    Sign Out
                  </button>
                  
                  <button className="btn btn-danger">
                    Delete Account
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Profile Edit Modal */}
      {showProfileEditModal && (
        <ProfileEditModal
          onClose={() => setShowProfileEditModal(false)}
          onSuccess={handleProfileUpdate}
        />
      )}
    </div>
  );
};

export default Settings;