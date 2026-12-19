import { describe, expect, it } from 'vitest';
import { machineState } from '../../../testing/test-helpers';
import { MachineState } from '../../shared/types/machine-state';
import { PositionSettting, Quantity } from '../../shared/types/position-settings';
import { describeMachine, needsReference } from './describe-machine';

const zero = { Unit: 'LengthUnit.Millimeter', Value: 0 };
const glasses = (...quantities: Quantity[]): PositionSettting[] =>
  quantities.map((quantity, index) => ({ number: index + 1, quantity, position: { x: zero, y: zero } }));

describe('describeMachine', () => {
  const unreferenced: Partial<MachineState> = { automatic: 'NotReady', axes: 'Error', areAxesReferenced: false };
  const pouring: Partial<MachineState> = { automatic: 'Running', dispenserPosition: 'ReleaseSpirit', dispenserTarget: 'ReleaseSpirit' };

  it.each<[string, Partial<MachineState>, number | undefined, string]>([
    ['emergency stop', { ...unreferenced, isEmergencyStopPressed: true }, undefined, 'Emergency stop pressed. Release it, then reference the axes.'],
    ['not referenced', unreferenced, undefined, 'The position of the bottle is unknown. Reference the axes first.'],
    ['dispenser not referenced', { dispenserPosition: 'Undefined', dispenserTarget: 'Undefined' }, 1, 'The position of the bottle is unknown. Reference the axes first.'],
    ['axes referencing', { ...unreferenced, axes: 'Running' }, undefined, 'Looking for the reference position.'],
    ['dispenser referencing', { dispenserPosition: 'Undefined', dispenserTarget: 'BottleChange' }, 1, 'Looking for the reference position.'],
    ['between two glasses', { automatic: 'Running', axes: 'Running' }, undefined, 'Driving to the next glass.'],
    ['passing a glass', { automatic: 'Running', axes: 'Running' }, 2, 'Driving to the next glass.'],
    ['pouring', pouring, 2, 'Filling glass 2.'],
    ['moved by hand', { automatic: 'NotReady', axes: 'Running' }, undefined, 'The machine is moving.'],
    ['ready', {}, undefined, 'Ready to pour 3 shots into 2 glasses.']
  ])('%s', (_, change, glassBelowBottle, expected) => {
    expect(describeMachine(machineState(change), glassBelowBottle, glasses(Quantity.oneShot, Quantity.empty, Quantity.doubleShot))).toBe(expected);
  });

  it('asks for glasses when none is selected', () => {
    expect(describeMachine(machineState(), undefined, glasses(Quantity.empty))).toBe('Ready. Tap the glasses you want to fill.');
    expect(describeMachine(machineState(), undefined, glasses(Quantity.oneShot))).toBe('Ready to pour 1 shot into 1 glass.');
  });

  it('does not ask for a reference drive that is not possible or already running', () => {
    expect(needsReference(machineState(unreferenced))).toBe(true);
    expect(needsReference(machineState({ ...unreferenced, isEmergencyStopPressed: true }))).toBe(false);
    expect(needsReference(machineState({ ...unreferenced, axes: 'Running' }))).toBe(false);
    expect(needsReference(machineState())).toBe(false);
    expect(needsReference(undefined)).toBe(false);
  });
});
