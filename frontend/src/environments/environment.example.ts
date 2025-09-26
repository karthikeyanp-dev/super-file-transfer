export const environment = {
  production: false,
  apiUrl: 'http://localhost:3000/api', // Backend API URL
  uploadConfig: {
    maxFileSize: 5 * 1024 * 1024 * 1024, // Maximum file size in bytes (5GB)
    chunkSize: 8 * 1024 * 1024, // Chunk size in bytes (8MB)
    maxConcurrentChunks: 4, // Maximum concurrent chunk uploads
    retryAttempts: 3, // Number of retry attempts for failed chunks
    retryDelay: 1000 // Delay between retries in milliseconds
  },
  linkConfig: {
    expiryDays: 7, // Link expiration in days
    baseUrl: 'http://localhost:4200' // Frontend base URL for sharing
  }
};