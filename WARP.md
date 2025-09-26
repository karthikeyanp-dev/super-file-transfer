# WARP.md

This file provides guidance to WARP (warp.dev) when working with code in this repository.

## Project Overview

Super File Transfer is a web-based file sharing application that enables users to upload large files (up to 5GB) reliably using chunked upload technology. The system supports resume capability, real-time progress tracking, and secure file sharing via unique URLs or email.

## Architecture

### High-Level System Design

The application follows a **microservices-inspired monolith** architecture with clear separation between frontend and backend:

- **Frontend**: Angular single-page application (SPA) with standalone components
- **Backend**: Node.js/Express.js RESTful API with MongoDB for persistence
- **Storage**: Local filesystem with structured directory layout (extensible to cloud storage)
- **Communication**: HTTP REST API with chunked file upload protocol

### Core Components

#### Backend Architecture (`/backend/src/`)

1. **Upload Pipeline**
   - `models/Upload.js`: Tracks chunked upload sessions with state management
   - `models/Transfer.js`: Manages completed file transfers with TTL expiration
   - `routes/uploads.js`: Handles initiate→chunks→complete upload workflow
   - Uses **multer** with custom storage configuration for chunk handling

2. **Transfer Management**
   - `routes/transfers.js`: Handles file downloads, metadata retrieval, and email sharing
   - Implements automatic file expiration via MongoDB TTL indexes
   - Short ID generation for shareable URLs

3. **Security & Middleware**
   - `middleware/security.js`: Helmet, CORS, rate limiting per endpoint type
   - `middleware/errorHandler.js`: Centralized error handling with proper HTTP status codes
   - Multi-tier rate limiting: separate limits for upload initiation vs chunk uploads

#### Frontend Architecture (`/frontend/src/app/`)

1. **Service Layer**
   - `services/upload.ts`: Manages chunked upload protocol with concurrency control
   - `services/transfer.ts`: Handles file metadata, sharing, and utility functions
   - Uses RxJS for reactive state management and progress tracking

2. **Component Architecture**
   - Route-based components: `UploadComponent`, `DownloadComponent`, `ShareComponent`
   - Uses Angular standalone components (no NgModules)
   - Implements real-time progress tracking via BehaviorSubject observables

### Key Technical Patterns

#### Chunked Upload Protocol
1. **Initiate**: POST `/api/uploads/initiate` → returns `uploadId`, `chunkSize`, `maxConcurrency`
2. **Upload Chunks**: PUT `/api/uploads/{uploadId}/chunks/{chunkNumber}` (parallel uploads)
3. **Complete**: PATCH `/api/uploads/{uploadId}/complete` → returns shareable `shortId`

#### Data Flow
- Upload sessions tracked in MongoDB with chunk completion state
- Completed files moved to permanent storage with Transfer record
- File expiration handled automatically via MongoDB TTL indexes
- Email sharing via Nodemailer SMTP integration

## Development Commands

### Environment Setup
```bash
# Install all dependencies (root, backend, frontend)
npm run install:all

# Create required directories and check environment
node setup-dev.js

# Copy environment templates
cp backend/.env.example backend/.env
cp frontend/src/environments/environment.example.ts frontend/src/environments/environment.ts
```

### Development Workflow
```bash
# Start both frontend and backend in development mode with hot reload
npm run dev

# Start components individually
npm run dev:backend    # Backend with nodemon on :3000
npm run dev:frontend   # Frontend with ng serve on :4200

# Production mode
npm start
```

### Testing
```bash
# Run all tests (backend Jest + frontend Karma/Jasmine)
npm test

# Backend-specific testing
npm run test:backend
cd backend && npm run test:watch      # Watch mode
cd backend && npm run test:coverage   # Coverage report

# Frontend-specific testing
npm run test:frontend
cd frontend && ng test               # Watch mode with Karma
```

### Build & Deployment
```bash
# Build frontend for production
npm run build

# Clean all build artifacts and dependencies
npm run clean
```

### Database Operations
```bash
# Start MongoDB (ensure it's running before starting the app)
# Connection string configured in backend/.env: MONGO_URL

# The app creates indexes automatically on startup:
# - TTL index on Transfer.expiresAt for automatic file cleanup
# - Compound indexes for efficient queries
```

## Configuration

### Backend Environment Variables
Key variables in `backend/.env`:
- `MAX_FILE_SIZE_GB=50` - Maximum file size limit
- `CHUNK_SIZE_MB=32` - Upload chunk size (affects memory usage)
- `MAX_CONCURRENT_CHUNKS=4` - Parallel upload limit
- `LINK_EXPIRY_DAYS=7` - File auto-expiration period
- `MONGO_URL` - Database connection string
- `STORAGE_PATH=../storage` - File storage location

### Storage Structure
```
storage/
├── temp/           # Temporary chunks during upload
│   └── {uploadId}/
│       └── chunk_*
└── uploads/        # Completed files
    └── {shortId}/
        └── {filename}
```

## Debugging & Troubleshooting

### Common Development Issues

1. **Chunk Upload Failures**
   - Check `CHUNK_SIZE_MB` vs `MAX_FILE_SIZE_GB` ratio
   - Verify multer limits in `routes/uploads.js`
   - Review rate limiting configuration

2. **MongoDB Connection Issues**
   - Ensure MongoDB service is running
   - Verify `MONGO_URL` in backend/.env
   - Check database permissions and network connectivity

3. **CORS Issues**
   - Verify `CORS_ORIGIN` matches frontend URL
   - Check `middleware/security.js` CORS configuration

### Debug Endpoints
```bash
# Server health and configuration
GET /health
GET /debug/config

# Test upload without chunks
POST /api/test/upload
```

### Monitoring Upload Progress
The frontend service provides real-time upload progress via observables:
- Progress percentage, upload speed, chunks completed/total
- Error handling with resume capability
- Timeout handling (60s per chunk)

## Performance Considerations

- **Target Performance**: 80% bandwidth utilization, 50+ concurrent users
- **Chunk Size**: 32MB default (configurable) - balance between memory usage and network efficiency
- **Concurrency**: 4 parallel chunks default - tune based on server capacity
- **File Size Limits**: 5GB default, configurable up to 50GB
- **Storage**: Local filesystem (easily extensible to cloud storage services)

## Security Features

- Rate limiting per endpoint type (upload initiation vs chunks)
- File type validation and size limits
- HTTPS enforcement in production
- CORS protection with configurable origins
- Anonymous uploads (no persistent user data)
- Automatic file expiration with cleanup