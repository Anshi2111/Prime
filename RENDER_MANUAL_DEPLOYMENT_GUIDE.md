# SmartKharch Manual Deployment Guide for Render

## Overview
This guide will help you manually deploy SmartKharch (full-stack expense tracking app) to Render with both frontend and backend services.

## Prerequisites
- GitHub account with your code repository
- Render account (free tier available)
- Optional: OpenAI API key and Google Gemini API key for AI features

## Deployment Architecture
- **Backend**: Node.js Express API server
- **Frontend**: React static site
- **Database**: SQLite (file-based, included with backend)

## Step-by-Step Deployment

### Step 1: Prepare Your Repository
1. Ensure all your code is pushed to GitHub
2. Make sure the following files are in your root directory:
   - `package.json` (main project)
   - `client/package.json` (React app)
   - `server/index.js` (backend entry point)

### Step 2: Deploy Backend API Service

#### 2.1 Create Web Service
1. Go to [Render Dashboard](https://dashboard.render.com)
2. Click "New +" → "Web Service"
3. Connect your GitHub repository
4. Configure the service:

**Basic Settings:**
- **Name**: `smartkharch-api` (or your preferred name)
- **Environment**: `Node`
- **Region**: Choose closest to your users
- **Branch**: `main` (or your default branch)
- **Root Directory**: Leave empty (uses root)

**Build & Deploy:**
- **Build Command**: `npm install`
- **Start Command**: `npm start`

**Plan:**
- Select "Free" tier (or paid if you prefer)

#### 2.2 Configure Backend Environment Variables
In the "Environment" section, add these variables:

**Required Variables:**
```
NODE_ENV=production
PORT=10000
CLIENT_URL=https://your-frontend-url.onrender.com
JWT_SECRET=your-super-secure-jwt-secret-key-change-this
DATABASE_URL=./server/data/spendly.db
UPI_MERCHANT_ID=SMARTKHARCH001
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=100
```

**Optional AI Variables (for enhanced features):**
```
OPENAI_API_KEY=your-openai-api-key-here
GOOGLEKEY=your-google-gemini-api-key-here
```

**Important Notes:**
- Replace `your-frontend-url.onrender.com` with your actual frontend URL (you'll get this after deploying frontend)
- Generate a strong JWT_SECRET (use a password generator with 32+ characters)
- AI keys are optional but enable smart insights and guidance features

#### 2.3 Deploy Backend
1. Click "Create Web Service"
2. Wait for deployment to complete (5-10 minutes)
3. Note your backend URL: `https://your-backend-name.onrender.com`

### Step 3: Deploy Frontend React App

#### 3.1 Create Static Site
1. In Render Dashboard, click "New +" → "Static Site"
2. Connect the same GitHub repository
3. Configure the service:

**Basic Settings:**
- **Name**: `smartkharch-frontend` (or your preferred name)
- **Branch**: `main`
- **Root Directory**: Leave empty

**Build Settings:**
- **Build Command**: `cd client && npm install && npm run build`
- **Publish Directory**: `client/build`

#### 3.2 Configure Frontend Environment Variables
Add these environment variables:

```
REACT_APP_API_URL=https://your-backend-name.onrender.com
GENERATE_SOURCEMAP=false
CI=false
```

**Important:**
- Replace `your-backend-name.onrender.com` with your actual backend URL from Step 2

#### 3.3 Deploy Frontend
1. Click "Create Static Site"
2. Wait for deployment to complete (3-5 minutes)
3. Note your frontend URL: `https://your-frontend-name.onrender.com`

### Step 4: Update Backend with Frontend URL

1. Go back to your backend service in Render
2. Go to "Environment" tab
3. Update the `CLIENT_URL` variable with your frontend URL:
   ```
   CLIENT_URL=https://your-frontend-name.onrender.com
   ```
4. Save changes (this will trigger a redeploy)

### Step 5: Test Your Deployment

1. Visit your frontend URL
2. Test user registration/login
3. Try creating categories and transactions
4. Check analytics and monthly comparison features

## Environment Variables Reference

### Backend Environment Variables

| Variable | Required | Description | Example Value |
|----------|----------|-------------|---------------|
| `NODE_ENV` | Yes | Environment mode | `production` |
| `PORT` | Yes | Server port | `10000` |
| `CLIENT_URL` | Yes | Frontend URL for CORS | `https://your-app.onrender.com` |
| `JWT_SECRET` | Yes | Secret for JWT tokens | `your-super-secure-secret-key` |
| `DATABASE_URL` | Yes | SQLite database path | `./server/data/spendly.db` |
| `UPI_MERCHANT_ID` | Yes | UPI merchant identifier | `SMARTKHARCH001` |
| `RATE_LIMIT_WINDOW_MS` | Yes | Rate limit window | `900000` |
| `RATE_LIMIT_MAX_REQUESTS` | Yes | Max requests per window | `100` |
| `OPENAI_API_KEY` | No | OpenAI API key for AI insights | `sk-...` |
| `GOOGLEKEY` | No | Google Gemini API key | `AIza...` |

### Frontend Environment Variables

| Variable | Required | Description | Example Value |
|----------|----------|-------------|---------------|
| `REACT_APP_API_URL` | Yes | Backend API URL | `https://your-api.onrender.com` |
| `GENERATE_SOURCEMAP` | No | Disable sourcemaps | `false` |
| `CI` | No | Disable CI warnings | `false` |

## Getting API Keys (Optional)

### OpenAI API Key
1. Go to [OpenAI Platform](https://platform.openai.com)
2. Sign up/login
3. Go to API Keys section
4. Create new secret key
5. Copy and use in `OPENAI_API_KEY`

### Google Gemini API Key
1. Go to [Google AI Studio](https://makersuite.google.com/app/apikey)
2. Sign in with Google account
3. Create new API key
4. Copy and use in `GOOGLEKEY`

## Troubleshooting

### Common Issues

**Backend won't start:**
- Check environment variables are set correctly
- Ensure JWT_SECRET is set
- Check build logs for errors

**Frontend can't connect to backend:**
- Verify `REACT_APP_API_URL` matches your backend URL
- Check CORS settings in backend
- Ensure `CLIENT_URL` in backend matches frontend URL

**Database errors:**
- SQLite database is created automatically
- Check file permissions in logs
- Database persists between deployments

**AI features not working:**
- Verify API keys are set correctly
- Check API key quotas and billing
- AI features are optional and app works without them

### Render Free Tier Limitations
- Services sleep after 15 minutes of inactivity
- 750 hours per month (shared across all services)
- Cold start delays when waking up
- Consider upgrading for production use

## Security Notes

1. **Never commit API keys** to your repository
2. Use strong JWT secrets (32+ characters)
3. Regularly rotate API keys
4. Monitor usage and costs for AI services
5. Consider upgrading to paid plans for production

## Support

If you encounter issues:
1. Check Render service logs
2. Verify all environment variables
3. Test locally first with same environment variables
4. Check GitHub repository has latest code

## Next Steps

After successful deployment:
1. Set up custom domain (optional)
2. Configure monitoring and alerts
3. Set up automated deployments
4. Consider database backups for production
5. Monitor performance and costs

Your SmartKharch app should now be live and accessible via your Render URLs!