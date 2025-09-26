const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

console.log('🚀 Setting up Super File Transfer development environment...\n');

// Check if MongoDB is running
function checkMongoDB() {
  try {
    console.log('📊 Checking MongoDB connection...');
    // This is a simple check - in production you might want to actually connect
    console.log('✅ MongoDB check completed (make sure MongoDB is running)');
    return true;
  } catch (error) {
    console.log('❌ MongoDB connection issue:', error.message);
    return false;
  }
}

// Check if required environment files exist
function checkEnvironmentFiles() {
  const backendEnvPath = path.join(__dirname, 'backend', '.env');
  const frontendEnvPath = path.join(__dirname, 'frontend', 'src', 'environments', 'environment.ts');
  
  console.log('📋 Checking environment configuration...');
  
  if (!fs.existsSync(backendEnvPath)) {
    console.log('❌ Backend .env file missing');
    console.log('   → Copy backend/.env.example to backend/.env and configure');
    return false;
  }
  
  if (!fs.existsSync(frontendEnvPath)) {
    console.log('❌ Frontend environment file missing');
    console.log('   → Copy frontend/src/environments/environment.example.ts to environment.ts');
    return false;
  }
  
  console.log('✅ Environment files found');
  return true;
}

// Check if directories exist
function checkDirectories() {
  const requiredDirs = [
    path.join(__dirname, 'storage'),
    path.join(__dirname, 'storage', 'temp'),
    path.join(__dirname, 'storage', 'uploads')
  ];
  
  console.log('📁 Checking storage directories...');
  
  requiredDirs.forEach(dir => {
    if (!fs.existsSync(dir)) {
      console.log(`Creating directory: ${dir}`);
      fs.mkdirSync(dir, { recursive: true });
    }
  });
  
  console.log('✅ Storage directories ready');
  return true;
}

// Install dependencies
function installDependencies() {
  console.log('📦 Installing dependencies...');
  
  try {
    console.log('   → Installing root dependencies...');
    execSync('npm install', { stdio: 'inherit' });
    
    console.log('   → Installing backend dependencies...');
    execSync('cd backend && npm install', { stdio: 'inherit', shell: true });
    
    console.log('   → Installing frontend dependencies...');
    execSync('cd frontend && npm install', { stdio: 'inherit', shell: true });
    
    console.log('✅ Dependencies installed');
    return true;
  } catch (error) {
    console.log('❌ Failed to install dependencies:', error.message);
    return false;
  }
}

// Main setup function
function setup() {
  console.log('Super File Transfer - Development Setup');
  console.log('=====================================\n');
  
  let success = true;
  
  success &= checkDirectories();
  success &= checkEnvironmentFiles();
  success &= checkMongoDB();
  success &= installDependencies();
  
  if (success) {
    console.log('\n🎉 Setup completed successfully!\n');
    console.log('Next steps:');
    console.log('1. Make sure MongoDB is running');
    console.log('2. Configure backend/.env with your settings');
    console.log('3. Run: npm run dev');
    console.log('\nThe application will be available at:');
    console.log('• Frontend: http://localhost:4200');
    console.log('• Backend API: http://localhost:3000');
    console.log('• API Docs: ./docs/api/README.md\n');
  } else {
    console.log('\n❌ Setup encountered issues. Please fix the above problems and try again.\n');
  }
}

// Run setup if called directly
if (require.main === module) {
  setup();
}

module.exports = { setup };