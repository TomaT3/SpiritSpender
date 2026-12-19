import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { SpiritDispenserSetting } from '../types/spirit-dispenser-setting';

const API_URL = environment.webApiBaseUrl + 'spiritdispenser';

@Injectable({
  providedIn: 'root'
})
export class SpiritDispenserApiService {
  private readonly http = inject(HttpClient);

  public async getSetting(): Promise<SpiritDispenserSetting> {
    return await firstValueFrom(this.http.get<SpiritDispenserSetting>(`${API_URL}/setting`));
  }

  public async updateSettings(setting: SpiritDispenserSetting): Promise<void> {
    await firstValueFrom(this.http.put(`${API_URL}/setting`, setting));
  }

  public async referenceDrive(): Promise<void> {
    await this.post('reference-drive');
  }

  public async fillGlas(): Promise<void> {
    await this.post('fill-glas');
  }

  public async goToBottleChangePosition(): Promise<void> {
    await this.post('goto-bottle-change');
  }

  public async goToHomeposition(): Promise<void> {
    await this.post('goto-home-position');
  }

  public async goToReleasePosition(): Promise<void> {
    await this.post('goto-release-position');
  }

  private async post(action: string): Promise<void> {
    await firstValueFrom(this.http.post(`${API_URL}/${action}`, null));
  }
}
