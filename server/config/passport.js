const passport = require('passport');
const GoogleStrategy = require('passport-google-oauth20').Strategy;
const { getDatabase } = require('../database/init');

// Only configure Google OAuth if credentials are provided
if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET && 
    process.env.GOOGLE_CLIENT_ID !== 'your-google-client-id-from-google-cloud-console') {
  
  passport.use(new GoogleStrategy({
    clientID: process.env.GOOGLE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    callbackURL: "/api/auth/google/callback"
  }, async (accessToken, refreshToken, profile, done) => {
    try {
      const db = getDatabase();
      const email = profile.emails[0].value;
      const name = profile.displayName;
      
      // Check if user already exists
      db.get('SELECT * FROM users WHERE email = ?', [email], async (err, existingUser) => {
        if (err) {
          return done(err, null);
        }
        
        if (existingUser) {
          // User exists, return the user
          return done(null, existingUser);
        } else {
          // Create new user
          db.run(
            'INSERT INTO users (email, password_hash, monthly_income, terms_accepted, google_id, name) VALUES (?, ?, ?, ?, ?, ?)',
            [email, '', 0, true, profile.id, name],
            function(err) {
              if (err) {
                return done(err, null);
              }
              
              const userId = this.lastID;
              
              // Create default categories for new Google user
              const defaultCategories = [
                { name: 'Living', percentage: 40, color: '#EF4444' },
                { name: 'Food', percentage: 25, color: '#F59E0B' },
                { name: 'Travel', percentage: 15, color: '#10B981' },
                { name: 'Savings', percentage: 20, color: '#3B82F6' }
              ];

              let categoriesCreated = 0;
              defaultCategories.forEach(category => {
                const balance = 0; // No income set yet
                db.run(
                  'INSERT INTO categories (user_id, name, allocation_percentage, current_balance, color) VALUES (?, ?, ?, ?, ?)',
                  [userId, category.name, category.percentage, balance, category.color],
                  (err) => {
                    if (err) {
                      console.error('Error creating default category:', err);
                    }
                    categoriesCreated++;
                    if (categoriesCreated === defaultCategories.length) {
                      // Return the new user
                      const newUser = {
                        id: userId,
                        email,
                        name,
                        monthly_income: 0,
                        google_id: profile.id
                      };
                      return done(null, newUser);
                    }
                  }
                );
              });
            }
          );
        }
      });
    } catch (error) {
      return done(error, null);
    }
  }));

  passport.serializeUser((user, done) => {
    done(null, user.id);
  });

  passport.deserializeUser((id, done) => {
    const db = getDatabase();
    db.get('SELECT * FROM users WHERE id = ?', [id], (err, user) => {
      done(err, user);
    });
  });
} else {
  console.log('Google OAuth not configured - missing client credentials');
}

module.exports = passport;