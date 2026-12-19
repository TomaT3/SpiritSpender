import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { StatusLampApiService } from '../../../../services/status-lamp-api.service';

@Component({
  selector: 'app-status-lamp-actions',
  imports: [MatButtonModule],
  templateUrl: './status-lamp-actions.component.html',
  styleUrl: './status-lamp-actions.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class StatusLampActionsComponent {
  protected readonly api = inject(StatusLampApiService);
}
