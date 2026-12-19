import { MachineState } from '../../shared/types/machine-state';
import { PositionSettting, Quantity } from '../../shared/types/position-settings';

const count = (amount: number, singular: string, plural: string) => `${amount} ${amount === 1 ? singular : plural}`;

export function countShots(settings: readonly PositionSettting[]): number {
  return settings.reduce((shots, { quantity }) => shots + (quantity === Quantity.doubleShot ? 2 : quantity === Quantity.oneShot ? 1 : 0), 0);
}

/** Only then the bottle really is where the axis position says */
export function isPositionKnown(state: MachineState | undefined): boolean {
  return state !== undefined && state.areAxesReferenced;
}

function isReferencing(state: MachineState): boolean {
  return (!state.areAxesReferenced && state.axes === 'Running')
    || (state.dispenserPosition === 'Undefined' && state.dispenserTarget !== 'Undefined');
}

/** True if a reference drive is the next thing to do */
export function needsReference(state: MachineState | undefined): boolean {
  return state !== undefined && !state.isEmergencyStopPressed && !isReferencing(state)
    && (!state.areAxesReferenced || state.dispenserPosition === 'Undefined');
}

/** Says what the machine is doing, or what has to be done next. */
export function describeMachine(state: MachineState | undefined, glassBelowBottle: number | undefined, settings: readonly PositionSettting[]): string {
  if (!state) {
    return 'No connection to the machine. Trying again every few seconds.';
  }
  if (state.isEmergencyStopPressed) {
    return 'Emergency stop pressed. Release it, then reference the axes.';
  }
  if (isReferencing(state)) {
    return 'Looking for the reference position.';
  }
  if (needsReference(state)) {
    return 'The position of the bottle is unknown. Reference the axes first.';
  }

  if (state.automatic === 'Running') {
    return state.axes === 'Running' || glassBelowBottle === undefined ? 'Driving to the next glass.' : `Filling glass ${glassBelowBottle}.`;
  }
  if (state.axes === 'Running' || state.dispenserPosition !== state.dispenserTarget) {
    return 'The machine is moving.';
  }

  const shots = countShots(settings);
  const glasses = settings.filter(({ quantity }) => quantity !== Quantity.empty).length;
  return shots === 0
    ? 'Ready. Tap the glasses you want to fill.'
    : `Ready to pour ${count(shots, 'shot', 'shots')} into ${count(glasses, 'glass', 'glasses')}.`;
}
