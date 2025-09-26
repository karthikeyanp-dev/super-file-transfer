import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

export interface FileMetadata {
  shortId: string;
  fileName: string;
  fileSize: number;
  mimeType: string;
  expiresAt: string;
  downloadCount: number;
}

export interface EmailShareRequest {
  recipients: string[];
  message?: string;
}

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  error?: string;
}

@Injectable({
  providedIn: 'root'
})
export class TransferService {

  constructor(private http: HttpClient) {}

  /**
   * Get file metadata by short ID
   */
  getFileMetadata(shortId: string): Observable<ApiResponse<FileMetadata>> {
    return this.http.get<ApiResponse<FileMetadata>>(`${environment.apiUrl}/transfers/${shortId}/meta`);
  }

  /**
   * Share file via email
   */
  shareViaEmail(shortId: string, emailData: EmailShareRequest): Observable<ApiResponse<{sent: boolean, recipients: number}>> {
    return this.http.post<ApiResponse<{sent: boolean, recipients: number}>>(`${environment.apiUrl}/transfers/${shortId}/email`, emailData);
  }

  /**
   * Get download URL
   */
  getDownloadUrl(shortId: string): string {
    return `${environment.apiUrl.replace('/api', '')}/d/${shortId}`;
  }

  /**
   * Copy text to clipboard
   */
  copyToClipboard(text: string): Promise<boolean> {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text)
        .then(() => true)
        .catch(() => false);
    } else {
      // Fallback for older browsers
      const textArea = document.createElement('textarea');
      textArea.value = text;
      textArea.style.position = 'fixed';
      textArea.style.left = '-999999px';
      textArea.style.top = '-999999px';
      document.body.appendChild(textArea);
      textArea.focus();
      textArea.select();
      
      try {
        const result = document.execCommand('copy');
        document.body.removeChild(textArea);
        return Promise.resolve(result);
      } catch (error) {
        document.body.removeChild(textArea);
        return Promise.resolve(false);
      }
    }
  }

  /**
   * Format file size
   */
  formatFileSize(bytes: number): string {
    if (bytes === 0) return '0 Bytes';
    
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }

  /**
   * Format expiry date
   */
  formatExpiryDate(expiryDate: string): string {
    const date = new Date(expiryDate);
    const now = new Date();
    const diffTime = date.getTime() - now.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    
    if (diffDays < 0) {
      return 'Expired';
    } else if (diffDays === 0) {
      return 'Expires today';
    } else if (diffDays === 1) {
      return 'Expires tomorrow';
    } else {
      return `Expires in ${diffDays} days`;
    }
  }

  /**
   * Validate email address
   */
  isValidEmail(email: string): boolean {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  }
}