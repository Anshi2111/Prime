const { getDatabase, initDatabase } = require('./server/database/init');
const { format, startOfMonth, endOfMonth, addDays } = require('date-fns');

async function addCurrentMonthData() {
  try {
    // Initialize database
    await initDatabase();
    const db = getDatabase();

    // Get the current month date range
    const currentDate = new Date();
    const currentMonthStart = startOfMonth(currentDate);
    const currentMonthEnd = endOfMonth(currentDate);

    console.log(`Adding random data for ${format(currentDate, 'MMMM yyyy')}`);
    console.log(`Date range: ${format(currentMonthStart, 'yyyy-MM-dd')} to ${format(currentMonthEnd, 'yyyy-MM-dd')}`);

    // Get user ID (assuming user ID 3 from the logs)
    const userId = 3;

    // Get user's categories
    const categories = await new Promise((resolve, reject) => {
      db.all('SELECT id, name FROM categories WHERE user_id = ?', [userId], (err, rows) => {
        if (err) reject(err);
        else resolve(rows);
      });
    });

    console.log(`Found ${categories.length} categories:`, categories.map(c => c.name));

    // Random transaction data for current month (different pattern from previous month)
    const randomTransactions = [
      // Food transactions (higher spending this month)
      { categoryName: 'Food', amount: 520, description: 'Premium grocery shopping' },
      { categoryName: 'Food', amount: 380, description: 'Fine dining restaurant' },
      { categoryName: 'Food', amount: 200, description: 'Specialty coffee and pastries' },
      { categoryName: 'Food', amount: 450, description: 'Organic groceries' },
      { categoryName: 'Food', amount: 250, description: 'Food delivery orders' },
      { categoryName: 'Food', amount: 180, description: 'Lunch meetings' },
      
      // Travel transactions (lower spending this month)
      { categoryName: 'Travel', amount: 600, description: 'Monthly transport pass' },
      { categoryName: 'Travel', amount: 150, description: 'Taxi rides' },
      { categoryName: 'Travel', amount: 100, description: 'Parking fees' },
      
      // Others transactions (similar to previous month)
      { categoryName: 'Others', amount: 550, description: 'Phone and internet bills' },
      { categoryName: 'Others', amount: 1100, description: 'Utility bills' },
      { categoryName: 'Others', amount: 300, description: 'Streaming subscriptions' },
      { categoryName: 'Others', amount: 200, description: 'Software subscriptions' },
      { categoryName: 'Others', amount: 400, description: 'Home maintenance' },
      
      // Health (higher spending this month)
      { categoryName: 'Health', amount: 600, description: 'Dental treatment' },
      { categoryName: 'Health', amount: 350, description: 'Health supplements' },
      { categoryName: 'Health', amount: 200, description: 'Fitness equipment' },
      
      // Shopping (lower spending this month)
      { categoryName: 'Shopping', amount: 400, description: 'Essential items' },
      { categoryName: 'Shopping', amount: 250, description: 'Personal care' }
    ];

    // Filter transactions to only include categories that exist for the user
    const validTransactions = randomTransactions.filter(transaction => 
      categories.some(cat => cat.name === transaction.categoryName)
    );

    console.log(`Filtered to ${validTransactions.length} valid transactions`);

    // Add transactions with random dates in current month (only up to today)
    const today = new Date();
    const maxDay = Math.min(today.getDate(), 28); // Don't go beyond today or 28th
    
    let addedCount = 0;
    for (const transaction of validTransactions) {
      const category = categories.find(cat => cat.name === transaction.categoryName);
      if (!category) continue;

      // Generate random date in current month (up to today)
      const randomDay = Math.floor(Math.random() * maxDay) + 1;
      const transactionDate = addDays(currentMonthStart, randomDay - 1);
      const formattedDate = format(transactionDate, 'yyyy-MM-dd');

      // Insert transaction
      await new Promise((resolve, reject) => {
        const query = `
          INSERT INTO transactions (user_id, category_id, amount, description, transaction_date, status, created_at)
          VALUES (?, ?, ?, ?, ?, 'user-confirmed', datetime('now'))
        `;
        
        db.run(query, [
          userId,
          category.id,
          transaction.amount,
          transaction.description,
          formattedDate
        ], function(err) {
          if (err) {
            console.error('Error inserting transaction:', err);
            reject(err);
          } else {
            console.log(`✓ Added: ${transaction.categoryName} - ₹${transaction.amount} on ${formattedDate}`);
            addedCount++;
            resolve();
          }
        });
      });
    }

    console.log(`\n✅ Successfully added ${addedCount} current month transactions!`);
    console.log(`📊 Data range: ${format(currentMonthStart, 'MMM dd')} - ${format(today, 'MMM dd, yyyy')}`);
    console.log(`💰 Total amount: ₹${validTransactions.reduce((sum, t) => sum + t.amount, 0).toLocaleString('en-IN')}`);
    
    // Show summary by category
    const categoryTotals = {};
    validTransactions.forEach(t => {
      categoryTotals[t.categoryName] = (categoryTotals[t.categoryName] || 0) + t.amount;
    });
    
    console.log('\n📈 Category-wise breakdown:');
    Object.entries(categoryTotals).forEach(([category, total]) => {
      console.log(`   ${category}: ₹${total.toLocaleString('en-IN')}`);
    });

    console.log('\n🎯 Perfect! Now you have:');
    console.log('   - Previous month data: ₹9,095 (26 transactions)');
    console.log(`   - Current month data: ₹${validTransactions.reduce((sum, t) => sum + t.amount, 0).toLocaleString('en-IN')} (${addedCount} transactions)`);
    console.log('   - Ready for AI insights and monthly comparison!');

  } catch (error) {
    console.error('Error adding current month data:', error);
  }
}

// Run the script
addCurrentMonthData();