import { MachineState, Status } from '../../../shared/types/machine-state';

export type Light = 'on' | 'blinking' | 'off';

// Same rules as in StatusObserver.cs of the server
const statuses = (state: MachineState | undefined): Status[] => state ? [state.automatic, state.axes, state.dispenser] : [];

export function redLight(state: MachineState | undefined): Light {
  const all = statuses(state);
  return all.includes('Error') ? 'on' : all.includes('NotReady') ? 'blinking' : 'off';
}

export function greenLight(state: MachineState | undefined): Light {
  const all = statuses(state);
  return all.includes('Running') ? 'blinking' : all.length > 0 && all.every(status => status === 'Ready') ? 'on' : 'off';
}
