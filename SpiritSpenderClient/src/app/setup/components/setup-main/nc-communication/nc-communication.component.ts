import { Component, OnDestroy, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { Subscription } from 'rxjs';
import { NcCommunicationApiService } from 'src/app/shared/services/nc-communication-api.service';
import { NcCommunicationSignalRService } from 'src/app/shared/services/signal-r/nc-communication-signal-r.service';

@Component({
    selector: 'app-nc-communication',
    templateUrl: './nc-communication.component.html',
    styleUrls: ['./nc-communication.component.scss'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class NcCommunicationComponent implements OnInit, OnDestroy {

  ncCommand: string = '';
  ncMessages: string ='';
  private messageSubscription?: Subscription;
  
  constructor(private ncCommunicationApiService: NcCommunicationApiService, private ncCommunicationSignalRService: NcCommunicationSignalRService) { }

  async ngOnInit(): Promise<void> {
    this.messageSubscription = this.ncCommunicationSignalRService.messageReceived.subscribe((mesage: string) => this.messageReceivedHandler(mesage));
  }

  ngOnDestroy(): void {
    this.messageSubscription?.unsubscribe();
  }

  public sendNcCommand(): void {
    this.ncCommunicationApiService.sendNcCommand(this.ncCommand)
    this.ncCommand = '';
  }

  private messageReceivedHandler(ncMessage: string): void {
    this.ncMessages += ncMessage; // + "\r\n";
  }

}
