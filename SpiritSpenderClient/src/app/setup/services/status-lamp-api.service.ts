import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { StatusLampSetting } from '../types/status-lamp-setting';

const API_URL = environment.webApiBaseUrl + 'statuslamp';

@Injectable({
  providedIn: 'root'
})
export class StatusLampApiService {
  private readonly http = inject(HttpClient);

  public async getSetting(): Promise<StatusLampSetting> {
    return await firstValueFrom(this.http.get<StatusLampSetting>(`${API_URL}/setting`));
  }

  public async updateSettings(setting: StatusLampSetting): Promise<void> {
    await firstValueFrom(this.http.put(`${API_URL}/setting`, setting));
  }

  public async enableStatusLamp(): Promise<void> {
    await this.post('enabled', true);
  }

  public async disableStatusLamp(): Promise<void> {
    await this.post('enabled', false);
  }

  public async redLightOff(): Promise<void> {
    await this.post('red-light/off');
  }

  public async redLightOn(): Promise<void> {
    await this.post('red-light/on');
  }

  public async redLightBlink(): Promise<void> {
    await this.post('red-light/blink');
  }

  public async greenLightOff(): Promise<void> {
    await this.post('green-light/off');
  }

  public async greenLightOn(): Promise<void> {
    await this.post('green-light/on');
  }

  public async greenLightBlink(): Promise<void> {
    await this.post('green-light/blink');
  }

  private async post(action: string, body: boolean | null = null): Promise<void> {
    await firstValueFrom(this.http.post(`${API_URL}/${action}`, body));
  }
}
