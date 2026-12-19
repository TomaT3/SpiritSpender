import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { AutomaticApiService } from '../../services/automatic-api.service';

@Component({
    selector: 'app-automatic-actions',
    templateUrl: './automatic-actions.component.html',
    styleUrls: ['./automatic-actions.component.scss'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class AutomaticActionsComponent implements OnInit {

  constructor(private automaticApiService: AutomaticApiService) { }

  ngOnInit(): void {
  }

  public async referenceAllAxis(): Promise<void> {
    await this.automaticApiService.referenceAllAxis();
  }

    public async goToBottleChangePosition(): Promise<void> {
      await this.automaticApiService.goToBottleChangePosition();
  }

}
