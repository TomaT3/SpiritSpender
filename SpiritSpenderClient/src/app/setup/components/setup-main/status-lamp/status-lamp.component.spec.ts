import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { enter, findButton, inputs, settle } from '../../../../../testing/test-helpers';
import { StatusLampComponent } from './status-lamp.component';

const API = 'http://localhost:5000/api/statuslamp';
const seconds = (value: number) => ({ Unit: 'DurationUnit.Second', Value: value });

describe('StatusLampComponent', () => {
  let fixture: ComponentFixture<StatusLampComponent>;
  let http: HttpTestingController;

  beforeEach(async () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(StatusLampComponent);
    fixture.detectChanges();
    http.expectOne(`${API}/setting`).flush({ name: 'StatusLamp', blinkTimeOn: seconds(0.5), blinkTimeOff: seconds(0.7) });
    await settle(fixture);
  });

  afterEach(() => http.verify());

  it('saves the blink times', () => {
    expect(inputs(fixture).map(input => input.value)).toEqual(['0.70', '0.70', '0.50', '0.50']);

    enter(inputs(fixture)[3], '1');
    findButton(fixture, 'Save values').click();

    expect(http.expectOne({ method: 'PUT', url: `${API}/setting` }).request.body)
      .toEqual({ name: 'StatusLamp', blinkTimeOn: seconds(1), blinkTimeOff: seconds(0.7) });
  });

  it.each([['Enable', true], ['Disable', false]])('sends %s as JSON', (text, value) => {
    findButton(fixture, text).click();

    const { request } = http.expectOne({ method: 'POST', url: `${API}/enabled` });
    expect(request.serializeBody()).toBe(String(value));
    expect(request.detectContentTypeHeader()).toBe('application/json');
  });
});
