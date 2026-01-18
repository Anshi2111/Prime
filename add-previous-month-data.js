const { getDatabase, initDatabase } = require('./server/database/init');
const { format, subMonths, startOfMonth, endOfMonth, addDays } = require('date-fns');

async function addPreviousMonthData() {
  try {
    // Initialize database
    await initDatabase();
    const db = getDatabase();

    // Get the previous month date range
    const currentDate = new Date();
    const previousMonth = subMonths(currentDate, 1);
    const previousMonthStart = startOfMonth(previousMonth);
    const previousMonthEnd = endOfMonth(previousMonth);

    console.log(`Adding random data for ${format(previousMonth, 'MMMM yyyy')}`);
    console.log(`Date range: ${format(previousMonthStart, 'yyyy-MM-dd')} to ${format(previousMonthEnd, 'yyyy-MM-dd')}`);

    // Get user ID (assuming user ID 3 from the logs)
    const userId = 3;

    // Get user's categories
    const categories = await new Promise((resolve, reject) => {
      db.all('SELECT id, name FROM categories WHERE user_id = ?', [userId], (err, rows) => {
        if (err) reject(err);
        else resolve(rows);
      });
    });

    if (categories.length === 0) {
      console.log('No categories found for user. Please create categories first.');
      return;
    }

    console.log(`Found ${categories.length} categories:`, categories.map(c => c.name));

    // Random transaction data for previous month
    const randomTransactions = [
      // Food transactions
      { categoryName: 'Food', amount: 450, description: 'Grocery shopping at supermarket' },
      { categoryName: 'Food', amount: 280, description: 'Restaurant dinner with family' },
      { categoryName: 'Food', amount: 150, description: 'Coffee and snacks' },
      { categoryName: 'Food', amount: 320, description: 'Weekly groceries' },
      { categoryName: 'Food', amount: 180, description: 'Lunch at office cafeteria' },
      { categoryName: 'Food', amount: 220, description: 'Pizza delivery' },
      { categoryName: 'Food', amount: 95, description: 'Morning breakfast' },
      
      // Travel transactions
      { categoryName: 'Travel', amount: 850, description: 'Monthly bus pass' },
      { categoryName: 'Travel', amount: 120, description: 'Uber ride to airport' },
      { categoryName: 'Travel', amount: 200, description: 'Fuel for car' },
      { categoryName: 'Travel', amount: 80, description: 'Auto rickshaw fare' },
      { categoryName: 'Travel', amount: 300, description: 'Weekend trip expenses' },
      
      // Others transactions
      { categoryName: 'Others', amount: 500, description: 'Mobile phone bill' },
      { categoryName: 'Others', amount: 1200, description: 'Electricity bill' },
      { categoryName: 'Others', amount: 350, description: 'Internet subscription' },
      { categoryName: 'Others', amount: 150, description: 'Netflix subscription' },
      { categoryName: 'Others', amount: 800, description: 'Medical checkup' },
      { categoryName: 'Others', amount: 250, description: 'Gym membership' },
      { categoryName: 'Others', amount: 180, description: 'Book purchase' },
      { categoryName: 'Others', amount: 420, description: 'Clothing shopping' },
      
      // Entertainment
      { categoryName: 'Entertainment', amount: 300, description: 'Movie tickets' },
      { categoryName: 'Entertainment', amount: 150, description: 'Gaming subscription' },
      { categoryName: 'Entertainment', amount: 200, description: 'Concert tickets' },
      
      // Health
      { categoryName: 'Health', amount: 450, description: 'Doctor consultation' },
      { categoryName: 'Health', amount: 280, description: 'Pharmacy medicines' },
      { categoryName: 'Health', amount: 120, description: 'Vitamin supplements' },
      
      // Shopping
      { categoryName: 'Shopping', amount: 650, description: 'Electronics purchase' },
      { categoryName: 'Shopping', amount: 320, description: 'Home supplies' },
      { categoryName: 'Shopping', amount: 180, description: 'Personal care items' }
    ];

    // Filter transactions to only include categories that exist for the user
    const validTransactions = randomTransactions.filter(transaction => 
      categories.some(cat => cat.name === transaction.categoryName)
    );

    console.log(`Filtered to ${validTransactions.length} valid transactions`);

    // Add transactions with random dates in previous month
    let addedCount = 0;
    for (const transaction of validTransactions) {
      const category = categories.find(cat => cat.name === transaction.categoryName);
      if (!category) continue;

      // Generate random date in previous month
      const randomDay = Math.floor(Math.random() * 28) + 1; // 1-28 to avoid month-end issues
      const transactionDate = addDays(previousMonthStart, randomDay - 1);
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

    console.log(`\n✅ Successfully added ${addedCount} previous month transactions!`);
    console.log(`📊 Data range: ${format(previousMonthStart, 'MMM dd')} - ${format(previousMonthEnd, 'MMM dd, yyyy')}`);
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

    console.log('\n🎯 Now you can test:');
    console.log('   - AI Insights (will analyze current vs previous month)');
    console.log('   - Monthly Comparison charts');
    console.log('   - Analytics with historical data');

  } catch (error) {
    console.error('Error adding previous month data:', error);
  }
}

// Run the script
addPreviousMonthData();