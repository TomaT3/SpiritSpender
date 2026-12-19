import { Component, OnDestroy, OnInit, ViewChild, ChangeDetectionStrategy } from '@angular/core';
import { Subscription } from 'rxjs';
import { AxisSignalRService } from 'src/app/shared/services/signal-r/axis-signal-r.service';
import { PositionDto } from 'src/app/shared/types/position-dto';
import { AutomaticApiService } from '../services/automatic-api.service';
import { AutomaticPositionsComponent } from './automatic-positions/automatic-positions.component';

@Component({
    selector: 'app-automatic-main',
    templateUrl: './automatic-main.component.html',
    styleUrls: ['./automatic-main.component.scss'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class AutomaticMainComponent implements OnInit, OnDestroy {

  @ViewChild(AutomaticPositionsComponent)
  private automaticPositions: AutomaticPositionsComponent;

  constructor(private automaticApiService: AutomaticApiService, private axisSignalRservice: AxisSignalRService) { }

  private positionSubscription?: Subscription;

  public currentPosition?: PositionDto;

  ngOnInit(): void {
    this.positionSubscription = this.axisSignalRservice.positionChanged.subscribe((position: PositionDto) => this.positionChangedHandler(position));
  }

  ngOnDestroy(): void {
    this.positionSubscription?.unsubscribe();
  }

  private positionChangedHandler(position: PositionDto){
      this.currentPosition = position
  }

  public async releaseTheSpirit(): Promise<void> {
    await this.automaticApiService.releaseTheSpirit();
  }

  public async clearSpiritPositions(): Promise<void> {
    return this.automaticPositions.clearPositions();
  }

}
