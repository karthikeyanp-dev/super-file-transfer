export const environment = {
  production: false,
  apiUrl: 'http://localhost:3000/api',
  uploadConfig: {
    maxFileSize: 5 * 1024 * 1024 * 1024, // 5GB in bytes
    chunkSize: 16 * 1024 * 1024, // 16MB in bytes
    maxConcurrentChunks: 4,
    retryAttempts: 3,
    retryDelay: 1000 // milliseconds
  },
  linkConfig: {
    expiryDays: 7,
    baseUrl: 'http://localhost:4200'
  }
};