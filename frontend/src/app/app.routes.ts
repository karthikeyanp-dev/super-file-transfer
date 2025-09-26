import { Routes } from '@angular/router';
import { UploadComponent } from './components/upload/upload';
import { DownloadComponent } from './components/download/download';
import { ShareComponent } from './components/share/share';

export const routes: Routes = [
  { path: '', component: UploadComponent },
  { path: 'upload', component: UploadComponent },
  { path: 'd/:shortId', component: DownloadComponent },
  { path: 'share/:shortId', component: ShareComponent },
  { path: '**', redirectTo: '' }
];
