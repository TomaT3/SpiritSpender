import { UnitsType } from '../../shared/types/units-type';

export interface SpiritDispenserSetting {
  name: string;
  driveTimeFromBottleChangeToHomePos: UnitsType;
  driveTimeFromHomePosToBottleChange: UnitsType;
  driveTimeFromHomeToReleasePosition: UnitsType;
  driveTimeFromReleaseToHomePosition: UnitsType;
  waitTimeUntilSpiritIsReleased: UnitsType;
  waitTimeUntilSpiritIsRefilled: UnitsType;
}

export type SpiritDispenserValue = Exclude<keyof SpiritDispenserSetting, 'name'>;

export const SPIRIT_DISPENSER_VALUES: readonly { key: SpiritDispenserValue; title: string }[] = [
  { key: 'driveTimeFromBottleChangeToHomePos', title: 'Drive time from bottle change to home position' },
  { key: 'driveTimeFromHomePosToBottleChange', title: 'Drive time from home to bottle change position' },
  { key: 'driveTimeFromHomeToReleasePosition', title: 'Drive time from home to release position' },
  { key: 'driveTimeFromReleaseToHomePosition', title: 'Drive time from release to home position' },
  { key: 'waitTimeUntilSpiritIsReleased', title: 'Timespan to empty spirit dispenser' },
  { key: 'waitTimeUntilSpiritIsRefilled', title: 'Timespan to refill spirit dispenser' }
];
