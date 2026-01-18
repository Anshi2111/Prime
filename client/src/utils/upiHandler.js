/**
 * Safe UPI Intent Handler for Web Browsers
 * Handles UPI deep links with proper fallbacks and user interaction requirements
 */

export const createUpiIntent = (paymentData) => {
  const {
    pa, // UPI ID
    pn, // Payee name
    am, // Amount
    cu = 'INR', // Currency
    tn, // Transaction note
    tr, // Transaction reference
    url // Optional callback URL
  } = paymentData;

  const params = new URLSearchParams();
  if (pa) params.append('pa', pa);
  if (pn) params.append('pn', pn);
  if (am) params.append('am', am);
  if (cu) params.append('cu', cu);
  if (tn) params.append('tn', tn);
  if (tr) params.append('tr', tr);
  if (url) params.append('url', url);

  return `upi://pay?${params.toString()}`;
};

export const detectMobileDevice = () => {
  return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
};

export const detectUpiApps = () => {
  const userAgent = navigator.userAgent.toLowerCase();
  const detectedApps = [];

  // Common UPI apps detection patterns
  const appPatterns = {
    'Google Pay': /googlepay|gpay/,
    'PhonePe': /phonepe/,
    'Paytm': /paytm/,
    'BHIM': /bhim/,
    'Amazon Pay': /amazonpay/
  };

  Object.entries(appPatterns).forEach(([appName, pattern]) => {
    if (pattern.test(userAgent)) {
      detectedApps.push(appName);
    }
  });

  return detectedApps;
};

export const handleUpiPayment = async (paymentData, selectedApp = 'upi') => {
  return new Promise((resolve, reject) => {
    try {
      const isMobile = detectMobileDevice();
      const upiIntent = createUpiIntent(paymentData);
      
      // App-specific intent schemes
      const appSchemes = {
        'Google Pay': `gpay://upi/pay?${new URLSearchParams(paymentData).toString()}`,
        'PhonePe': `phonepe://pay?${new URLSearchParams(paymentData).toString()}`,
        'Paytm': `paytmmp://pay?${new URLSearchParams(paymentData).toString()}`,
        'BHIM': `bhim://pay?${new URLSearchParams(paymentData).toString()}`,
        'upi': upiIntent
      };

      const intentUrl = appSchemes[selectedApp] || upiIntent;

      if (!isMobile) {
        // Desktop fallback - show QR code or manual instructions
        resolve({
          success: false,
          requiresManualAction: true,
          message: 'UPI payments are not supported on desktop browsers. Please use a mobile device or scan the QR code.',
          qrData: upiIntent
        });
        return;
      }

      // Create a hidden iframe for intent handling
      const iframe = document.createElement('iframe');
      iframe.style.display = 'none';
      iframe.src = intentUrl;
      
      let timeoutId;
      let resolved = false;

      const cleanup = () => {
        if (timeoutId) clearTimeout(timeoutId);
        if (iframe.parentNode) {
          iframe.parentNode.removeChild(iframe);
        }
      };

      // Timeout handler
      timeoutId = setTimeout(() => {
        if (!resolved) {
          resolved = true;
          cleanup();
          resolve({
            success: false,
            requiresManualAction: true,
            message: `${selectedApp} app not found. Please install the app or try another UPI app.`,
            fallbackUrl: intentUrl
          });
        }
      }, 3000);

      // Success handler (app opened)
      const handleVisibilityChange = () => {
        if (document.hidden && !resolved) {
          resolved = true;
          cleanup();
          document.removeEventListener('visibilitychange', handleVisibilityChange);
          resolve({
            success: true,
            message: `Redirected to ${selectedApp}. Please complete the payment and return to confirm.`
          });
        }
      };

      // Listen for page visibility change (indicates app switch)
      document.addEventListener('visibilitychange', handleVisibilityChange);

      // Append iframe to trigger intent
      document.body.appendChild(iframe);

      // Fallback for browsers that don't support visibilitychange
      setTimeout(() => {
        if (!resolved) {
          resolved = true;
          cleanup();
          document.removeEventListener('visibilitychange', handleVisibilityChange);
          resolve({
            success: true,
            message: `Intent sent to ${selectedApp}. Please complete the payment and return to confirm.`,
            requiresConfirmation: true
          });
        }
      }, 1500);

    } catch (error) {
      console.error('UPI payment error:', error);
      reject({
        success: false,
        error: 'Failed to initiate UPI payment',
        details: error.message
      });
    }
  });
};

export const showUpiInstructions = (paymentData) => {
  const { am, pn, tn } = paymentData;
  
  return {
    title: 'Complete UPI Payment',
    instructions: [
      'Open any UPI app on your phone (Google Pay, PhonePe, Paytm, etc.)',
      `Send ₹${am} to ${pn}`,
      `Add note: ${tn}`,
      'Complete the payment',
      'Return here and click "I have completed the payment"'
    ],
    amount: am,
    payeeName: pn,
    note: tn
  };
};

// User-triggered UPI payment function
export const initiateUpiPayment = (paymentData, selectedApp, onSuccess, onError) => {
  // This function should only be called from user interaction (click handler)
  if (!paymentData || !paymentData.am || !paymentData.pa) {
    onError('Invalid payment data');
    return;
  }

  handleUpiPayment(paymentData, selectedApp)
    .then(result => {
      if (result.success) {
        onSuccess(result);
      } else if (result.requiresManualAction) {
        // Show manual instructions or QR code
        onError(result.message, result);
      } else {
        onError(result.message || 'Payment initiation failed');
      }
    })
    .catch(error => {
      onError(error.error || 'Payment failed', error);
    });
};