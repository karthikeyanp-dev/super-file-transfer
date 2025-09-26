const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { body, validationResult } = require('express-validator');
const Upload = require('../models/Upload');
const Transfer = require('../models/Transfer');
const { uploadInitRateLimit, chunkUploadRateLimit } = require('../middleware/security');
const multer = require('multer');
const path = require('path');
const fs = require('fs').promises;
const crypto = require('crypto-js');

const router = express.Router();

// Debug: Log the actual limits being used
console.log('Multer Configuration:');
console.log(`  CHUNK_SIZE_MB: ${process.env.CHUNK_SIZE_MB || 32}MB`);
console.log(`  MAX_FILE_SIZE_GB: ${process.env.MAX_FILE_SIZE_GB || 50}GB`);
const multerLimit = Math.max(
  parseInt(process.env.CHUNK_SIZE_MB || 32) * 1024 * 1024,
  64 * 1024 * 1024
);
console.log(`  Multer fileSize limit: ${multerLimit} bytes (${Math.round(multerLimit/(1024*1024))}MB)`);
console.log('');

// Configure multer for chunk uploads
const storage = multer.diskStorage({
  destination: async function (req, file, cb) {
    const uploadDir = path.join(process.env.TEMP_PATH || '../storage/temp', req.params.uploadId);
    try {
      await fs.mkdir(uploadDir, { recursive: true });
      cb(null, uploadDir);
    } catch (error) {
      cb(error);
    }
  },
  filename: function (req, file, cb) {
    cb(null, `chunk_${req.params.chunkNumber}`);
  }
});

const upload = multer({ 
  storage,
  limits: {
    fileSize: Math.max(
      parseInt(process.env.CHUNK_SIZE_MB || 32) * 1024 * 1024, // Default 32MB per chunk
      64 * 1024 * 1024 // Minimum 64MB to handle any reasonable chunk size
    ),
    fieldNameSize: 100, // Max field name size
    fieldSize: 1024 * 1024, // Max field value size (1MB)
    fields: 10, // Max number of non-file fields
    files: 1 // Max number of file fields
  },
  fileFilter: (req, file, cb) => {
    // Add basic file filtering if needed
    cb(null, true);
  }
});

// Multer error handling middleware
const handleMulterErrors = (req, res, next) => {
  upload.single('chunk')(req, res, (err) => {
    if (err) {
      console.error('Multer error:', err);
      
      // Handle specific multer errors
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(413).json({
          success: false,
          error: `Chunk too large. Maximum chunk size is ${Math.max(
            parseInt(process.env.CHUNK_SIZE_MB || 32),
            64
          )}MB`,
          code: 'CHUNK_TOO_LARGE'
        });
      }
      
      if (err.code === 'LIMIT_UNEXPECTED_FILE') {
        return res.status(400).json({
          success: false,
          error: 'Unexpected file field',
          code: 'INVALID_FILE_FIELD'
        });
      }
      
      // For other multer errors, pass to general error handler
      return next(err);
    }
    next();
  });
};

// @route   POST /api/uploads/initiate
// @desc    Initiate a new chunked upload
// @access  Public
router.post('/initiate', 
  uploadInitRateLimit,
  [
    body('fileName').notEmpty().withMessage('File name is required'),
    body('fileSize').isNumeric().withMessage('File size must be a number'),
    body('mimeType').notEmpty().withMessage('MIME type is required')
  ],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({
          success: false,
          error: 'Validation failed',
          details: errors.array()
        });
      }

      const { fileName, fileSize, mimeType } = req.body;

      // Validate file size
      const maxFileSize = parseInt(process.env.MAX_FILE_SIZE_GB || 50) * 1024 * 1024 * 1024; // Default 50GB
      if (fileSize > maxFileSize) {
        return res.status(413).json({
          success: false,
          error: 'File size exceeds maximum allowed size'
        });
      }

      // Generate upload ID
      const uploadId = uuidv4();
      
      // Calculate chunks
      const chunkSize = parseInt(process.env.CHUNK_SIZE_MB || 32) * 1024 * 1024; // Default 32MB
      const totalChunks = Math.ceil(fileSize / chunkSize);

      // Create upload record
      const uploadRecord = new Upload({
        uploadId,
        fileName,
        fileSize,
        mimeType,
        chunkSize,
        totalChunks,
        receivedChunks: [],
        status: 'initiated'
      });

      await uploadRecord.save();

      res.status(201).json({
        success: true,
        data: {
          uploadId,
          chunkSize,
          maxConcurrency: parseInt(process.env.MAX_CONCURRENT_CHUNKS || 4)
        }
      });
    } catch (error) {
      next(error);
    }
  }
);

