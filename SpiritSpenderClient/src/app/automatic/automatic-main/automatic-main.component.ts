import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { AxisSignalRService } from '../../shared/services/signal-r/axis-signal-r.service';
import { MachineSignalRService } from '../../shared/services/signal-r/machine-signal-r.service';
import { ShotGlassPositionsApiService } from '../../shared/services/shot-glass-positions-api.service';
import { PositionSettting, Quantity } from '../../shared/types/position-settings';
import { AutomaticApiService } from '../services/automatic-api.service';
import { AutomaticActionsComponent } from './automatic-actions/automatic-actions.component';
import { countShots, describeMachine, isPositionKnown, needsReference } from './describe-machine';
import { isSamePosition } from './machine-twin/machine-geometry';
import { MachineTwinComponent } from './machine-twin/machine-twin.component';

@Component({
  selector: 'app-automatic-main',
  imports: [AutomaticActionsComponent, MachineTwinComponent, MatButtonModule],
  templateUrl: './automatic-main.component.html',
  styleUrl: './automatic-main.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AutomaticMainComponent {
  private readonly automaticApiService = inject(AutomaticApiService);
  private readonly positionsApiService = inject(ShotGlassPositionsApiService);
  private readonly machine = inject(MachineSignalRService);

  protected readonly settings = signal<PositionSettting[]>([]);
  protected readonly state = this.machine.state;
  protected readonly position = inject(AxisSignalRService).position;

  protected readonly glassBelowBottle = computed(() => {
    const position = this.position();
    return position && isPositionKnown(this.state())
      ? this.settings().find(setting => isSamePosition(setting.position, position))?.number
      : undefined;
  });
  protected readonly description = computed(() => describeMachine(this.state(), this.glassBelowBottle(), this.settings()));
  protected readonly coordinates = computed(() => {
    const position = this.position();
    return position && isPositionKnown(this.state())
      ? { x: `${position.x.Value.toFixed(1)} mm`, y: `${position.y.Value.toFixed(1)} mm` }
      : { x: 'unknown', y: 'unknown' };
  });
  protected readonly canPour = computed(() => this.state()?.automatic === 'Ready' && countShots(this.settings()) > 0);

  protected readonly isReferenceNeeded = computed(() => needsReference(this.state()));

  constructor() {
    // Also loads the glasses when the server was not reachable at first
    effect(() => {
      if (this.machine.isConnected()) {
        void this.loadSettings();
      }
    });
  }

  protected setQuantity(positionNumber: number, quantity: Quantity): void {
    this.settings.update(settings =>
      settings.map(setting => setting.number === positionNumber ? { ...setting, quantity } : setting));
  }

  protected async releaseTheSpirit(): Promise<void> {
    await this.automaticApiService.releaseTheSpirit();
  }

  protected async clearGlasses(): Promise<void> {
    this.settings.set(await this.positionsApiService.clearPositions());
  }

  private async loadSettings(): Promise<void> {
    try {
      this.settings.set(await this.positionsApiService.getPositionSettings());
    } catch (error) {
      console.error(error);
    }
  }
}
