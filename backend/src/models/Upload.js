const mongoose = require('mongoose');

const uploadSchema = new mongoose.Schema({
  uploadId: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  fileName: {
    type: String,
    required: true
  },
  fileSize: {
    type: Number,
    required: true
  },
  mimeType: {
    type: String,
    required: true
  },
  chunkSize: {
    type: Number,
    required: true,
    default: 8 * 1024 * 1024 // 8MB
  },
  totalChunks: {
    type: Number,
    required: true
  },
  receivedChunks: [{
    type: Number
  }],
  status: {
    type: String,
    enum: ['initiated', 'uploading', 'completed', 'failed'],
    default: 'initiated'
  },
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
});

// Update the updatedAt field before saving
uploadSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

// Index for cleanup operations
uploadSchema.index({ createdAt: 1 });

module.exports = mongoose.model('Upload', uploadSchema);