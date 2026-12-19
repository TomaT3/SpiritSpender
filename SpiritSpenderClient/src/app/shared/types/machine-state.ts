export type Status = 'Error' | 'NotReady' | 'Ready' | 'Running';

export type DispenserPosition = 'Undefined' | 'Home' | 'BottleChange' | 'ReleaseSpirit';

/** See MachineStateDto of the server */
export interface MachineState {
  automatic: Status;
  axes: Status;
  dispenser: Status;
  isEmergencyStopPressed: boolean;
  areAxesReferenced: boolean;
  dispenserPosition: DispenserPosition;
  dispenserTarget: DispenserPosition;
  dispenserDrivingTimeInMs: number;
}
