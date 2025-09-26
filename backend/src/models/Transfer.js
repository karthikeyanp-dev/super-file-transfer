const mongoose = require('mongoose');

const transferSchema = new mongoose.Schema({
  shortId: {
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
  filePath: {
    type: String,
    required: true
  },
  downloadCount: {
    type: Number,
    default: 0
  },
  expiresAt: {
    type: Date,
    required: true,
    index: { expireAfterSeconds: 0 } // TTL index for automatic deletion
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

// Compound index for efficient queries
transferSchema.index({ shortId: 1, expiresAt: 1 });

module.exports = mongoose.model('Transfer', transferSchema);