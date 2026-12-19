import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { enter, findButton, inputs, settle } from '../../../../../../testing/test-helpers';
import { PositionSettingsComponent } from './position-settings.component';

const API = 'http://localhost:5000/api/ShotGlassPositions';
const millimeters = (value: number) => ({ Unit: 'LengthUnit.Millimeter', Value: value });

describe('PositionSettingsComponent', () => {
  let fixture: ComponentFixture<PositionSettingsComponent>;
  let http: HttpTestingController;

  const values = () => inputs(fixture).map(input => input.value);

  beforeEach(async () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(PositionSettingsComponent);
    fixture.detectChanges();
    http.expectOne(API).flush([{ number: 7, quantity: 0, position: { x: millimeters(162), y: millimeters(70) } }]);
    await settle(fixture);
  });

  afterEach(() => http.verify());

  it('saves a changed position', async () => {
    enter(inputs(fixture)[2], '163.5');
    await settle(fixture);
    expect(values()).toEqual(['162.00', '70.00', '163.50', '70.00']);

    findButton(fixture, 'Set Pos').click();
    const request = http.expectOne({ method: 'PUT', url: `${API}/7/position` });
    expect(request.request.body).toEqual({ x: millimeters(163.5), y: millimeters(70) });
    request.flush({});
    await settle(fixture);
    http.expectOne({ method: 'GET', url: `${API}/7/position` }).flush({ x: millimeters(163.5), y: millimeters(70) });
    await settle(fixture);

    expect(values()).toEqual(['163.50', '70.00', '163.50', '70.00']);
  });

  it('drives to the position', () => {
    findButton(fixture, 'GoTo').click();

    http.expectOne({ method: 'POST', url: `${API}/7/drive-to-position` }).flush({});
  });
});
