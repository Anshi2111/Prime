const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const DB_PATH = path.join(__dirname, '../data/spendly.db');

let db;

const initDatabase = () => {
  return new Promise((resolve, reject) => {
    db = new sqlite3.Database(DB_PATH, (err) => {
      if (err) {
        console.error('Error opening database:', err);
        reject(err);
        return;
      }
      console.log('Connected to SQLite database');
      createTables().then(resolve).catch(reject);
    });
  });
};

const createTables = () => {
  return new Promise((resolve, reject) => {
    const queries = [
      // Users table
      `CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        email TEXT UNIQUE NOT NULL,
        password_hash TEXT,
        monthly_salary DECIMAL(10,2) DEFAULT 0,
        terms_accepted BOOLEAN DEFAULT FALSE,
        onboarding_completed BOOLEAN DEFAULT FALSE,
        theme_preference TEXT DEFAULT 'system',
        google_id TEXT UNIQUE,
        name TEXT,
        avatar_url TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )`,
      
      // Categories table
      `CREATE TABLE IF NOT EXISTS categories (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        name TEXT NOT NULL,
        allocation_type TEXT DEFAULT 'percentage',
        allocation_percentage DECIMAL(5,2) DEFAULT 0,
        fixed_amount DECIMAL(10,2) DEFAULT 0,
        current_balance DECIMAL(10,2) DEFAULT 0,
        color TEXT DEFAULT '#3B82F6',
        is_default BOOLEAN DEFAULT FALSE,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
      )`,
      
      // Transactions table
      `CREATE TABLE IF NOT EXISTS transactions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        category_id INTEGER NOT NULL,
        amount DECIMAL(10,2) NOT NULL,
        description TEXT,
        transaction_date DATETIME DEFAULT CURRENT_TIMESTAMP,
        status TEXT DEFAULT 'user-confirmed',
        payment_method TEXT DEFAULT 'UPI',
        upi_transaction_id TEXT,
        upi_app TEXT,
        transaction_ref TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
        FOREIGN KEY (category_id) REFERENCES categories (id) ON DELETE CASCADE
      )`,
      
      // User sessions table
      `CREATE TABLE IF NOT EXISTS user_sessions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        token_hash TEXT NOT NULL,
        expires_at DATETIME NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
      )`,
      
      // AI Guidance table
      `CREATE TABLE IF NOT EXISTS ai_guidance (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        weekly_cap DECIMAL(10,2) NOT NULL,
        needs_amount DECIMAL(10,2) NOT NULL,
        wants_amount DECIMAL(10,2) NOT NULL,
        emergency_amount DECIMAL(10,2) NOT NULL,
        behavior_multiplier DECIMAL(3,2) NOT NULL,
        behavior_reasons TEXT,
        advice_json TEXT,
        dismissed BOOLEAN DEFAULT FALSE,
        dismissed_at DATETIME,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
      )`
    ];

    let completed = 0;
    queries.forEach((query, index) => {
      db.run(query, (err) => {
        if (err) {
          console.error(`Error creating table ${index}:`, err);
          reject(err);
          return;
        }
        completed++;
        if (completed === queries.length) {
          console.log('All database tables created successfully');
          // Run migrations after table creation
          runMigrations().then(resolve).catch(reject);
        }
      });
    });
  });
};

const runMigrations = () => {
  return new Promise((resolve, reject) => {
    // Check existing columns in transactions table
    db.all(`PRAGMA table_info(transactions)`, (err, columns) => {
      if (err) {
        console.error('Error getting column info:', err);
        return reject(err);
      }
      
      const hasTransactionRef = columns.some(col => col.name === 'transaction_ref');
      const hasTransactionDate = columns.some(col => col.name === 'transaction_date');
      
      let migrationsNeeded = [];
      
      if (!hasTransactionRef) {
        migrationsNeeded.push({
          name: 'transaction_ref',
          sql: 'ALTER TABLE transactions ADD COLUMN transaction_ref TEXT'
        });
      }
      
      if (!hasTransactionDate) {
        migrationsNeeded.push({
          name: 'transaction_date',
          sql: 'ALTER TABLE transactions ADD COLUMN transaction_date DATETIME'
        });
      }
      
      // DEPRECATED: Income categories table (kept for backward compatibility)
      // Note: Income sources have been removed from the app. Use single monthly salary instead.
      db.get(`SELECT name FROM sqlite_master WHERE type='table' AND name='income_categories'`, (err, table) => {
        if (err) {
          console.error('Error checking income_categories table:', err);
          return reject(err);
        }
        
        if (!table) {
          migrationsNeeded.push({
            name: 'income_categories_table',
            sql: `CREATE TABLE income_categories (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              user_id INTEGER NOT NULL,
              category_name TEXT NOT NULL,
              amount DECIMAL(10,2) NOT NULL,
              is_fixed BOOLEAN DEFAULT FALSE,
              created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
              updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
              FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
            )`
          });
        }
        
        // Check for fixed expenses table
        db.get(`SELECT name FROM sqlite_master WHERE type='table' AND name='fixed_expenses'`, (err, fixedTable) => {
          if (err) {
            console.error('Error checking fixed_expenses table:', err);
            return reject(err);
          }
          
          if (!fixedTable) {
            migrationsNeeded.push({
              name: 'fixed_expenses_table',
              sql: `CREATE TABLE fixed_expenses (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                category_name TEXT NOT NULL,
                amount DECIMAL(10,2) NOT NULL,
                description TEXT,
                is_active BOOLEAN DEFAULT TRUE,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
              )`
            });
          }
          
          if (migrationsNeeded.length === 0) {
            console.log('Database migrations completed - all columns exist');
            return resolve();
          }
          
          // Run migrations sequentially
          let completed = 0;
          migrationsNeeded.forEach((migration) => {
            console.log(`Running migration: ${migration.name}...`);
            db.run(migration.sql, (err) => {
              if (err) {
                console.error(`Error running migration ${migration.name}:`, err);
                return reject(err);
              }
              console.log(`Successfully completed migration: ${migration.name}`);
              
              // If we just added transaction_date, populate it with created_at values
              if (migration.name === 'transaction_date') {
                db.run(`UPDATE transactions SET transaction_date = created_at WHERE transaction_date IS NULL`, (err) => {
                  if (err) {
                    console.error('Error populating transaction_date column:', err);
                    return reject(err);
                  }
                  console.log('Successfully populated transaction_date column with created_at values');
                  completed++;
                  if (completed === migrationsNeeded.length) {
                    console.log('All database migrations completed successfully');
                    resolve();
                  }
                });
              } else {
                completed++;
                if (completed === migrationsNeeded.length) {
                  console.log('All database migrations completed successfully');
                  resolve();
                }
              }
            });
          });
        });
      });
    });
  });
};

const getDatabase = () => {
  if (!db) {
    throw new Error('Database not initialized');
  }
  return db;
};

module.exports = {
  initDatabase,
  getDatabase
};