const express = require('express');
const { body, validationResult } = require('express-validator');
const Transfer = require('../models/Transfer');
const DownloadLog = require('../models/DownloadLog');
const nodemailer = require('nodemailer');
const path = require('path');
const fs = require('fs');

const router = express.Router();

// Configure email transporter
const createEmailTransporter = () => {
  return nodemailer.createTransporter({
    host: process.env.SMTP_HOST,
    port: parseInt(process.env.SMTP_PORT) || 587,
    secure: false, // true for 465, false for other ports
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS
    }
  });
};

// @route   GET /api/transfers/:shortId/meta
// @desc    Get file metadata for download page
// @access  Public
router.get('/:shortId/meta', async (req, res, next) => {
  try {
    const { shortId } = req.params;

    const transfer = await Transfer.findOne({ shortId });
    if (!transfer) {
      return res.status(404).json({
        success: false,
        error: 'File not found or has expired'
      });
    }

    // Check if file exists on disk
    if (!fs.existsSync(transfer.filePath)) {
      return res.status(404).json({
        success: false,
        error: 'File not found on server'
      });
    }

    res.json({
      success: true,
      data: {
        shortId: transfer.shortId,
        fileName: transfer.fileName,
        fileSize: transfer.fileSize,
        mimeType: transfer.mimeType,
        expiresAt: transfer.expiresAt,
        downloadCount: transfer.downloadCount
      }
    });
  } catch (error) {
    next(error);
  }
});

// @route   POST /api/transfers/:shortId/email
// @desc    Send download link via email
// @access  Public
router.post('/:shortId/email',
  [
    body('recipients').isArray().withMessage('Recipients must be an array'),
    body('recipients.*').isEmail().withMessage('All recipients must be valid email addresses'),
    body('message').optional().isLength({ max: 500 }).withMessage('Message must be less than 500 characters')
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

      const { shortId } = req.params;
      const { recipients, message = '' } = req.body;

      // Find transfer
      const transfer = await Transfer.findOne({ shortId });
      if (!transfer) {
        return res.status(404).json({
          success: false,
          error: 'File not found or has expired'
        });
      }

      // Create email transporter
      const transporter = createEmailTransporter();

      // Prepare email content
      const baseUrl = req.protocol + '://' + req.get('host');
      const downloadUrl = `${baseUrl}/d/${shortId}`;
      
      const emailTemplate = `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2>File Shared with You</h2>
          <p>Someone has shared a file with you through Super File Transfer.</p>
          
          <div style="background-color: #f5f5f5; padding: 20px; border-radius: 8px; margin: 20px 0;">
            <h3>File Details:</h3>
            <p><strong>File Name:</strong> ${transfer.fileName}</p>
            <p><strong>File Size:</strong> ${(transfer.fileSize / (1024 * 1024)).toFixed(2)} MB</p>
            <p><strong>Expires:</strong> ${new Date(transfer.expiresAt).toLocaleDateString()}</p>
          </div>
          
          ${message ? `<div style="background-color: #e8f4f8; padding: 15px; border-radius: 8px; margin: 20px 0;">
            <h4>Message from sender:</h4>
            <p>${message}</p>
          </div>` : ''}
          
          <div style="text-align: center; margin: 30px 0;">
            <a href="${downloadUrl}" style="background-color: #007bff; color: white; padding: 12px 24px; text-decoration: none; border-radius: 5px; display: inline-block;">
              Download File
            </a>
          </div>
          
          <p style="color: #666; font-size: 12px;">
            This link will expire on ${new Date(transfer.expiresAt).toLocaleDateString()}. 
            If you're having trouble with the download link, copy and paste this URL into your browser: ${downloadUrl}
          </p>
        </div>
      `;

      // Send email to all recipients
      const mailOptions = {
        from: process.env.MAIL_FROM,
        to: recipients.join(', '),
        subject: `File Shared: ${transfer.fileName}`,
        html: emailTemplate
      };

      await transporter.sendMail(mailOptions);

      res.json({
        success: true,
        data: {
          sent: true,
          recipients: recipients.length
        }
      });
    } catch (error) {
      next(error);
    }
  }
);

// @route   GET /d/:shortId
// @desc    Download file by short ID
// @access  Public
router.get('/d/:shortId', async (req, res, next) => {
  try {
    const { shortId } = req.params;

    const transfer = await Transfer.findOne({ shortId });
    if (!transfer) {
      return res.status(404).json({
        success: false,
        error: 'File not found or has expired'
      });
    }

    // Check if file exists
    if (!fs.existsSync(transfer.filePath)) {
      return res.status(404).json({
        success: false,
        error: 'File not found on server'
      });
    }

    const fileStat = fs.statSync(transfer.filePath);
    const fileSize = fileStat.size;

    // Handle range requests for resumable downloads
    const range = req.headers.range;
    if (range) {
      const parts = range.replace(/bytes=/, '').split('-');
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;
      const chunksize = (end - start) + 1;

      const fileStream = fs.createReadStream(transfer.filePath, { start, end });

      res.writeHead(206, {
        'Content-Range': `bytes ${start}-${end}/${fileSize}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': chunksize,
        'Content-Type': transfer.mimeType,
        'Content-Disposition': `attachment; filename="${transfer.fileName}"`
      });

      fileStream.pipe(res);
    } else {
      // Full file download
      res.writeHead(200, {
        'Accept-Ranges': 'bytes',
        'Content-Length': fileSize,
        'Content-Type': transfer.mimeType,
        'Content-Disposition': `attachment; filename="${transfer.fileName}"`
      });

      const fileStream = fs.createReadStream(transfer.filePath);
      fileStream.pipe(res);
    }

    // Log download
    const downloadLog = new DownloadLog({
      shortId,
      ipAddress: req.ip || req.connection.remoteAddress,
      userAgent: req.headers['user-agent'] || 'Unknown',
      bytesTransferred: fileSize
    });

    await downloadLog.save();

    // Increment download count
    await Transfer.findByIdAndUpdate(transfer._id, { 
      $inc: { downloadCount: 1 }
    });

  } catch (error) {
    next(error);
  }
});

module.exports = router;