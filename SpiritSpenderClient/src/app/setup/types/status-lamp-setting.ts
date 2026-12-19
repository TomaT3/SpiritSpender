import { UnitsType } from '../../shared/types/units-type';

export interface StatusLampSetting {
  name: string;
  blinkTimeOn: UnitsType;
  blinkTimeOff: UnitsType;
}

export type StatusLampValue = Exclude<keyof StatusLampSetting, 'name'>;

export const STATUS_LAMP_VALUES: readonly { key: StatusLampValue; title: string }[] = [
  { key: 'blinkTimeOff', title: 'Blink time off' },
  { key: 'blinkTimeOn', title: 'Blink time on' }
];
