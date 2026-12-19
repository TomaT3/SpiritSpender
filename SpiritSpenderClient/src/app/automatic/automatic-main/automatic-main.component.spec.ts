import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeHub, findButton, machineState, settle } from '../../../testing/test-helpers';
import { PositionSettting, Quantity } from '../../shared/types/position-settings';
import { AutomaticMainComponent } from './automatic-main.component';

const API = 'http://localhost:5000/api';

function positionSettings(quantities: Quantity[]): PositionSettting[] {
  const millimeters = (value: number) => ({ Unit: 'LengthUnit.Millimeter', Value: value });
  return quantities.map((quantity, index) => ({ number: index + 1, quantity, position: { x: millimeters(12 + index * 70.7), y: millimeters(2) } }));
}

describe('AutomaticMainComponent', () => {
  let fixture: ComponentFixture<AutomaticMainComponent>;
  let http: HttpTestingController;
  let sendFromServer: (method: string, data: unknown) => void;

  const labels = () => Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('app-shot-glass button'))
    .map(button => button.getAttribute('aria-label'));
  const tapGlass = (positionNumber: number) =>
    (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>('app-shot-glass button')[positionNumber - 1].click();
  const confirmQuantity = async (positionNumber: number, sent: Quantity, stored: Quantity) => {
    const url = `${API}/ShotGlassPositions/${positionNumber}/quantity`;
    const request = http.expectOne({ method: 'PUT', url });
    expect(request.request.body).toBe(sent);
    request.flush(sent);
    await settle(fixture);
    http.expectOne({ method: 'GET', url }).flush(stored);
    await settle(fixture);
  };

  beforeEach(async () => {
    sendFromServer = fakeHub();
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(AutomaticMainComponent);
    await settle(fixture);
    sendFromServer('SettingsChanged', positionSettings([Quantity.empty, Quantity.empty, Quantity.doubleShot]));
    await settle(fixture);
  });

  afterEach(() => {
    http.verify();
    vi.restoreAllMocks();
  });

  it('switches a glass from empty to single, double and back to empty', async () => {
    expect(labels()).toEqual(['Position 1: empty', 'Position 2: empty', 'Position 3: double shot']);

    tapGlass(2);
    await settle(fixture);
    expect(labels()[1]).toBe('Position 2: single shot');
    await confirmQuantity(2, Quantity.oneShot, Quantity.oneShot);

    tapGlass(2);
    await confirmQuantity(2, Quantity.doubleShot, Quantity.doubleShot);
    expect(labels()).toEqual(['Position 1: empty', 'Position 2: double shot', 'Position 3: double shot']);

    tapGlass(2);
    await confirmQuantity(2, Quantity.empty, Quantity.empty);
    expect(labels()[1]).toBe('Position 2: empty');
  });

  it('shows the quantity stored on the server', async () => {
    tapGlass(1);
    await confirmQuantity(1, Quantity.oneShot, Quantity.empty);

    expect(labels()[0]).toBe('Position 1: empty');
  });

  it('empties all glasses, also the ones changed since the page was opened', async () => {
    tapGlass(1);
    await confirmQuantity(1, Quantity.oneShot, Quantity.oneShot);

    findButton(fixture, 'Clear all glasses').click();
    http.expectOne({ method: 'PUT', url: `${API}/ShotGlassPositions/clear` })
      .flush(positionSettings([Quantity.empty, Quantity.empty, Quantity.empty]));
    await settle(fixture);

    expect(labels()).toEqual(['Position 1: empty', 'Position 2: empty', 'Position 3: empty']);
  });

  it('starts pouring', async () => {
    sendFromServer('StateChanged', machineState());
    await settle(fixture);

    findButton(fixture, 'Release the spirit').click();

    http.expectOne({ method: 'POST', url: `${API}/automatic/release-the-spirit` }).flush({});
  });

  it('only offers pouring when the machine is ready and a glass is selected', async () => {
    const isOffered = async () => {
      await settle(fixture);
      return !findButton(fixture, 'Release the spirit').disabled;
    };
    expect(await isOffered()).toBe(false);

    sendFromServer('StateChanged', machineState({ automatic: 'NotReady', areAxesReferenced: false }));
    expect(await isOffered()).toBe(false);

    sendFromServer('StateChanged', machineState());
    expect(await isOffered()).toBe(true);

    findButton(fixture, 'Clear all glasses').click();
    http.expectOne(`${API}/ShotGlassPositions/clear`).flush(positionSettings([Quantity.empty]));
    expect(await isOffered()).toBe(false);
  });

  it('follows the glasses selected on another device', async () => {
    sendFromServer('StateChanged', machineState());
    sendFromServer('SettingsChanged', positionSettings([Quantity.empty, Quantity.empty]));
    await settle(fixture);
    expect(findButton(fixture, 'Release the spirit').disabled).toBe(true);

    // Same message as in SignalRTests.cs of the server
    sendFromServer('SettingsChanged', JSON.parse('[{"number":1,"position":{"x":{"Unit":"LengthUnit.Millimeter","Value":12.0},"y":{"Unit":"LengthUnit.Millimeter","Value":2.0}},"quantity":2}]'));
    await settle(fixture);
    expect(labels()).toEqual(['Position 1: double shot']);
    expect(findButton(fixture, 'Release the spirit').disabled).toBe(false);
  });

  it('shows the position sent by the server and marks the glass below the bottle, also when the page is opened again', async () => {
    const element = () => fixture.nativeElement as HTMLElement;
    const coordinates = () => Array.from(element().querySelectorAll('dd')).map(value => value.textContent);
    const marked = () => Array.from(element().querySelectorAll('.below-bottle')).map(button => button.getAttribute('aria-label'));

    // Same message as in SignalRTests.cs of the server
    sendFromServer('PositionChanged', JSON.parse('{"x":{"Unit":"LengthUnit.Millimeter","Value":82.7},"y":{"Unit":"LengthUnit.Millimeter","Value":2.0}}'));
    await settle(fixture);
    expect(coordinates()).toEqual(['unknown', 'unknown']);
    expect(marked()).toEqual([]);

    // Same message as in SignalRTests.cs of the server
    sendFromServer('StateChanged', JSON.parse('{"automatic":"Ready","axes":"Ready","dispenser":"Ready","isEmergencyStopPressed":false,"areAxesReferenced":true,"dispenserPosition":"BottleChange","dispenserTarget":"BottleChange","dispenserDrivingTimeInMs":0}'));
    await settle(fixture);
    expect(coordinates()).toEqual(['82.7 mm', '2.0 mm']);
    expect(marked()).toEqual(['Position 2: empty']);

    fixture.destroy();
    fixture = TestBed.createComponent(AutomaticMainComponent);
    await settle(fixture);
    expect(coordinates()).toEqual(['82.7 mm', '2.0 mm']);
  });
});
