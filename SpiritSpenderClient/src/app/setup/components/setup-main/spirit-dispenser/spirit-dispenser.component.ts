import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';

@Component({
    selector: 'app-spirit-dispenser',
    templateUrl: './spirit-dispenser.component.html',
    styleUrls: ['./spirit-dispenser.component.scss'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class SpiritDispenserComponent implements OnInit {

  constructor() { }

  ngOnInit(): void {
  }

}
