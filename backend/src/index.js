const express = require('express');
const morgan = require('morgan');
const compression = require('compression');
require('dotenv').config();

// Database connection
const connectDB = require('./config/database');

// Middleware
const { helmet, cors, apiRateLimit } = require('./middleware/security');
const { errorHandler, notFound } = require('./middleware/errorHandler');

// Routes
const uploadRoutes = require('./routes/uploads');
const transferRoutes = require('./routes/transfers');

// Connect to MongoDB
connectDB();

// Initialize Express app
const app = express();

// Trust proxy for accurate IP addresses (needed for rate limiting)
app.set('trust proxy', 1);

// Security middleware
app.use(helmet);
app.use(cors);
app.use(apiRateLimit);

// Body parser middleware
const maxChunkSize = `${process.env.CHUNK_SIZE_MB || 32}mb`;

// Skip body parser for multer routes (multipart/form-data)
app.use((req, res, next) => {
  if (req.path.includes('/api/uploads/') && req.path.includes('/chunks/')) {
    // Skip body parsing for chunk uploads - let multer handle it
    return next();
  }
  // Apply body parser for other routes
  express.json({ limit: maxChunkSize })(req, res, next);
});

app.use((req, res, next) => {
  if (req.path.includes('/api/uploads/') && req.path.includes('/chunks/')) {
    // Skip URL encoding for chunk uploads - let multer handle it
    return next();
  }
  // Apply URL encoding for other routes
  express.urlencoded({ extended: true, limit: maxChunkSize })(req, res, next);
});

// Compression middleware
app.use(compression());

// Logging middleware
if (process.env.NODE_ENV === 'development') {
  app.use(morgan('dev'));
} else {
  app.use(morgan('combined'));
}

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({
    success: true,
    message: 'Server is running',
    timestamp: new Date().toISOString(),
    uptime: process.uptime()
  });
});

// Test endpoint for debugging
app.post('/api/test/upload', (req, res) => {
  console.log('🧪 Test endpoint called');
  res.json({
    success: true,
    message: 'Test endpoint working',
    body: req.body,
    timestamp: new Date().toISOString()
  });
});

// Debug configuration endpoint
app.get('/debug/config', (req, res) => {
  res.json({
    maxFileSize: `${process.env.MAX_FILE_SIZE_GB || 50}GB`,
    chunkSize: `${process.env.CHUNK_SIZE_MB || 32}MB`,
    maxConcurrentChunks: process.env.MAX_CONCURRENT_CHUNKS || 4,
    bodyParserLimit: `${process.env.CHUNK_SIZE_MB || 32}mb`,
    environment: process.env.NODE_ENV,
    port: process.env.PORT || 3000
  });
});

// API routes
app.use('/api/uploads', uploadRoutes);
app.use('/api/transfers', transferRoutes);

// Serve download route directly (not under /api)
app.use('/', transferRoutes);

// Default route
app.get('/', (req, res) => {
  res.json({
    message: 'Super File Transfer API',
    version: '1.0.0',
    docs: '/api/docs',
    health: '/health'
  });
});

// Error handling middleware
app.use(notFound);
app.use(errorHandler);

const PORT = process.env.PORT || 3000;

const server = app.listen(PORT, () => {
  console.log(`
🚀 Server running in ${process.env.NODE_ENV} mode on port ${PORT}
📁 Storage path: ${process.env.STORAGE_PATH || '../storage'}
🔗 Max file size: ${process.env.MAX_FILE_SIZE_GB || 5}GB
📧 Email: ${process.env.SMTP_HOST ? 'Configured' : 'Not configured'}
  `);
});

// Handle unhandled promise rejections
process.on('unhandledRejection', (err, promise) => {
  console.log(`Error: ${err.message}`);
  // Close server & exit process
  server.close(() => {
    process.exit(1);
  });
});

// Handle SIGTERM
process.on('SIGTERM', () => {
  console.log('SIGTERM received, shutting down gracefully');
  server.close(() => {
    console.log('Process terminated');
  });
});

module.exports = app;