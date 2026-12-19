import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { ShotGlassPositionsApiService } from '../../../shared/services/shot-glass-positions-api.service';
import { PositionSettting, Quantity } from '../../../shared/types/position-settings';
import { PositionQuantityComponent } from './position-quantity/position-quantity.component';

@Component({
  selector: 'app-automatic-positions',
  imports: [PositionQuantityComponent],
  templateUrl: './automatic-positions.component.html',
  styleUrl: './automatic-positions.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AutomaticPositionsComponent implements OnInit {
  private readonly positionsApiService = inject(ShotGlassPositionsApiService);

  protected readonly positionSettings = signal<PositionSettting[] | undefined>(undefined);

  async ngOnInit(): Promise<void> {
    try {
      this.positionSettings.set(await this.positionsApiService.getPositionSettings());
    } catch (error) {
      console.error(error);
    }
  }

  public async clearPositions(): Promise<void> {
    this.positionSettings.set(await this.positionsApiService.clearPositions());
  }

  protected setQuantity(positionNumber: number, quantity: Quantity): void {
    this.positionSettings.update(settings =>
      settings?.map(setting => setting.number === positionNumber ? { ...setting, quantity } : setting));
  }
}
