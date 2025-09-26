import { Component, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { UploadService, UploadProgress, UploadCompleteResponse } from '../../services/upload';

@Component({
  selector: 'app-upload',
  imports: [CommonModule],
  templateUrl: './upload.html',
  styleUrl: './upload.scss'
})
export class UploadComponent implements OnDestroy {
  isDragOver = false;
  isUploading = false;
  uploadProgress: UploadProgress | null = null;
  uploadResult: UploadCompleteResponse | null = null;
  error: string | null = null;
  
  private uploadSubscription: Subscription;

  constructor(
    private uploadService: UploadService,
    private router: Router
  ) {
    this.uploadSubscription = this.uploadService.uploadProgress$.subscribe(
      progress => {
        this.uploadProgress = progress;
        this.isUploading = progress?.status === 'uploading' || progress?.status === 'initiated';
      }
    );
  }

  ngOnDestroy(): void {
    if (this.uploadSubscription) {
      this.uploadSubscription.unsubscribe();
    }
  }

  onDragOver(event: DragEvent): void {
    event.preventDefault();
    this.isDragOver = true;
  }

  onDragLeave(event: DragEvent): void {
    event.preventDefault();
    this.isDragOver = false;
  }

  onDrop(event: DragEvent): void {
    event.preventDefault();
    this.isDragOver = false;
    
    const files = event.dataTransfer?.files;
    if (files && files.length > 0) {
      this.handleFileUpload(files[0]);
    }
  }

  onFileSelected(event: Event): void {
    const target = event.target as HTMLInputElement;
    if (target.files && target.files.length > 0) {
      this.handleFileUpload(target.files[0]);
    }
  }

  async handleFileUpload(file: File): Promise<void> {
    try {
      this.error = null;
      this.uploadResult = null;
      
      // Validate file size
      const maxSize = 5 * 1024 * 1024 * 1024; // 5GB
      if (file.size > maxSize) {
        this.error = 'File size exceeds 5GB limit';
        return;
      }

      this.isUploading = true;
      const result = await this.uploadService.uploadFile(file);
      this.uploadResult = result;
      this.isUploading = false;
      
      // Navigate to share page
      setTimeout(() => {
        this.router.navigate(['/share', result.data.shortId]);
      }, 2000);
      
    } catch (error) {
      this.error = error instanceof Error ? error.message : 'Upload failed';
      this.isUploading = false;
    }
  }

  formatFileSize(bytes: number): string {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }

  resetUpload(): void {
    this.uploadService.clearProgress();
    this.uploadResult = null;
    this.error = null;
    this.isUploading = false;
  }
}
