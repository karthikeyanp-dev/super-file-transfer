const helmet = require('helmet');
const cors = require('cors');
const rateLimit = require('express-rate-limit');

// CORS configuration
const corsOptions = {
  origin: process.env.CORS_ORIGIN || 'http://localhost:4200',
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Content-Size', 'X-Chunk-Hash'],
  credentials: true
};

// Rate limiting for upload initiation
const uploadInitRateLimit = rateLimit({
  windowMs: parseInt(process.env.UPLOAD_RATE_LIMIT_WINDOW_MS) || 60 * 60 * 1000, // 1 hour
  max: parseInt(process.env.UPLOAD_RATE_LIMIT_MAX) || 10, // 10 uploads per hour per IP
  message: {
    error: 'Too many upload attempts from this IP, please try again later.'
  },
  standardHeaders: true,
  legacyHeaders: false
});

// Rate limiting for chunk uploads
const chunkUploadRateLimit = rateLimit({
  windowMs: parseInt(process.env.CHUNK_RATE_LIMIT_WINDOW_MS) || 60 * 60 * 1000, // 1 hour
  max: parseInt(process.env.CHUNK_RATE_LIMIT_MAX) || 1000, // 1000 chunks per hour per IP
  message: {
    error: 'Too many chunk upload attempts from this IP, please try again later.'
  },
  standardHeaders: true,
  legacyHeaders: false
});

// General API rate limiting
const apiRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // 100 requests per 15 minutes per IP
  message: {
    error: 'Too many requests from this IP, please try again later.'
  },
  standardHeaders: true,
  legacyHeaders: false
});

module.exports = {
  helmet: helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        scriptSrc: ["'self'"],
        imgSrc: ["'self'", "data:", "https:"],
        connectSrc: ["'self'"]
      }
    },
    crossOriginEmbedderPolicy: false
  }),
  cors: cors(corsOptions),
  uploadInitRateLimit,
  chunkUploadRateLimit,
  apiRateLimit
};