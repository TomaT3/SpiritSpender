import { ChangeDetectionStrategy, Component, inject, viewChild } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { UnitsComponent } from '../../shared/controls/units/units.component';
import { AxisSignalRService } from '../../shared/services/signal-r/axis-signal-r.service';
import { AutomaticApiService } from '../services/automatic-api.service';
import { AutomaticActionsComponent } from './automatic-actions/automatic-actions.component';
import { AutomaticPositionsComponent } from './automatic-positions/automatic-positions.component';

@Component({
  selector: 'app-automatic-main',
  imports: [AutomaticActionsComponent, AutomaticPositionsComponent, MatButtonModule, UnitsComponent],
  templateUrl: './automatic-main.component.html',
  styleUrl: './automatic-main.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AutomaticMainComponent {
  private readonly automaticApiService = inject(AutomaticApiService);
  private readonly automaticPositions = viewChild.required(AutomaticPositionsComponent);

  protected readonly currentPosition = inject(AxisSignalRService).position;

  protected async releaseTheSpirit(): Promise<void> {
    await this.automaticApiService.releaseTheSpirit();
  }

  protected async clearSpiritPositions(): Promise<void> {
    await this.automaticPositions().clearPositions();
  }
}
