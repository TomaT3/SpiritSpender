import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Position, PositionSettting, Quantity } from '../types/position-settings';

const API_URL = environment.webApiBaseUrl + 'ShotGlassPositions';

@Injectable({
  providedIn: 'root'
})
export class ShotGlassPositionsApiService {
  private readonly http = inject(HttpClient);

  public async getPositionSettings(): Promise<PositionSettting[]> {
    return await firstValueFrom(this.http.get<PositionSettting[]>(API_URL));
  }

  public async getPosition(positionNumber: number): Promise<Position> {
    return await firstValueFrom(this.http.get<Position>(`${API_URL}/${positionNumber}/position`));
  }

  public async clearPositions(): Promise<PositionSettting[]> {
    return await firstValueFrom(this.http.put<PositionSettting[]>(`${API_URL}/clear`, {}));
  }

  public async getQuantity(positionNumber: number): Promise<Quantity> {
    return await firstValueFrom(this.http.get<Quantity>(`${API_URL}/${positionNumber}/quantity`));
  }

  public async updatePosition(positionNumber: number, newPosition: Position): Promise<void> {
    await firstValueFrom(this.http.put(`${API_URL}/${positionNumber}/position`, newPosition));
  }

  public async updateQuantity(positionNumber: number, newQuantity: Quantity): Promise<void> {
    await firstValueFrom(this.http.put(`${API_URL}/${positionNumber}/quantity`, newQuantity));
  }

  public async driveToPosition(positionNumber: number): Promise<void> {
    await firstValueFrom(this.http.post(`${API_URL}/${positionNumber}/drive-to-position`, null));
  }
}
