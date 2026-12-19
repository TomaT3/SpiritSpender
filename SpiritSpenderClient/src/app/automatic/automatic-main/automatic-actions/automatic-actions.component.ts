import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { AutomaticApiService } from '../../services/automatic-api.service';

@Component({
  selector: 'app-automatic-actions',
  imports: [MatButtonModule, MatIconModule],
  templateUrl: './automatic-actions.component.html',
  styleUrl: './automatic-actions.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AutomaticActionsComponent {
  private readonly automaticApiService = inject(AutomaticApiService);

  readonly isReferenceNeeded = input.required<boolean>();

  protected async referenceAllAxis(): Promise<void> {
    await this.automaticApiService.referenceAllAxis();
  }

  protected async goToBottleChangePosition(): Promise<void> {
    await this.automaticApiService.goToBottleChangePosition();
  }
}
