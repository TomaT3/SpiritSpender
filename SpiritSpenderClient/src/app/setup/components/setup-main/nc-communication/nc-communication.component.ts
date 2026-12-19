import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { NcCommunicationApiService } from '../../../../shared/services/nc-communication-api.service';
import { NcCommunicationSignalRService } from '../../../../shared/services/signal-r/nc-communication-signal-r.service';

@Component({
  selector: 'app-nc-communication',
  imports: [MatButtonModule, MatFormFieldModule, MatInputModule, ReactiveFormsModule],
  templateUrl: './nc-communication.component.html',
  styleUrl: './nc-communication.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class NcCommunicationComponent {
  private readonly ncCommunicationApiService = inject(NcCommunicationApiService);

  protected readonly ncCommand = new FormControl('', { nonNullable: true });
  protected readonly ncMessages = signal('');

  constructor() {
    inject(NcCommunicationSignalRService).messageReceived
      .pipe(takeUntilDestroyed())
      .subscribe(message => this.ncMessages.update(messages => messages + message));
  }

  protected async sendNcCommand(event: Event): Promise<void> {
    event.preventDefault();
    const command = this.ncCommand.value;
    this.ncCommand.reset();
    await this.ncCommunicationApiService.sendNcCommand(command);
  }
}
