import { ChangeDetectionStrategy, Component, computed, inject, input, model } from '@angular/core';
import { ShotGlassPositionsApiService } from '../../../../shared/services/shot-glass-positions-api.service';
import { Quantity } from '../../../../shared/types/position-settings';
import { GLASS_VIEW_BOX } from '../machine-geometry';

const LABELS: Record<Quantity, string> = {
  [Quantity.empty]: 'empty',
  [Quantity.oneShot]: 'single shot',
  [Quantity.doubleShot]: 'double shot'
};

const NEXT_QUANTITY: Record<Quantity, Quantity> = {
  [Quantity.empty]: Quantity.oneShot,
  [Quantity.oneShot]: Quantity.doubleShot,
  [Quantity.doubleShot]: Quantity.empty
};

@Component({
  selector: 'app-shot-glass',
  templateUrl: './shot-glass.component.html',
  styleUrl: './shot-glass.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ShotGlassComponent {
  private readonly positionsApiService = inject(ShotGlassPositionsApiService);

  readonly positionNumber = input.required<number>();
  readonly isBelowBottle = input.required<boolean>();
  readonly quantity = model.required<Quantity>();

  protected readonly Quantity = Quantity;
  protected readonly viewBox = GLASS_VIEW_BOX;
  protected readonly label = computed(() => `Position ${this.positionNumber()}: ${LABELS[this.quantity()]}`);

  protected async changeQuantity(): Promise<void> {
    this.quantity.set(NEXT_QUANTITY[this.quantity()]);
    await this.positionsApiService.updateQuantity(this.positionNumber(), this.quantity());
    this.quantity.set(await this.positionsApiService.getQuantity(this.positionNumber()));
  }
}
