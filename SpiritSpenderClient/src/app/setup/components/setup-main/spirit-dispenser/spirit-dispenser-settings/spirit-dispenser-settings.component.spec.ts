import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { enter, findButton, inputs, settle } from '../../../../../../testing/test-helpers';
import { SpiritDispenserSetting } from '../../../../types/spirit-dispenser-setting';
import { SpiritDispenserSettingsComponent } from './spirit-dispenser-settings.component';

const URL = 'http://localhost:5000/api/spiritdispenser/setting';
const seconds = (value: number) => ({ Unit: 'DurationUnit.Second', Value: value });
const SETTING: SpiritDispenserSetting = {
  name: 'SpiritDispenser',
  driveTimeFromBottleChangeToHomePos: seconds(1.4),
  driveTimeFromHomePosToBottleChange: seconds(2),
  driveTimeFromHomeToReleasePosition: seconds(1.5),
  driveTimeFromReleaseToHomePosition: seconds(1),
  waitTimeUntilSpiritIsReleased: seconds(1.8),
  waitTimeUntilSpiritIsRefilled: seconds(1.6)
};

describe('SpiritDispenserSettingsComponent', () => {
  let fixture: ComponentFixture<SpiritDispenserSettingsComponent>;
  let http: HttpTestingController;

  // Server value and new value alternate
  const serverValues = () => inputs(fixture).filter((_, index) => index % 2 === 0);
  const newValues = () => inputs(fixture).filter((_, index) => index % 2 === 1);

  beforeEach(async () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(SpiritDispenserSettingsComponent);
    fixture.detectChanges();
    http.expectOne({ method: 'GET', url: URL }).flush(SETTING);
    await settle(fixture);
  });

  afterEach(() => http.verify());

  it('changes only the new value until it is saved', async () => {
    enter(newValues()[4], '2.1');
    await settle(fixture);

    expect(newValues()[4].value).toBe('2.10');
    expect(serverValues()[4].value).toBe('1.80');
    expect(serverValues().every(input => input.disabled)).toBe(true);
  });

  it('saves the changed value together with the others and shows what the server stored', async () => {
    enter(newValues()[4], '2.1');
    findButton(fixture, 'Save values').click();

    const request = http.expectOne({ method: 'PUT', url: URL });
    expect(request.request.body).toEqual({ ...SETTING, waitTimeUntilSpiritIsReleased: seconds(2.1) });
    request.flush({});
    await settle(fixture);
    http.expectOne({ method: 'GET', url: URL }).flush({ ...SETTING, waitTimeUntilSpiritIsReleased: seconds(2) });
    await settle(fixture);

    expect(serverValues()[4].value).toBe('2.00');
    expect(newValues()[4].value).toBe('2.00');
  });
});
