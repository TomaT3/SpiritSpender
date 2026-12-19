import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconRegistry } from '@angular/material/icon';
import { MatTabsModule } from '@angular/material/tabs';
import { MatToolbarModule } from '@angular/material/toolbar';
import { DomSanitizer } from '@angular/platform-browser';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { ReleaseNotesDialogData } from './dialogs/release-notes-dialog/release-notes-dialog-data';
import { ReleaseNotesDialogComponent } from './dialogs/release-notes-dialog/release-notes-dialog.component';
import { VersionInformationApiService } from './shared/services/version-information-api.service';
import { VersionInformation } from './shared/types/versioin-information';

const ICONS = ['oneShotIcon', 'emptyPositionIcon', 'referenceAllAxisIcon', 'bottleChangePositionIcon'];

@Component({
  selector: 'app-root',
  imports: [MatButtonModule, MatTabsModule, MatToolbarModule, RouterLink, RouterLinkActive, RouterOutlet],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AppComponent implements OnInit {
  private readonly versionApiService = inject(VersionInformationApiService);
  private readonly dialog = inject(MatDialog);

  protected readonly navLinks = [
    { label: 'Automatic', path: '/automatic' },
    { label: 'Setup', path: '/setup' }
  ];
  protected readonly versionInformation = signal<VersionInformation | undefined>(undefined);

  constructor() {
    const iconRegistry = inject(MatIconRegistry);
    const sanitizer = inject(DomSanitizer);
    for (const icon of ICONS) {
      iconRegistry.addSvgIcon(icon, sanitizer.bypassSecurityTrustResourceUrl(`assets/icons/${icon}.svg`));
    }
  }

  async ngOnInit(): Promise<void> {
    try {
      this.versionInformation.set(await this.versionApiService.getVersionInformation());
    } catch (error) {
      console.error(error);
    }
  }

  protected openReleaseNotesDialog(): void {
    this.dialog.open<ReleaseNotesDialogComponent, ReleaseNotesDialogData>(ReleaseNotesDialogComponent, {
      data: { releaseNotesUrl: this.versionInformation()?.releaseNotesUrl }
    });
  }
}
