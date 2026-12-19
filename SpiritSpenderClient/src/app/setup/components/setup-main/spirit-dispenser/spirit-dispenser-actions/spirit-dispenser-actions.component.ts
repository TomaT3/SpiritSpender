import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { SpiritDispenserApiService } from '../../../../services/spirit-dispenser-api.service';

@Component({
  selector: 'app-spirit-dispenser-actions',
  imports: [MatButtonModule],
  templateUrl: './spirit-dispenser-actions.component.html',
  styleUrl: './spirit-dispenser-actions.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class SpiritDispenserActionsComponent {
  protected readonly api = inject(SpiritDispenserApiService);
}
