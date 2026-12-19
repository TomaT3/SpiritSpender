import { Injectable, signal } from '@angular/core';
import { PositionDto } from '../../types/position-dto';
import { listenToHub } from './listen-to-hub';

@Injectable({
  providedIn: 'root'
})
export class AxisSignalRService {
  private readonly lastPosition = signal<PositionDto | undefined>(undefined);

  // The connection outlives the page, so the page gets the last position when it is opened again
  readonly position = this.lastPosition.asReadonly();

  constructor() {
    listenToHub<PositionDto>('axis', 'PositionChanged', position => this.lastPosition.set(position));
  }
}
