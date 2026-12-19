import { Vector3 } from 'three';
import { beforeEach, describe, expect, it } from 'vitest';
import { machineState } from '../../../../testing/test-helpers';
import { MachineState } from '../../../shared/types/machine-state';
import { MachineModel } from './machine-model';
import { greenLight, redLight } from './signal-lights';

const at = (x: number, y: number) => ({ x: { Unit: 'LengthUnit.Millimeter', Value: x }, y: { Unit: 'LengthUnit.Millimeter', Value: y } });

describe('MachineModel', () => {
  let model: MachineModel;

  const bottle = () => {
    model.root.updateMatrixWorld(true);
    const { x, z } = model.bottle.getWorldPosition(new Vector3());
    return [x, z].map(Math.round);
  };

  beforeEach(() => {
    model = new MachineModel(true);
    model.setState(machineState(), 0);
    model.setPosition(at(12, 2), 1000);
    model.update(1000);
  });

  it('shows the first position at once and moves to the following ones', () => {
    expect(bottle()).toEqual([12, 2]);

    model.setPosition(at(112, 72), 2000);
    expect(model.update(2055)).toBe(0);
    expect(bottle()).toEqual([62, 37]);

    expect(model.update(2110)).toBeUndefined();
    expect(bottle()).toEqual([112, 72]);
  });

  it('goes on from where the bottle is when the next position arrives early', () => {
    model.setPosition(at(112, 2), 2000);
    model.setPosition(at(212, 2), 2055);
    model.update(2055);
    expect(bottle()).toEqual([62, 2]);
  });

  it('moves the plate of the dispenser as long as the real one and lets the spirit run only when it is open', () => {
    const closed = model.plate.position.y;
    model.setState(machineState({ dispenserPosition: 'Home', dispenserTarget: 'ReleaseSpirit', dispenserDrivingTimeInMs: 1500 }), 2000);
    model.update(2750);
    expect(model.plate.position.y).toBeCloseTo(closed / 2);
    expect(model.stream.visible).toBe(false);

    model.setState(machineState({ dispenserPosition: 'ReleaseSpirit', dispenserTarget: 'ReleaseSpirit' }), 3500);
    model.update(3500);
    expect(model.plate.position.y).toBe(0);
    expect(model.stream.visible).toBe(true);

    model.setState(machineState({ dispenserPosition: 'ReleaseSpirit', dispenserTarget: 'Home', dispenserDrivingTimeInMs: 1000 }), 5000);
    expect(model.stream.visible).toBe(false);
  });

  it('asks to be drawn again when a light blinks', () => {
    model.setState(machineState({ automatic: 'NotReady' }), 1000);
    expect(model.update(1100)).toBe(400);
  });
});

describe('lights of the signal tower', () => {
  it.each<[Partial<MachineState> | undefined, string, string]>([
    [{}, 'off', 'on'],
    [{ automatic: 'Running' }, 'off', 'blinking'],
    [{ automatic: 'NotReady', dispenser: 'NotReady' }, 'blinking', 'off'],
    [{ automatic: 'Error', axes: 'Error', dispenser: 'NotReady' }, 'on', 'off'],
    [undefined, 'off', 'off']
  ])('%o', (change, red, green) => {
    const state = change && machineState(change);

    expect(redLight(state)).toBe(red);
    expect(greenLight(state)).toBe(green);
  });
});
