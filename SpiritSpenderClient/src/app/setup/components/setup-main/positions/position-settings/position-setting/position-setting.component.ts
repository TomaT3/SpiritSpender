import { ChangeDetectionStrategy, Component, inject, input, linkedSignal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { UnitsComponent } from '../../../../../../shared/controls/units/units.component';
import { ShotGlassPositionsApiService } from '../../../../../../shared/services/shot-glass-positions-api.service';
import { Position } from '../../../../../../shared/types/position-settings';

@Component({
  selector: 'app-position-setting',
  imports: [MatButtonModule, UnitsComponent],
  templateUrl: './position-setting.component.html',
  styleUrl: './position-setting.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class PositionSettingComponent {
  private readonly positionsApiService = inject(ShotGlassPositionsApiService);

  readonly positionNumber = input.required<number>();
  readonly initialPosition = input.required<Position>();

  protected readonly position = linkedSignal(() => this.initialPosition());
  protected readonly newPosition = linkedSignal(() => this.position());

  protected changePosition(change: Partial<Position>): void {
    this.newPosition.update(position => ({ ...position, ...change }));
  }

  protected async setPositionValue(): Promise<void> {
    await this.positionsApiService.updatePosition(this.positionNumber(), this.newPosition());
    this.position.set(await this.positionsApiService.getPosition(this.positionNumber()));
  }

  protected async driveToPosition(): Promise<void> {
    await this.positionsApiService.driveToPosition(this.positionNumber());
  }
}
