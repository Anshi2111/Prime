const { initDatabase, getDatabase } = require('./server/database/init');

async function checkAllUsersData() {
  // Initialize database first
  await initDatabase();
  const db = getDatabase();
  
  console.log('🔍 Checking all users and their categories...');
  
  // Get all users
  const users = await new Promise((resolve, reject) => {
    db.all('SELECT id, email, monthly_salary FROM users', [], (err, users) => {
      if (err) reject(err);
      else resolve(users);
    });
  });
  
  console.log('👥 All Users:');
  users.forEach(user => {
    console.log(`- ID: ${user.id}, Email: ${user.email}, Salary: ₹${user.monthly_salary}`);
  });
  
  // Check categories and fixed expenses for each user
  for (const user of users) {
    console.log(`\n📊 Data for ${user.email} (ID: ${user.id}):`);
    
    // Get categories
    const categories = await new Promise((resolve, reject) => {
      db.all('SELECT * FROM categories WHERE user_id = ?', [user.id], (err, categories) => {
        if (err) reject(err);
        else resolve(categories);
      });
    });
    
    console.log('💳 Variable Categories:');
    categories.forEach(cat => {
      console.log(`- ${cat.name} (ID: ${cat.id}): ${cat.allocation_type} - ${cat.allocation_percentage || cat.fixed_amount}`);
    });
    
    // Get fixed expenses
    const expenses = await new Promise((resolve, reject) => {
      db.all('SELECT * FROM fixed_expenses WHERE user_id = ?', [user.id], (err, expenses) => {
        if (err) reject(err);
        else resolve(expenses);
      });
    });
    
    console.log('🏠 Fixed Expenses:');
    expenses.forEach(exp => {
      console.log(`- ${exp.category_name} (ID: ${exp.id}): ₹${exp.amount}`);
    });
    
    // Get transactions
    const transactions = await new Promise((resolve, reject) => {
      db.all('SELECT * FROM transactions WHERE user_id = ?', [user.id], (err, transactions) => {
        if (err) reject(err);
        else resolve(transactions);
      });
    });
    
    console.log('💸 Transactions:');
    transactions.forEach(txn => {
      console.log(`- ${txn.description || 'No description'} (ID: ${txn.id}): ₹${txn.amount}, Category: ${txn.category_id}, Status: ${txn.status}`);
    });
  }
}

checkAllUsersData().catch(console.error);