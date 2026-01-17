# SmartKharch - Smart Financial Management

*"Pehle frustrate hona hai, phir baad mein problem nahi"*

A production-ready, mobile-first personal finance web application designed specifically for Indian users. SmartKharch helps prevent financial mistakes BEFORE they happen through intelligent budget management and AI-powered guidance.

## 🎯 Core Philosophy

SmartKharch is built on the principle of **proactive financial management** rather than reactive expense tracking. Instead of showing you where your money went after it's spent, we help you make smarter decisions at the moment of spending.

## ✨ Key Features

### 🔐 Secure Authentication
- **Email + Password** registration and login with bcrypt hashing
- **Google OAuth 2.0** integration for seamless sign-up
- **JWT-based sessions** with secure token management
- **Mandatory onboarding** with income setup and Terms & Conditions

### 🏠 Smart Dashboard
- **Real-time financial overview** with key metrics
- **Category-wise spending** visualization
- **Quick Payment** section for instant transactions
- **Monthly progress tracking** and budget utilization

### 💰 Intelligent Budget Planning
- **Percentage-based** or **fixed-amount** category allocation
- **Default categories**: Food, Shopping, Savings, Health, Travel, Extra
- **Custom categories** with personalized names and colors
- **Real-time balance tracking** and overspending prevention
- **Budget recalculation** and refresh functionality

### 💳 Real UPI Payment Integration
- **Genuine UPI intent URLs** for real payments
- **Multi-app support**: Google Pay, PhonePe, Paytm, BHIM
- **User-confirmed payment system** (no auto-deduction)
- **Budget validation** before payment initiation
- **Transaction logging** with category linkage

### 📊 Advanced Analytics
- **Interactive charts** using Recharts library
- **Period toggles**: Weekly, Monthly, Yearly views
- **Spending distribution** pie charts
- **Budget vs Actual** comparison bars
- **Trend analysis** with line graphs
- **Smart insights** with rule-based recommendations

### 🧠 AI Financial Guidance
- **Explainable AI** based on real user data (no hallucinations)
- **Weekly spending caps** with behavioral adjustments
- **Category breakdown**: Needs, Wants, Emergency Buffer
- **Savings trend analysis** with actionable recommendations
- **Behavioral pattern recognition** and spending volatility analysis
- **Transparent calculations** showing how guidance is derived