// @route   PUT /api/uploads/:uploadId/chunks/:chunkNumber
// @desc    Upload a file chunk
// @access  Public
router.put('/:uploadId/chunks/:chunkNumber',
  chunkUploadRateLimit,
  handleMulterErrors,
  async (req, res, next) => {
    const startTime = Date.now();
    try {
      const { uploadId, chunkNumber } = req.params;
      const chunkNum = parseInt(chunkNumber);
      
      console.log(`📥 Chunk upload started: ${uploadId}, chunk ${chunkNum}, size: ${req.file?.size || 'unknown'} bytes`);

      // Find upload record
      const uploadRecord = await Upload.findOne({ uploadId });
      if (!uploadRecord) {
        console.log(`❌ Upload record not found: ${uploadId}`);
        return res.status(404).json({
          success: false,
          error: 'Upload not found'
        });
      }

      // Validate chunk number
      if (chunkNum < 0 || chunkNum >= uploadRecord.totalChunks) {
        return res.status(400).json({
          success: false,
          error: 'Invalid chunk number'
        });
      }

      // Verify chunk hash if provided
      const expectedHash = req.headers['x-chunk-hash'];
      if (expectedHash && req.file) {
        const fileBuffer = await fs.readFile(req.file.path);
        const calculatedHash = crypto.SHA256(fileBuffer).toString();
        if (calculatedHash !== expectedHash) {
          // Delete corrupted chunk
          await fs.unlink(req.file.path);
          return res.status(400).json({
            success: false,
            error: 'Chunk integrity check failed'
          });
        }
      }

      // Update received chunks
      if (!uploadRecord.receivedChunks.includes(chunkNum)) {
        uploadRecord.receivedChunks.push(chunkNum);
        uploadRecord.status = 'uploading';
        await uploadRecord.save();
        console.log(`✅ Chunk ${chunkNum} saved. Progress: ${uploadRecord.receivedChunks.length}/${uploadRecord.totalChunks}`);
      } else {
        console.log(`ℹ️ Chunk ${chunkNum} already received (duplicate)`);
      }

      const processingTime = Date.now() - startTime;
      console.log(`🚀 Chunk upload completed: ${uploadId}, chunk ${chunkNum}, took ${processingTime}ms`);

      res.json({
        success: true,
        data: {
          received: true,
          chunkNumber: chunkNum
        }
      });
    } catch (error) {
      const processingTime = Date.now() - startTime;
      console.error(`💥 Chunk upload error: ${req.params.uploadId}, chunk ${req.params.chunkNumber}, took ${processingTime}ms`, error);
      next(error);
    }
  }
);

// @route   GET /api/uploads/:uploadId/status
// @desc    Get upload status
// @access  Public
router.get('/:uploadId/status', async (req, res, next) => {
  try {
    const { uploadId } = req.params;

    const uploadRecord = await Upload.findOne({ uploadId });
    if (!uploadRecord) {
      return res.status(404).json({
        success: false,
        error: 'Upload not found'
      });
    }

    res.json({
      success: true,
      data: {
        uploadId: uploadRecord.uploadId,
        receivedChunks: uploadRecord.receivedChunks.sort((a, b) => a - b),
        totalChunks: uploadRecord.totalChunks,
        status: uploadRecord.status
      }
    });
  } catch (error) {
    next(error);
  }
});

// @route   PATCH /api/uploads/:uploadId/complete
// @desc    Complete upload and generate download link
// @access  Public
router.patch('/:uploadId/complete', async (req, res, next) => {
  try {
    const { uploadId } = req.params;

    const uploadRecord = await Upload.findOne({ uploadId });
    if (!uploadRecord) {
      return res.status(404).json({
        success: false,
        error: 'Upload not found'
      });
    }

    // Verify all chunks received
    if (uploadRecord.receivedChunks.length !== uploadRecord.totalChunks) {
      return res.status(400).json({
        success: false,
        error: 'Upload incomplete - missing chunks'
      });
    }

    // Generate short ID for sharing
    const shortId = crypto.lib.WordArray.random(128/8).toString(crypto.enc.Base64url).substring(0, 8);

    // Combine chunks into final file
    const tempDir = path.join(process.env.TEMP_PATH || '../storage/temp', uploadId);
    const finalPath = path.join(process.env.STORAGE_PATH || '../storage', 'uploads', `${shortId}_${uploadRecord.fileName}`);
    
    // Ensure uploads directory exists
    await fs.mkdir(path.dirname(finalPath), { recursive: true });

    // Combine chunks
    const writeStream = require('fs').createWriteStream(finalPath);
    for (let i = 0; i < uploadRecord.totalChunks; i++) {
      const chunkPath = path.join(tempDir, `chunk_${i}`);
      const chunkData = await fs.readFile(chunkPath);
      writeStream.write(chunkData);
      await fs.unlink(chunkPath); // Clean up chunk
    }
    writeStream.end();

    // Clean up temp directory
    await fs.rmdir(tempDir);

    // Create transfer record
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + parseInt(process.env.LINK_EXPIRY_DAYS) || 7);

    const transfer = new Transfer({
      shortId,
      fileName: uploadRecord.fileName,
      fileSize: uploadRecord.fileSize,
      mimeType: uploadRecord.mimeType,
      filePath: finalPath,
      expiresAt
    });

    await transfer.save();

    // Update upload status
    uploadRecord.status = 'completed';
    await uploadRecord.save();

    const baseUrl = req.protocol + '://' + req.get('host');
    res.json({
      success: true,
      data: {
        shortId,
        downloadUrl: `${baseUrl}/d/${shortId}`
      }
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;