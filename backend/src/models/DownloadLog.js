const mongoose = require('mongoose');

const downloadLogSchema = new mongoose.Schema({
  shortId: {
    type: String,
    required: true,
    index: true
  },
  ipAddress: {
    type: String,
    required: true
  },
  userAgent: {
    type: String,
    required: true
  },
  downloadedAt: {
    type: Date,
    default: Date.now,
    index: true
  },
  bytesTransferred: {
    type: Number,
    required: true
  }
});

// Compound index for analytics queries
downloadLogSchema.index({ shortId: 1, downloadedAt: -1 });

// Index for cleanup operations (optional - logs can be kept for analytics)
downloadLogSchema.index({ downloadedAt: 1 });

module.exports = mongoose.model('DownloadLog', downloadLogSchema);