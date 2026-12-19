import { provideHttpClient } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { machineState } from '../../../../testing/test-helpers';
import { MachineState } from '../../../shared/types/machine-state';
import { MachineTwinComponent } from './machine-twin.component';

const millimeters = (value: number) => ({ Unit: 'LengthUnit.Millimeter', Value: value });

describe('MachineTwinComponent', () => {
  let fixture: ComponentFixture<MachineTwinComponent>;

  const query = (selector: string) => (fixture.nativeElement as HTMLElement).querySelector<SVGElement>(selector);
  const show = (state: MachineState | undefined) => {
    fixture.componentRef.setInput('state', state);
    fixture.detectChanges();
  };

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient()] });
    fixture = TestBed.createComponent(MachineTwinComponent);
    fixture.componentRef.setInput('settings', []);
    fixture.componentRef.setInput('glassBelowBottle', undefined);
    fixture.componentRef.setInput('position', { x: millimeters(82.7), y: millimeters(100) });
    show(machineState());
  });

  it('moves the bridge with Y and the bottle on it with X', () => {
    expect(query('.bridge')?.style.transform).toBe('translateY(95px)');
    expect(query('.bridge .carriage')?.style.transform).toBe('translateX(82.7px)');
  });

  it('fades the bottle while its position is unknown', () => {
    expect(query('.machine.unknown')).toBeNull();

    show(machineState({ areAxesReferenced: false }));
    expect(query('.machine.unknown')).not.toBeNull();

    show(undefined);
    expect(query('.machine.unknown')).not.toBeNull();
  });

  it('moves the plate of the dispenser as long as the real one and lets the spirit run only when it is open', () => {
    show(machineState({ dispenserPosition: 'Home', dispenserTarget: 'ReleaseSpirit', dispenserDrivingTimeInMs: 1500 }));
    expect(query('.plate')?.style.transform).toBe('translateY(0px)');
    expect(query('.plate')?.style.transitionDuration).toBe('1500ms');
    expect(query('.stream')).toBeNull();

    show(machineState({ dispenserPosition: 'ReleaseSpirit', dispenserTarget: 'ReleaseSpirit' }));
    expect(query('.stream')).not.toBeNull();

    show(machineState({ dispenserPosition: 'ReleaseSpirit', dispenserTarget: 'Home', dispenserDrivingTimeInMs: 1000 }));
    expect(query('.stream')).toBeNull();
  });

  it.each<[Partial<MachineState> | undefined, string, string]>([
    [{}, 'off', 'on'],
    [{ automatic: 'Running' }, 'off', 'blinking'],
    [{ automatic: 'NotReady', dispenser: 'NotReady' }, 'blinking', 'off'],
    [{ automatic: 'Error', axes: 'Error', dispenser: 'NotReady' }, 'on', 'off'],
    [undefined, 'off', 'off']
  ])('shows the lights of the signal tower for %o', (change, red, green) => {
    show(change && machineState(change));

    expect(query('.light.red')?.classList).toContain(red);
    expect(query('.light.green')?.classList).toContain(green);
  });
});
