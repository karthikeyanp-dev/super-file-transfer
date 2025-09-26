import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { TransferService, FileMetadata } from '../../services/transfer';

@Component({
  selector: 'app-download',
  imports: [CommonModule],
  templateUrl: './download.html',
  styleUrl: './download.scss'
})
export class DownloadComponent implements OnInit {
  shortId: string = '';
  fileMetadata: FileMetadata | null = null;
  loading: boolean = true;
  error: string | null = null;
  downloadUrl: string = '';
  downloading: boolean = false;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private transferService: TransferService
  ) {}

  ngOnInit(): void {
    this.shortId = this.route.snapshot.paramMap.get('shortId') || '';
    if (this.shortId) {
      this.loadFileMetadata();
      this.downloadUrl = this.transferService.getDownloadUrl(this.shortId);
    } else {
      this.error = 'Invalid file ID';
      this.loading = false;
    }
  }

  private loadFileMetadata(): void {
    this.loading = true;
    this.transferService.getFileMetadata(this.shortId).subscribe({
      next: (response) => {
        if (response.success) {
          this.fileMetadata = response.data;
        } else {
          this.error = response.error || 'File not found or has expired';
        }
        this.loading = false;
      },
      error: (error) => {
        console.error('Error loading file metadata:', error);
        if (error.status === 404) {
          this.error = 'File not found or has expired';
        } else {
          this.error = error.error?.error || 'Failed to load file information';
        }
        this.loading = false;
      }
    });
  }

  downloadFile(): void {
    this.downloading = true;
    
    // Create a temporary link element to trigger download
    const link = document.createElement('a');
    link.href = this.downloadUrl;
    link.download = this.fileMetadata?.fileName || 'download';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    
    // Reset downloading state after a short delay
    setTimeout(() => {
      this.downloading = false;
    }, 2000);
  }

  openInNewTab(): void {
    window.open(this.downloadUrl, '_blank');
  }

  copyDownloadLink(): Promise<boolean> {
    return this.transferService.copyToClipboard(this.downloadUrl);
  }

  uploadNewFile(): void {
    this.router.navigate(['/upload']);
  }

  formatFileSize(bytes: number): string {
    return this.transferService.formatFileSize(bytes);
  }

  formatExpiryDate(expiryDate: string): string {
    return this.transferService.formatExpiryDate(expiryDate);
  }

  getFileIcon(mimeType: string): string {
    if (mimeType.startsWith('image/')) return '🖼️';
    if (mimeType.startsWith('video/')) return '🎥';
    if (mimeType.startsWith('audio/')) return '🎧';
    if (mimeType.includes('pdf')) return '📄';
    if (mimeType.includes('zip') || mimeType.includes('rar') || mimeType.includes('7z')) return '🗜️';
    if (mimeType.includes('doc') || mimeType.includes('docx')) return '📄';
    if (mimeType.includes('xls') || mimeType.includes('xlsx')) return '📊';
    if (mimeType.includes('ppt') || mimeType.includes('pptx')) return '📊';
    return '📁';
  }
}
