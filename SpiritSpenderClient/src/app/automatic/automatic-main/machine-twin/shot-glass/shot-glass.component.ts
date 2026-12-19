import { ChangeDetectionStrategy, Component, computed, inject, input, model } from '@angular/core';
import { ShotGlassPositionsApiService } from '../../../../shared/services/shot-glass-positions-api.service';
import { Quantity } from '../../../../shared/types/position-settings';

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

/** The button for one glass. The glass itself is drawn by the 3D view, only the flat plan shows text here. */
@Component({
  selector: 'app-shot-glass',
  template: `
    <button type="button" [class.below-bottle]="isBelowBottle()" [class.flat]="isFlat()" [attr.aria-label]="label()" (click)="changeQuantity()">
      @if (isFlat()) {
        <strong>{{positionNumber()}}</strong> {{quantityLabel()}}
      }
    </button>
  `,
  styleUrl: './shot-glass.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ShotGlassComponent {
  private readonly positionsApiService = inject(ShotGlassPositionsApiService);

  readonly positionNumber = input.required<number>();
  readonly isBelowBottle = input.required<boolean>();
  readonly isFlat = input.required<boolean>();
  readonly quantity = model.required<Quantity>();

  protected readonly quantityLabel = computed(() => LABELS[this.quantity()]);
  protected readonly label = computed(() => `Position ${this.positionNumber()}: ${this.quantityLabel()}`);

  protected async changeQuantity(): Promise<void> {
    this.quantity.set(NEXT_QUANTITY[this.quantity()]);
    await this.positionsApiService.updateQuantity(this.positionNumber(), this.quantity());
    this.quantity.set(await this.positionsApiService.getQuantity(this.positionNumber()));
  }
}
