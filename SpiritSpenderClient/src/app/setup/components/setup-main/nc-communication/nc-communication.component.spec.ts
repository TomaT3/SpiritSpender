import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeHub, findButton, inputs, settle } from '../../../../../testing/test-helpers';
import { NcCommunicationComponent } from './nc-communication.component';

describe('NcCommunicationComponent', () => {
  let fixture: ComponentFixture<NcCommunicationComponent>;
  let http: HttpTestingController;
  let sendFromServer: (method: string, data: unknown) => void;

  beforeEach(() => {
    sendFromServer = fakeHub();
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(NcCommunicationComponent);
    fixture.detectChanges();
  });

  afterEach(() => {
    http.verify();
    vi.restoreAllMocks();
  });

  it('shows each message in its own line, even when they arrive together', async () => {
    sendFromServer('MessageReceived', 'ok\r');
    sendFromServer('MessageReceived', 'error:20\r');
    await settle(fixture);

    expect((fixture.nativeElement as HTMLElement).querySelector('textarea')?.value).toBe('ok\nerror:20\n');
  });

  it('sends the command and empties the field', () => {
    const input = inputs(fixture)[0];
    input.value = '$H';
    input.dispatchEvent(new Event('input'));
    findButton(fixture, 'Send').click();

    const request = http.expectOne({ method: 'POST', url: 'http://localhost:5000/api/NcCommunication/send-command' });
    expect(request.request.body).toEqual({ command: '$H' });
    expect(input.value).toBe('');
  });
});
