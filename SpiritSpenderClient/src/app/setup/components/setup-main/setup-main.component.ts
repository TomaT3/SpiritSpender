import { Component, OnInit } from '@angular/core';


@Component({
    selector: 'app-setup-main',
    templateUrl: './setup-main.component.html',
    styleUrls: ['./setup-main.component.scss'],
    standalone: false
})
export class SetupMainComponent implements OnInit {
  constructor() { }

  async ngOnInit(): Promise<void> {
  }
}
