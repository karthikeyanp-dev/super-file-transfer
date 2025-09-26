export const environment = {
  production: true,
  apiUrl: '/api', // Will use the same domain in production
  uploadConfig: {
    maxFileSize: 5 * 1024 * 1024 * 1024, // 5GB in bytes
    chunkSize: 16 * 1024 * 1024, // 16MB in bytes
    maxConcurrentChunks: 4,
    retryAttempts: 3,
    retryDelay: 1000 // milliseconds
  },
  linkConfig: {
    expiryDays: 7,
    baseUrl: window.location.origin
  }
};