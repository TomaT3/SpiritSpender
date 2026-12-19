import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';

@Component({
    selector: 'app-status-lamp',
    templateUrl: './status-lamp.component.html',
    styleUrls: ['./status-lamp.component.scss'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class StatusLampComponent implements OnInit {

  constructor() { }

  ngOnInit(): void {
  }
}
