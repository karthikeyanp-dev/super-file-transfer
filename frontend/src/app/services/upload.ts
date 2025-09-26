import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable, BehaviorSubject, firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';

export interface UploadProgress {
  uploadId: string;
  fileName: string;
  fileSize: number;
  progress: number;
  speed: string;
  status: 'initiated' | 'uploading' | 'completed' | 'failed' | 'paused';
  chunksCompleted: number;
  totalChunks: number;
  error?: string;
}

export interface UploadInitResponse {
  success: boolean;
  data: {
    uploadId: string;
    chunkSize: number;
    maxConcurrency: number;
  };
}

export interface UploadCompleteResponse {
  success: boolean;
  data: {
    shortId: string;
    downloadUrl: string;
  };
}

@Injectable({
  providedIn: 'root'
})
export class UploadService {
  private uploadProgress = new BehaviorSubject<UploadProgress | null>(null);
  
  public uploadProgress$ = this.uploadProgress.asObservable();

  constructor(private http: HttpClient) {}

  /**
   * Initiate a new chunked upload
   */
  initiateUpload(file: File): Observable<UploadInitResponse> {
    const payload = {
      fileName: file.name,
      fileSize: file.size,
      mimeType: file.type
    };

    return this.http.post<UploadInitResponse>(`${environment.apiUrl}/uploads/initiate`, payload);
  }

  /**
   * Upload a file with chunking support
   */
  async uploadFile(file: File): Promise<UploadCompleteResponse> {
    console.log(`🚀 Starting upload for file: ${file.name}, size: ${file.size} bytes`);
    
    try {
      // Initiate upload
      console.log('📡 Initiating upload...');
      const initResponse = await firstValueFrom(this.initiateUpload(file));
      console.log('📡 Initiate response:', initResponse);
      
      if (!initResponse || !initResponse.success) {
        throw new Error('Failed to initiate upload');
      }

      const { uploadId, chunkSize, maxConcurrency } = initResponse.data;
      const totalChunks = Math.ceil(file.size / chunkSize);
      
      console.log(`📊 Upload parameters: uploadId=${uploadId}, chunkSize=${chunkSize}, totalChunks=${totalChunks}, maxConcurrency=${maxConcurrency}`);

      // Initialize progress
      const progress: UploadProgress = {
        uploadId,
        fileName: file.name,
        fileSize: file.size,
        progress: 0,
        speed: '0 KB/s',
        status: 'initiated',
        chunksCompleted: 0,
        totalChunks
      };
      
      this.uploadProgress.next(progress);

      // Upload chunks
      console.log('📤 Starting chunk uploads...');
      await this.uploadChunks(file, uploadId, chunkSize, maxConcurrency, progress);
      console.log('✅ All chunks uploaded successfully');

      // Complete upload
      console.log('🏁 Completing upload...');
      const completeResponse = await firstValueFrom(this.completeUpload(uploadId));
      console.log('🏁 Complete response:', completeResponse);
      
      if (!completeResponse || !completeResponse.success) {
        throw new Error('Failed to complete upload');
      }

      progress.status = 'completed';
      progress.progress = 100;
      this.uploadProgress.next(progress);

      console.log('🎉 Upload completed successfully!', completeResponse);
      return completeResponse;
    } catch (error) {
      const currentProgress = this.uploadProgress.value;
      if (currentProgress) {
        currentProgress.status = 'failed';
        currentProgress.error = error instanceof Error ? error.message : 'Upload failed';
        this.uploadProgress.next(currentProgress);
      }
      throw error;
    }
  }

  /**
   * Upload chunks with concurrency control
   */
  private async uploadChunks(
    file: File, 
    uploadId: string, 
    chunkSize: number, 
    maxConcurrency: number,
    progress: UploadProgress
  ): Promise<void> {
    const totalChunks = Math.ceil(file.size / chunkSize);
    const startTime = Date.now();
    let completedChunks = 0;
    let uploadedBytes = 0;

    progress.status = 'uploading';
    this.uploadProgress.next(progress);

    console.log(`Starting upload of ${totalChunks} chunks with max concurrency ${maxConcurrency}`);

    // For debugging, let's use sequential uploads first to isolate the issue
    for (let chunkIndex = 0; chunkIndex < totalChunks; chunkIndex++) {
      try {
        console.log(`Uploading chunk ${chunkIndex + 1}/${totalChunks}`);
        await this.uploadChunk(file, uploadId, chunkIndex, chunkSize);
        
        // Update progress
        completedChunks++;
        uploadedBytes += Math.min(chunkSize, file.size - chunkIndex * chunkSize);
        
        const elapsed = (Date.now() - startTime) / 1000;
        const speed = elapsed > 0 ? this.formatSpeed(uploadedBytes / elapsed) : '0 KB/s';
        
        progress.progress = Math.round((completedChunks / totalChunks) * 100);
        progress.speed = speed;
        progress.chunksCompleted = completedChunks;
        
        console.log(`Chunk ${chunkIndex} completed. Progress: ${progress.progress}%`);
        this.uploadProgress.next(progress);
        
      } catch (error) {
        console.error(`Failed to upload chunk ${chunkIndex}:`, error);
        throw error;
      }
    }

    console.log('All chunks uploaded successfully');
  }

  /**
   * Upload a single chunk
   */
  private uploadChunk(file: File, uploadId: string, chunkIndex: number, chunkSize: number): Promise<void> {
    return new Promise((resolve, reject) => {
      const start = chunkIndex * chunkSize;
      const end = Math.min(start + chunkSize, file.size);
      const chunk = file.slice(start, end);

      const formData = new FormData();
      formData.append('chunk', chunk);

      console.log(`Uploading chunk ${chunkIndex}, size: ${chunk.size} bytes`);

      const subscription = this.http.put(
        `${environment.apiUrl}/uploads/${uploadId}/chunks/${chunkIndex}`,
        formData,
        {
          // Add timeout and response type
          reportProgress: true,
          responseType: 'json'
        }
      ).subscribe({
        next: (response) => {
          console.log(`Chunk ${chunkIndex} uploaded successfully:`, response);
          subscription.unsubscribe();
          resolve();
        },
        error: (error) => {
          console.error(`Chunk ${chunkIndex} upload failed:`, error);
          subscription.unsubscribe();
          reject(error);
        }
      });

      // Add timeout to prevent hanging requests
      setTimeout(() => {
        if (!subscription.closed) {
          console.warn(`Chunk ${chunkIndex} upload timeout after 60 seconds`);
          subscription.unsubscribe();
          reject(new Error(`Upload timeout for chunk ${chunkIndex}`));
        }
      }, 60000); // 60 second timeout
    });
  }

  /**
   * Complete upload
   */
  completeUpload(uploadId: string): Observable<UploadCompleteResponse> {
    return this.http.patch<UploadCompleteResponse>(`${environment.apiUrl}/uploads/${uploadId}/complete`, {});
  }

  /**
   * Format upload speed
   */
  private formatSpeed(bytesPerSecond: number): string {
    if (bytesPerSecond < 1024) {
      return `${Math.round(bytesPerSecond)} B/s`;
    } else if (bytesPerSecond < 1024 * 1024) {
      return `${Math.round(bytesPerSecond / 1024)} KB/s`;
    } else {
      return `${Math.round(bytesPerSecond / (1024 * 1024))} MB/s`;
    }
  }

  /**
   * Clear upload progress
   */
  clearProgress(): void {
    this.uploadProgress.next(null);
  }
}