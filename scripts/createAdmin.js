const mongoose = require('mongoose');
const Admin = require('../models/Admin');
require('dotenv').config();

async function createAdmin() {
  try {
    // Connect to MongoDB
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/amaya-jewelry');
    console.log('✅ Connected to MongoDB');
    
    // Check if admin already exists
    const existingAdmin = await Admin.findOne({ email: 'admin@amaya.com' });
    
    if (existingAdmin) {
      console.log('⚠️  Admin already exists. Updating password...');
      existingAdmin.password = 'doudouHOUSSI@123';
      existingAdmin.name = 'Amaya Admin';
      await existingAdmin.save();
      console.log('✅ Admin password updated successfully!');
    } else {
      // Create new admin
      const admin = new Admin({
        email: 'admin@amaya.com',
        password: 'doudouHOUSSI@123',
        name: 'Amaya Admin',
        role: 'admin'
      });
      
      await admin.save();
      console.log('✅ Admin account created successfully!');
    }
    
    console.log('\n📋 Admin Credentials:');
    console.log('   Email: admin@amaya.com');
    console.log('   Password: doudouHOUSSI@123');
    console.log('\n🔗 Login at: http://localhost:3000/admin/login');
    
    process.exit(0);
    
  } catch (error) {
    console.error('❌ Error creating admin:', error);
    process.exit(1);
  }
}

// Run the script
createAdmin();
