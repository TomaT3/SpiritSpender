import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { VersionInformation } from '../types/versioin-information';

const API_URL = environment.webApiBaseUrl + 'VersionInformation';

@Injectable({
  providedIn: 'root'
})
export class VersionInformationApiService {
  private readonly http = inject(HttpClient);

  public async getVersionInformation(): Promise<VersionInformation> {
    return await firstValueFrom(this.http.get<VersionInformation>(API_URL));
  }
}
