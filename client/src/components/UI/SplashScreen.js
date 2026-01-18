import React, { useEffect, useState } from 'react';
import './SplashScreen.css';

const SplashScreen = ({ onComplete }) => {
  const [isVisible, setIsVisible] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => {
      setIsVisible(false);
      setTimeout(() => {
        onComplete();
      }, 500); // Wait for fade out animation
    }, 2500); // Show splash for 2.5 seconds

    return () => clearTimeout(timer);
  }, [onComplete]);

  return (
    <div className={`splash-screen ${!isVisible ? 'fade-out' : ''}`}>
      <div className="splash-content">
        <div className="splash-logo">
          <div className="logo-icon-large">
            <img src="/logo.svg" alt="SmartKharch" width="120" height="90" />
          </div>
        </div>
        
        <div className="splash-tagline">
          <p>"Pehle pata chale, baad mein problem nahi"</p>
        </div>
        
        <div className="splash-loader">
          <div className="loader-bar">
            <div className="loader-progress"></div>
          </div>
        </div>
      </div>
      
      <div className="splash-background">
        <div className="bg-gradient-1"></div>
        <div className="bg-gradient-2"></div>
        <div className="bg-gradient-3"></div>
      </div>
    </div>
  );
};

export default SplashScreen;