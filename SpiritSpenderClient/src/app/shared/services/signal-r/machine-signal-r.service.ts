import { computed, Injectable, signal } from '@angular/core';
import { MachineState } from '../../types/machine-state';
import { listenToHub } from './listen-to-hub';

@Injectable({
  providedIn: 'root'
})
export class MachineSignalRService {
  private readonly lastState = signal<MachineState | undefined>(undefined);

  readonly isConnected = listenToHub<MachineState>('machine', 'StateChanged', state => this.lastState.set(state));

  /** Undefined without a connection, because nobody knows what the machine is doing then */
  readonly state = computed(() => this.isConnected() ? this.lastState() : undefined);
}
