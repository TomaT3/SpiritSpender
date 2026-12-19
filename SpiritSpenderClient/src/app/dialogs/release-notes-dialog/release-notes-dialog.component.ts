import { NgOptimizedImage } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { ReleaseNotesDialogData } from './release-notes-dialog-data';

@Component({
  selector: 'app-release-notes-dialog',
  imports: [MatButtonModule, MatDialogModule, NgOptimizedImage],
  templateUrl: './release-notes-dialog.component.html',
  styleUrl: './release-notes-dialog.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ReleaseNotesDialogComponent {
  protected readonly dialogData = inject<ReleaseNotesDialogData>(MAT_DIALOG_DATA);
}
