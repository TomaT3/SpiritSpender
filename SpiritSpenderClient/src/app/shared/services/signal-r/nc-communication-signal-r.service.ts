import { Injectable } from '@angular/core';
import { Subject } from 'rxjs';
import { listenToHub } from './listen-to-hub';

@Injectable({
  providedIn: 'root'
})
export class NcCommunicationSignalRService {
  // Not a signal, because a signal would drop messages that arrive in quick succession
  private readonly messages = new Subject<string>();
  readonly messageReceived = this.messages.asObservable();

  constructor() {
    listenToHub<string>('nc-communication', 'MessageReceived', message => this.messages.next(message));
  }
}
