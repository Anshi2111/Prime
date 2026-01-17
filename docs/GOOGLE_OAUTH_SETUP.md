# Google OAuth Setup Guide

This guide will help you set up Google OAuth authentication for the Spendly application.

## Prerequisites

- Google Cloud Console account
- Spendly application running locally or deployed

## Step 1: Create a Google Cloud Project

1. Go to the [Google Cloud Console](https://console.cloud.google.com/)
2. Click on "Select a project" dropdown at the top
3. Click "New Project"
4. Enter project name: "Spendly" (or your preferred name)
5. Click "Create"

## Step 2: Enable Google+ API

1. In the Google Cloud Console, go to "APIs & Services" > "Library"
2. Search for "Google+ API"
3. Click on "Google+ API" and click "Enable"
4. Also enable "Google Identity and Access Management (IAM) API"

## Step 3: Configure OAuth Consent Screen

1. Go to "APIs & Services" > "OAuth consent screen"
2. Choose "External" user type (unless you have a Google Workspace)
3. Click "Create"
4. Fill in the required information:
   - **App name**: Spendly
   - **User support email**: Your email
   - **Developer contact information**: Your email
5. Click "Save and Continue"
6. On the "Scopes" page, click "Save and Continue" (we'll use default scopes)
7. On the "Test users" page, add your email for testing
8. Click "Save and Continue"

## Step 4: Create OAuth 2.0 Credentials

1. Go to "APIs & Services" > "Credentials"
2. Click "Create Credentials" > "OAuth 2.0 Client IDs"
3. Choose "Web application" as the application type
4. Enter name: "Spendly Web Client"
5. Add Authorized JavaScript origins:
   - `http://localhost:3000` (for development)
   - Your production domain (e.g., `https://yourdomain.com`)
6. Add Authorized redirect URIs:
   - `http://localhost:5000/api/auth/google/callback` (for development)
   - `https://yourdomain.com/api/auth/google/callback` (for production)
7. Click "Create"
8. Copy the **Client ID** and **Client Secret**

## Step 5: Configure Environment Variables

### Server Configuration

Update your `.env` file in the root directory:

```env
# Google OAuth Configuration
GOOGLE_CLIENT_ID=your-actual-google-client-id-here
GOOGLE_CLIENT_SECRET=your-actual-google-client-secret-here
```

### Client Configuration

Update your `client/.env` file:

```env
REACT_APP_GOOGLE_CLIENT_ID=your-actual-google-client-id-here
```

**Note**: Use the same Client ID for both server and client.

## Step 6: Restart the Application

1. Stop the development server (Ctrl+C)
2. Restart with: `npm run dev`
3. The Google Sign-In buttons should now appear on login/register pages

## Step 7: Test Google OAuth

1. Go to `http://localhost:3000/login`
2. Click "Sign in with Google"
3. You should be redirected to Google's OAuth consent screen
4. Grant permissions and you should be redirected back to the app
5. Check that you're logged in successfully

## Troubleshooting

### Common Issues

1. **"OAuth2Strategy requires a clientID option"**
   - Make sure `GOOGLE_CLIENT_ID` is set in your `.env` file
   - Restart the server after updating environment variables

2. **"redirect_uri_mismatch"**
   - Check that your redirect URI in Google Cloud Console matches exactly
   - For development: `http://localhost:5000/api/auth/google/callback`
   - Make sure there are no trailing slashes

3. **"This app isn't verified"**
   - This is normal for development
   - Click "Advanced" > "Go to Spendly (unsafe)" to continue
   - For production, you'll need to verify your app with Google

4. **Google Sign-In button doesn't appear**
   - Check browser console for errors
   - Verify `REACT_APP_GOOGLE_CLIENT_ID` is set in `client/.env`
   - Make sure the client ID is correct

### Development vs Production

**Development Setup:**
- Use `http://localhost:3000` and `http://localhost:5000`
- App will show "unverified" warning (this is normal)

**Production Setup:**
- Use your actual domain (e.g., `https://yourdomain.com`)
- Update redirect URIs in Google Cloud Console
- Consider app verification for better user experience

## Security Considerations

1. **Never commit credentials to version control**
   - Keep `.env` files in `.gitignore`
   - Use environment variables in production

2. **Restrict your OAuth credentials**
   - Only add necessary redirect URIs
   - Use HTTPS in production
   - Regularly rotate client secrets

3. **Validate on the server**
   - Always verify Google tokens on the server side
   - Don't trust client-side validation alone

## Features Enabled

Once Google OAuth is configured, users can:

1. **Sign up with Google**: Create new accounts using Google credentials
2. **Sign in with Google**: Login to existing accounts
3. **Account linking**: Google accounts are automatically linked by email
4. **Profile information**: Name and avatar from Google profile
5. **Secure authentication**: JWT tokens for session management

## API Endpoints

The following endpoints are available for Google OAuth:

- `GET /api/auth/google` - Initiate Google OAuth flow
- `GET /api/auth/google/callback` - Handle OAuth callback
- `POST /api/auth/google/verify` - Verify Google ID tokens (for client-side integration)

## Next Steps

1. **Customize user experience**: Update UI/UX for Google users
2. **Add profile management**: Allow users to update their profiles
3. **Implement account linking**: Link existing email accounts with Google
4. **Add more OAuth providers**: Facebook, GitHub, etc.
5. **Production deployment**: Configure for your production environment

For more information, see the [Google OAuth 2.0 documentation](https://developers.google.com/identity/protocols/oauth2).