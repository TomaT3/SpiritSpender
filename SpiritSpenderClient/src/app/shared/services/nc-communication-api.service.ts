import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { NcCommand } from '../types/nc-command';

const API_URL = environment.webApiBaseUrl + 'NcCommunication';

@Injectable({
  providedIn: 'root'
})
export class NcCommunicationApiService {
  private readonly http = inject(HttpClient);

  public async sendNcCommand(command: string): Promise<void> {
    const ncCommand: NcCommand = { command };
    await firstValueFrom(this.http.post(`${API_URL}/send-command`, ncCommand));
  }
}
