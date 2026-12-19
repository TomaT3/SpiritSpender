import {
  afterNextRender, ChangeDetectionStrategy, Component, computed, DestroyRef, effect, ElementRef, inject, input, output, signal, viewChild
} from '@angular/core';
import { MachineState } from '../../../shared/types/machine-state';
import { PositionDto } from '../../../shared/types/position-dto';
import { PositionSettting, Quantity } from '../../../shared/types/position-settings';
import type { MachineView } from './machine-view';
import { ShotGlassComponent } from './shot-glass/shot-glass.component';

/** A pointer that moved less than this is a tap */
const TAP_TOLERANCE_IN_PX = 8;

/** Shows the machine in 3D with its live positions. The glasses are the controls for their quantity. */
@Component({
  selector: 'app-machine-twin',
  imports: [ShotGlassComponent],
  templateUrl: './machine-twin.component.html',
  styleUrl: './machine-twin.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class.flat]': 'isFlat()',
    '(pointerdown)': 'startDrag($event)',
    '(pointermove)': 'drag($event)',
    '(pointerup)': 'endDrag()',
    '(pointercancel)': 'endDrag()'
  }
})
export class MachineTwinComponent {
  readonly settings = input.required<readonly PositionSettting[]>();
  readonly position = input.required<PositionDto | undefined>();
  readonly state = input.required<MachineState | undefined>();
  readonly glassBelowBottle = input.required<number | undefined>();
  readonly quantityChange = output<{ positionNumber: number; quantity: Quantity }>();

  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly view = signal<MachineView | undefined>(undefined);
  private readonly cameraMoves = signal(0);
  private readonly destroyRef = inject(DestroyRef);
  private pointer: { id: number; x: number; y: number; isDragging: boolean } | undefined;

  /** Without WebGL the glasses are shown as a simple plan */
  protected readonly isFlat = signal(false);

  // The buttons lie on top of the drawn glasses, so that they also work with a keyboard and a screen reader
  protected readonly glasses = computed(() => {
    const view = this.view();
    this.cameraMoves();
    return this.settings().map(setting => {
      const place = view?.placeOf(setting.position);
      return {
        setting,
        left: place ? `${place.x}px` : `${(setting.position.x.Value + 40) / 330 * 100}%`,
        top: place ? `${place.y}px` : `${(setting.position.y.Value + 40) / 220 * 100}%`,
        size: place ? `${place.size}px` : '19%'
      };
    });
  });

  constructor() {
    afterNextRender(() => this.createView());

    effect(() => this.change(view => view.model.setGlasses(this.settings())));
    effect(() => {
      const number = this.glassBelowBottle();
      const glass = this.settings().find(setting => setting.number === number);
      this.change(view => view.model.setGlassBelowBottle(glass));
    });
    effect(() => {
      const position = this.position();
      if (position) {
        this.change(view => view.model.setPosition(position, performance.now()));
      }
    });
    effect(() => {
      const state = this.state();
      this.change(view => view.model.setState(state, performance.now()));
    });
  }

  private change(apply: (view: MachineView) => void): void {
    const view = this.view();
    if (view) {
      apply(view);
      view.invalidate();
    }
  }

  private async createView(): Promise<void> {
    try {
      // Loaded separately, so that the rest of the page does not have to wait for it
      const [{ MachineView }] = await Promise.all([import('./machine-view'), document.fonts?.load('16px "Saira Stencil One"')]);
      if (this.destroyRef.destroyed) {
        return;
      }
      const view = new MachineView(this.canvas().nativeElement, () => this.cameraMoves.update(moves => moves + 1));
      const observer = new ResizeObserver(() => view.resize(this.host.clientWidth, this.host.clientHeight));
      observer.observe(this.host);
      this.destroyRef.onDestroy(() => {
        observer.disconnect();
        view.dispose();
      });
      view.resize(this.host.clientWidth, this.host.clientHeight);
      this.view.set(view);
    } catch (error) {
      console.warn('3D view not available', error);
      this.isFlat.set(true);
    }
  }

  protected startDrag(event: PointerEvent): void {
    if (event.isPrimary && event.button === 0) {
      this.pointer = { id: event.pointerId, x: event.clientX, y: event.clientY, isDragging: false };
    }
  }

  protected drag(event: PointerEvent): void {
    const pointer = this.pointer;
    if (pointer?.id !== event.pointerId) {
      return;
    }

    const [x, y] = [event.clientX - pointer.x, event.clientY - pointer.y];
    if (!pointer.isDragging) {
      if (Math.hypot(x, y) < TAP_TOLERANCE_IN_PX) {
        return;
      }
      pointer.isDragging = true;
      // From now on the events do not go to the button any more, so it is not clicked at the end
      this.host.setPointerCapture(event.pointerId);
    }
    // On a touch screen moving up and down scrolls the page
    this.view()?.drag(x, event.pointerType === 'touch' ? 0 : y);
    Object.assign(pointer, { x: event.clientX, y: event.clientY });
  }

  protected endDrag(): void {
    this.pointer = undefined;
  }
}
