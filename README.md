# Super File Transfer

A web-based file sharing application that enables users to upload large files reliably and share them via unique URLs or email. Built with Angular, Node.js, Express.js, and MongoDB.

## Features

- 🚀 Chunked file uploads up to 5GB
- 📊 Real-time progress tracking
- 🔄 Resume capability on connection interruption
- 🔗 Unique shareable links
- 📧 Email sharing functionality
- 🛡️ Secure file storage with automatic expiration
- 📱 Responsive design for mobile and desktop

## Tech Stack

- **Frontend**: Angular (latest stable)
- **Backend**: Node.js with Express.js
- **Database**: MongoDB
- **Storage**: Local filesystem (extensible to cloud storage)
- **Email**: SMTP integration via Nodemailer

## Prerequisites

- Node.js >= 18.0.0
- npm >= 8.0.0
- MongoDB (local or cloud instance)
- Angular CLI

## Quick Start

### 1. Install dependencies
```bash
npm run install:all
```

### 2. Environment Setup
Copy the example environment files and configure them:

```bash
# Backend environment
cp backend/.env.example backend/.env

# Frontend environment
cp frontend/src/environments/environment.example.ts frontend/src/environments/environment.ts
```

### 3. Start MongoDB
Make sure MongoDB is running on your system or configure the connection string in `backend/.env`

### 4. Run the application
```bash
# Development mode
npm run dev

# Production mode
npm run start
```

The application will be available at:
- Frontend: http://localhost:4200
- Backend API: http://localhost:3000

## Project Structure

```
super-file-transfer/
├── frontend/                 # Angular application
├── backend/                  # Node.js/Express API
├── storage/                  # File storage directory
│   ├── uploads/             # Uploaded files
│   └── temp/                # Temporary chunks
├── config/                  # Configuration files
├── docs/                    # Documentation
│   ├── api/                 # API documentation
│   └── PRD_FileTransfer.pdf # Product Requirements Document
└── package.json             # Root package configuration
```

## Development

### Available Scripts

- `npm run dev` - Start both frontend and backend in development mode
- `npm run build` - Build frontend for production
- `npm run test` - Run tests for both frontend and backend
- `npm run clean` - Clean all node_modules and build directories

### API Documentation

API documentation is available in the `docs/api/` directory.

### Configuration

See the environment configuration sections in both `backend/.env.example` and `frontend/src/environments/environment.example.ts` for all available configuration options.

## Security Features

- HTTPS enforcement
- Rate limiting
- File type validation
- CORS protection
- Automatic file expiration
- Anonymous uploads (no persistent user data)

## Performance

- Target: 80% bandwidth utilization
- Concurrent users: 50+ simultaneous uploads
- File size support: Up to 5GB
- Chunk size: 8MB (configurable)
- Parallel uploads: 4 concurrent chunks

## License

MIT License - see LICENSE file for details.