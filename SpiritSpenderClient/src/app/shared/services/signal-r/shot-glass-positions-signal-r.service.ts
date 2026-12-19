import { Injectable, signal } from '@angular/core';
import { PositionSettting } from '../../types/position-settings';
import { listenToHub } from './listen-to-hub';

@Injectable({
  providedIn: 'root'
})
export class ShotGlassPositionsSignalRService {
  private readonly lastSettings = signal<PositionSettting[]>([]);

  /** Sent by the server after connecting and after each change, also by another device */
  readonly settings = this.lastSettings.asReadonly();

  constructor() {
    listenToHub<PositionSettting[]>('shot-glass-positions', 'SettingsChanged', settings => this.lastSettings.set(settings));
  }
}