### 📱 Mobile-First Design
- **Responsive layout** optimized for Indian smartphones
- **Dark theme first** with neon green accents (#354A21)
- **Touch-friendly interface** with smooth animations
- **Hamburger navigation** for mobile devices
- **Modern fintech UI** with glassmorphism effects

### 🔒 Financial Safety & Compliance
- **NO bank account access** - fully compliant with Indian fintech regulations
- **NO UPI PIN collection** - we never ask for banking credentials
- **Manual payment confirmation** - users control all transactions
- **Transparent disclaimers** about payment responsibilities
- **Privacy-first approach** with minimal data collection

## 🛠️ Technology Stack

### Frontend
- **React 18** with modern hooks and context
- **React Router 6** for client-side routing
- **Axios** for API communication with interceptors
- **Recharts** for interactive data visualization
- **React Icons (Feather)** for consistent iconography
- **React Toastify** for user notifications
- **CSS Custom Properties** for theming

### Backend
- **Node.js** with Express.js framework
- **SQLite** database with comprehensive schema
- **bcryptjs** for secure password hashing
- **jsonwebtoken** for JWT authentication
- **Passport.js** with Google OAuth 2.0 strategy
- **express-rate-limit** for API protection
- **helmet** for security headers

### Security & Performance
- **CORS** configuration for cross-origin requests
- **Input validation** and sanitization
- **SQL injection** prevention
- **XSS protection** headers
- **Rate limiting** on all endpoints
- **Error boundary** components for graceful failures

## 🚀 Getting Started

### Prerequisites
- **Node.js** (v16 or higher)
- **npm** or **yarn**
- **Modern web browser** (Chrome, Firefox, Safari, Edge)

### Quick Setup

1. **Clone the repository**
   ```bash
   git clone https://github.com/Anshi2111/Prime.git
   cd Prime
   ```

2. **Install all dependencies**
   ```bash
   npm install
   cd client && npm install
   cd ../server && npm install
   cd ..
   ```

3. **Set up environment variables**
   ```bash
   cp .env.example .env
   cp client/.env.example client/.env
   ```

4. **Configure environment files**
   
   **Root `.env`:**
   ```env
   NODE_ENV=development
   JWT_SECRET=your-super-secret-jwt-key-here
   CLIENT_URL=http://localhost:3000
   ```

   **Client `.env`:**
   ```env
   REACT_APP_API_URL=http://localhost:5000
   REACT_APP_GOOGLE_CLIENT_ID=your-google-client-id
   ```

5. **Create server data directory**
   ```bash
   mkdir -p server/data
   ```

6. **Start development servers**
   ```bash
   # Terminal 1 - Backend
   cd server && npm start
   
   # Terminal 2 - Frontend
   cd client && npm start
   ```

7. **Access the application**
   - **Frontend**: http://localhost:3000
   - **Backend API**: http://localhost:5000

### Google OAuth Setup (Optional)

For Google OAuth integration, follow the [Google OAuth Setup Guide](docs/GOOGLE_OAUTH_SETUP.md).

## 📁 Project Structure

```
SmartKharch/
├── client/                          # React frontend application
│   ├── public/
│   │   ├── index.html              # Main HTML template
│   │   └── manifest.json           # PWA manifest
│   ├── src/
│   │   ├── components/             # React components
│   │   │   ├── Auth/              # Authentication components
│   │   │   ├── Dashboard/         # Dashboard and overview
│   │   │   ├── BudgetPlanning/    # Budget management
│   │   │   ├── Analytics/         # Charts and insights
│   │   │   ├── AIGuidance/        # AI financial guidance
│   │   │   ├── Transactions/      # Transaction history
│   │   │   ├── QuickPayment/      # UPI payment flow
│   │   │   ├── Layout/            # Navigation and layout
│   │   │   ├── Settings/          # User preferences
│   │   │   ├── Legal/             # Terms and Privacy
│   │   │   └── UI/                # Reusable UI components
│   │   ├── contexts/              # React contexts
│   │   │   ├── AuthContext.js     # Authentication state
│   │   │   └── ThemeContext.js    # Theme management
│   │   ├── App.js                 # Main application component
│   │   ├── App.css                # Global styles
│   │   └── index.js               # React entry point
│   └── package.json               # Frontend dependencies
├── server/                         # Node.js backend application
│   ├── config/
│   │   └── passport.js            # Passport.js configuration
│   ├── database/
│   │   └── init.js                # Database initialization
│   ├── middleware/
│   │   └── auth.js                # Authentication middleware
│   ├── routes/                    # API route handlers
│   │   ├── auth.js                # Authentication endpoints
│   │   ├── budget.js              # Budget management
│   │   ├── categories.js          # Category CRUD
│   │   ├── transactions.js        # Transaction history
│   │   ├── payments.js            # Payment processing
│   │   ├── upi.js                 # UPI integration
│   │   ├── analytics.js           # Analytics data
│   │   └── ai-guidance.js         # AI guidance engine
│   ├── data/                      # SQLite database files
│   ├── index.js                   # Server entry point
│   └── package.json               # Backend dependencies
├── docs/                          # Documentation
│   ├── GOOGLE_OAUTH_SETUP.md      # OAuth setup guide
│   ├── PAYMENT_FLOW.md            # Payment integration docs
│   └── SECURITY.md                # Security considerations
├── .env.example                   # Environment template
├── .gitignore                     # Git ignore rules
├── package.json                   # Root package.json
└── README.md                      # This file
```

## 🔧 API Documentation

### Authentication Endpoints
```
POST /api/auth/register          # User registration
POST /api/auth/login             # User login
GET  /api/auth/profile           # Get user profile
GET  /api/auth/google            # Google OAuth initiation
GET  /api/auth/google/callback   # Google OAuth callback
POST /api/auth/google/verify     # Verify Google ID token
```

### Budget & Categories
```
GET    /api/categories           # Get user categories
POST   /api/categories           # Create new category
PUT    /api/categories/:id       # Update category
DELETE /api/categories/:id       # Delete category
GET    /api/budget/summary       # Get budget summary
POST   /api/budget/recalculate   # Recalculate budgets
```

### Payments & Transactions
```
POST /api/upi/initiate           # Initiate UPI payment
POST /api/upi/confirm            # Confirm payment completion
GET  /api/transactions           # Get transaction history
GET  /api/transactions/summary   # Get spending summary
```

### Analytics & AI Guidance
```
GET /api/analytics/overview      # Get analytics data
GET /api/analytics/trends        # Get spending trends
GET /api/ai-guidance/weekly-guidance  # Get AI recommendations
GET /api/ai-guidance/savings-analysis # Get savings analysis
```

## 🎨 Design System

### Color Palette
- **Primary**: #354A21 (Dark Olive Green)
- **Secondary**: #4A5D2A (Medium Olive)
- **Accent**: #6B8E3D (Light Olive)
- **Success**: #22C55E
- **Warning**: #F59E0B
- **Error**: #EF4444
- **Info**: #3B82F6

### Typography
- **Primary Font**: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto
- **Headings**: Bold weights (600-700)
- **Body**: Regular weight (400)
- **Captions**: Light weight (300)

### Spacing Scale
- **xs**: 0.25rem (4px)
- **sm**: 0.5rem (8px)
- **md**: 1rem (16px)
- **lg**: 1.5rem (24px)
- **xl**: 2rem (32px)
- **2xl**: 3rem (48px)

## 🔒 Security Features

### Data Protection
- **Password hashing** with bcrypt (12 rounds)
- **JWT tokens** with expiration and refresh
- **Input validation** on all endpoints
- **SQL injection** prevention with parameterized queries
- **XSS protection** with Content Security Policy
- **CORS** configuration for allowed origins

### Financial Safety
- **No bank credentials** stored or requested
- **No automatic payments** - all user-confirmed
- **UPI intent-only** integration (no payment processing)
- **Transaction verification** before balance updates
- **Audit trail** for all financial operations

### Privacy Compliance
- **Minimal data collection** - only essential information
- **No third-party tracking** scripts
- **Local storage** for non-sensitive preferences
- **Secure session management** with httpOnly cookies
- **GDPR-ready** data handling practices

## 📱 Mobile Optimization

### Performance
- **Code splitting** with React.lazy()
- **Image optimization** and lazy loading
- **Bundle size optimization** with tree shaking
- **Service worker** for offline functionality
- **Progressive Web App** capabilities

### User Experience
- **Touch-friendly** 44px minimum touch targets
- **Swipe gestures** for navigation
- **Pull-to-refresh** functionality
- **Haptic feedback** on supported devices
- **Keyboard optimization** for form inputs

## 🚀 Deployment Guide

### Production Build
```bash
# Build frontend
cd client && npm run build

# The build folder contains optimized production files
# Serve these files with your preferred web server
```

### Environment Configuration
```env
# Production .env
NODE_ENV=production
JWT_SECRET=your-super-secure-production-jwt-secret
CLIENT_URL=https://your-domain.com
DATABASE_URL=your-production-database-url
```

### Recommended Hosting
- **Frontend**: Vercel, Netlify, or AWS S3 + CloudFront
- **Backend**: Railway, Render, or AWS EC2
- **Database**: PostgreSQL on Railway, Supabase, or AWS RDS

## 🧪 Testing

### Running Tests
```bash
# Frontend tests
cd client && npm test

# Backend tests
cd server && npm test

# E2E tests
npm run test:e2e
```

### Test Coverage
- **Unit tests** for utility functions
- **Component tests** for React components
- **Integration tests** for API endpoints
- **E2E tests** for critical user flows

## 🤝 Contributing

We welcome contributions! Please follow these steps:

1. **Fork** the repository
2. **Create** a feature branch (`git checkout -b feature/amazing-feature`)
3. **Commit** your changes (`git commit -m 'Add amazing feature'`)
4. **Push** to the branch (`git push origin feature/amazing-feature`)
5. **Open** a Pull Request

### Development Guidelines
- Follow **ESLint** and **Prettier** configurations
- Write **meaningful commit messages**
- Add **tests** for new features
- Update **documentation** as needed
- Ensure **mobile responsiveness**

## 📄 License

This project is licensed under the **MIT License** - see the [LICENSE](LICENSE) file for details.

## ⚠️ Important Disclaimers

### Financial Responsibility
- **SmartKharch is a budgeting tool**, not a financial advisor
- **Users are responsible** for all financial decisions and payments
- **No guarantees** on payment success or financial outcomes
- **Third-party UPI apps** handle actual payment processing

### Technical Limitations
- **Internet connection required** for real-time features
- **UPI app availability** depends on user's device
- **Payment confirmation** relies on user honesty
- **Data accuracy** depends on user input

### Privacy & Data
- **No bank data access** - we never see your bank details
- **No UPI PIN collection** - we never ask for banking credentials
- **Local data storage** - sensitive data stays on your device
- **Minimal server data** - only essential information stored

## 📞 Support & Contact

- **Issues**: Create an issue on GitHub
- **Email**: support@smartkharch.com
- **Documentation**: Check the `/docs` folder
- **Community**: Join our Discord server

## 🙏 Acknowledgments

- **React Team** for the amazing framework
- **Feather Icons** for beautiful iconography
- **Recharts** for powerful data visualization
- **Indian UPI System** for enabling seamless payments
- **Open Source Community** for inspiration and tools

---

**Built with ❤️ for smarter financial management in India**

*SmartKharch - Because financial frustration today prevents bigger problems tomorrow!*