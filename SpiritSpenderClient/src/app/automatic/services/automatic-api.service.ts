import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';

const API_URL = environment.webApiBaseUrl + 'automatic';

@Injectable({
  providedIn: 'root'
})
export class AutomaticApiService {
  private readonly http = inject(HttpClient);

  public async releaseTheSpirit(): Promise<void> {
    await this.post('release-the-spirit');
  }

  public async referenceAllAxis(): Promise<void> {
    await this.post('reference-all-axis');
  }

  public async goToBottleChangePosition(): Promise<void> {
    await this.post('go-to-bottle-change-position');
  }

  private async post(action: string): Promise<void> {
    await firstValueFrom(this.http.post(`${API_URL}/${action}`, null));
  }
}
