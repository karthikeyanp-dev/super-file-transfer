import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { TransferService, FileMetadata, EmailShareRequest } from '../../services/transfer';

@Component({
  selector: 'app-share',
  imports: [CommonModule, FormsModule],
  templateUrl: './share.html',
  styleUrl: './share.scss'
})
export class ShareComponent implements OnInit {
  shortId: string = '';
  fileMetadata: FileMetadata | null = null;
  loading: boolean = true;
  error: string | null = null;
  
  // Share via link
  downloadUrl: string = '';
  linkCopied: boolean = false;
  
  // Share via email
  emailRecipients: string = '';
  emailMessage: string = '';
  emailSending: boolean = false;
  emailSent: boolean = false;
  emailError: string | null = null;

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
          this.error = response.error || 'Failed to load file information';
        }
        this.loading = false;
      },
      error: (error) => {
        this.error = error.error?.error || 'Failed to load file information';
        this.loading = false;
      }
    });
  }

  async copyDownloadLink(): Promise<void> {
    try {
      const success = await this.transferService.copyToClipboard(this.downloadUrl);
      if (success) {
        this.linkCopied = true;
        setTimeout(() => this.linkCopied = false, 3000);
      }
    } catch (error) {
      console.error('Failed to copy link:', error);
    }
  }

  shareViaEmail(): void {
    if (!this.emailRecipients.trim()) {
      this.emailError = 'Please enter at least one email address';
      return;
    }

    // Parse and validate email addresses
    const recipients = this.emailRecipients
      .split(/[,;\n]/)
      .map(email => email.trim())
      .filter(email => email.length > 0);
    
    const invalidEmails = recipients.filter(email => !this.transferService.isValidEmail(email));
    if (invalidEmails.length > 0) {
      this.emailError = `Invalid email addresses: ${invalidEmails.join(', ')}`;
      return;
    }

    const emailData: EmailShareRequest = {
      recipients,
      message: this.emailMessage.trim() || undefined
    };

    this.emailSending = true;
    this.emailError = null;

    this.transferService.shareViaEmail(this.shortId, emailData).subscribe({
      next: (response) => {
        if (response.success) {
          this.emailSent = true;
          this.emailRecipients = '';
          this.emailMessage = '';
        } else {
          this.emailError = response.error || 'Failed to send email';
        }
        this.emailSending = false;
      },
      error: (error) => {
        this.emailError = error.error?.error || 'Failed to send email';
        this.emailSending = false;
      }
    });
  }

  downloadFile(): void {
    window.open(this.downloadUrl, '_blank');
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
}
