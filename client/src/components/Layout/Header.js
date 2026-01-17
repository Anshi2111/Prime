import React from 'react';
import { FiMenu, FiUser } from 'react-icons/fi';
import { useAuth } from '../../contexts/AuthContext';
import './Header.css';

const Header = ({ onMenuClick }) => {
  const { user } = useAuth();

  return (
    <header className="header">
      <div className="header-content">
        <div className="header-left">
          <button 
            className="menu-button md:hidden"
            onClick={onMenuClick}
            aria-label="Open menu"
          >
            <FiMenu size={24} />
          </button>
          
          <div className="logo">
            <span className="logo-text">SmartKarch</span>
          </div>
        </div>

        <div className="header-right">
          <div className="user-info">
            <div className="user-avatar">
              <FiUser size={20} />
            </div>
            <span className="user-email hidden md:block">
              {user?.email}
            </span>
          </div>
        </div>
      </div>
    </header>
  );
};

export default Header;