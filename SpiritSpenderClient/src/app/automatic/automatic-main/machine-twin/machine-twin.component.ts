import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { DispenserPosition, MachineState } from '../../../shared/types/machine-state';
import { PositionDto } from '../../../shared/types/position-dto';
import { PositionSettting, Quantity } from '../../../shared/types/position-settings';
import { isPositionKnown } from '../describe-machine';
import { GLASS, project, VIEW, VIEW_BOX } from './machine-geometry';
import { ShotGlassComponent } from './shot-glass/shot-glass.component';

type Light = 'on' | 'blinking' | 'off';

/** The plate presses against the dispenser from below to open it */
const PLATE_OFFSET: Record<DispenserPosition, number> = {
  ReleaseSpirit: 0,
  Home: 7,
  Undefined: 7,
  BottleChange: 15
};

/** Shows the machine with its live positions. The glasses are the controls for their quantity. */
@Component({
  selector: 'app-machine-twin',
  imports: [ShotGlassComponent],
  templateUrl: './machine-twin.component.html',
  styleUrl: './machine-twin.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class MachineTwinComponent {
  readonly settings = input.required<readonly PositionSettting[]>();
  readonly position = input.required<PositionDto | undefined>();
  readonly state = input.required<MachineState | undefined>();
  readonly glassBelowBottle = input.required<number | undefined>();
  readonly quantityChange = output<{ positionNumber: number; quantity: Quantity }>();

  protected readonly viewBox = VIEW_BOX;

  protected readonly glasses = computed(() => this.settings().map(setting => {
    const { x, y } = project(setting.position);
    return {
      setting,
      left: (x + GLASS.left - VIEW.left) / VIEW.width * 100,
      top: (y + GLASS.top - VIEW.top) / VIEW.height * 100
    };
  }));
  protected readonly glassWidth = GLASS.width / VIEW.width * 100;
  protected readonly glassHeight = GLASS.height / VIEW.height * 100;

  protected readonly isPositionKnown = computed(() => isPositionKnown(this.state()) && this.position() !== undefined);
  private readonly bottle = computed(() => {
    const position = this.position();
    return position ? project(position) : { x: 0, y: 0 };
  });
  protected readonly bridgeTransform = computed(() => `translateY(${this.bottle().y}px)`);
  protected readonly carriageTransform = computed(() => `translateX(${this.bottle().x}px)`);

  protected readonly plateTransform = computed(() => `translateY(${PLATE_OFFSET[this.state()?.dispenserTarget ?? 'Undefined']}px)`);
  protected readonly plateDrivingTime = computed(() => this.state()?.dispenserDrivingTimeInMs ?? 0);
  protected readonly isPouring = computed(() => {
    const state = this.state();
    return state?.dispenserPosition === 'ReleaseSpirit' && state.dispenserTarget === 'ReleaseSpirit';
  });

  // Same rules as in StatusObserver.cs of the server
  private readonly statuses = computed(() => {
    const state = this.state();
    return state ? [state.automatic, state.axes, state.dispenser] : [];
  });
  protected readonly redLight = computed<Light>(() =>
    this.statuses().includes('Error') ? 'on' : this.statuses().includes('NotReady') ? 'blinking' : 'off');
  protected readonly greenLight = computed<Light>(() => {
    const statuses = this.statuses();
    return statuses.includes('Running') ? 'blinking' : statuses.length > 0 && statuses.every(status => status === 'Ready') ? 'on' : 'off';
  });
}
