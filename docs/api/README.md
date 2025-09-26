# Super File Transfer API Documentation

## Overview

The Super File Transfer API provides endpoints for uploading large files using chunked transfer technology, generating shareable links, and managing file downloads.

## Base URL
- Development: `http://localhost:3000/api`
- Production: `https://your-domain.com/api`

## Upload Endpoints

### 1. Initiate Upload
**POST** `/uploads/initiate`

Initialize a new chunked upload session.

**Request Body:**
```json
{
  "fileName": "document.pdf",
  "fileSize": 52428800,
  "mimeType": "application/pdf"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "uploadId": "uuid-string",
    "chunkSize": 8388608,
    "maxConcurrency": 4
  }
}
```

### 2. Upload Chunk
**PUT** `/uploads/{uploadId}/chunks/{chunkNumber}`

Upload a file chunk.

**Headers:**
- `Content-Type: application/octet-stream`
- `X-Chunk-Hash: sha256-hash` (optional)

**Response:**
```json
{
  "success": true,
  "data": {
    "received": true,
    "chunkNumber": 1
  }
}
```

### 3. Upload Status
**GET** `/uploads/{uploadId}/status`

Get the current upload status.

**Response:**
```json
{
  "success": true,
  "data": {
    "uploadId": "uuid-string",
    "receivedChunks": [0, 1, 2, 5],
    "totalChunks": 10,
    "status": "uploading"
  }
}
```

### 4. Complete Upload
**PATCH** `/uploads/{uploadId}/complete`

Complete the upload and generate a download link.

**Response:**
```json
{
  "success": true,
  "data": {
    "shortId": "abc123xy",
    "downloadUrl": "https://domain.com/d/abc123xy"
  }
}
```

## Transfer Endpoints

### 1. File Metadata
**GET** `/transfers/{shortId}/meta`

Get file metadata for download page.

**Response:**
```json
{
  "success": true,
  "data": {
    "shortId": "abc123xy",
    "fileName": "document.pdf",
    "fileSize": 52428800,
    "mimeType": "application/pdf",
    "expiresAt": "2024-01-15T00:00:00.000Z",
    "downloadCount": 5
  }
}
```

### 2. Share via Email
**POST** `/transfers/{shortId}/email`

Send download link via email.

**Request Body:**
```json
{
  "recipients": ["user@example.com"],
  "message": "Please find the attached file"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "sent": true,
    "recipients": 1
  }
}
```

## Download Endpoint

### File Download
**GET** `/d/{shortId}`

Download the file. Supports HTTP range requests for resumable downloads.

**Headers:**
- `Range: bytes=0-1023` (optional for partial downloads)

## Error Responses

All endpoints return errors in the following format:

```json
{
  "success": false,
  "error": "Error message description"
}
```

Common error codes:
- `400` - Bad Request (validation errors)
- `404` - File not found or expired
- `413` - File too large
- `429` - Rate limit exceeded
- `500` - Internal server error

## Rate Limiting

- Upload initiation: 10 requests per hour per IP
- Chunk uploads: 1000 requests per hour per IP
- General API: 100 requests per 15 minutes per IP

## File Constraints

- Maximum file size: 5GB
- Chunk size: 8MB (configurable)
- Maximum concurrent chunks: 4
- Link expiration: 7 days (configurable)