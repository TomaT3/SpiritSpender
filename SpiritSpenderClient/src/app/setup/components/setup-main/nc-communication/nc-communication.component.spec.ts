import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormsModule } from '@angular/forms';
import { Subject } from 'rxjs';
import { NcCommunicationApiService } from 'src/app/shared/services/nc-communication-api.service';
import { NcCommunicationSignalRService } from 'src/app/shared/services/signal-r/nc-communication-signal-r.service';

import { NcCommunicationComponent } from './nc-communication.component';

describe('NcCommunicationComponent', () => {
  let fixture: ComponentFixture<NcCommunicationComponent>;
  let messageReceived: Subject<string>;

  beforeEach(async () => {
    messageReceived = new Subject<string>();
    await TestBed.configureTestingModule({
      imports: [ FormsModule ],
      declarations: [ NcCommunicationComponent ],
      providers: [
        { provide: NcCommunicationApiService, useValue: {} },
        { provide: NcCommunicationSignalRService, useValue: { messageReceived } }
      ],
      schemas: [ NO_ERRORS_SCHEMA ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(NcCommunicationComponent);
    fixture.detectChanges();
  });

  it('shows each message in its own line', () => {
    messageReceived.next('ok\r');
    messageReceived.next('error:20\r');
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('textarea').value).toBe('ok\nerror:20\n');
  });

  it('stops listening when the page is left', () => {
    expect(messageReceived.observers.length).toBe(1);

    fixture.destroy();

    expect(messageReceived.observers.length).toBe(0);
  });
});
