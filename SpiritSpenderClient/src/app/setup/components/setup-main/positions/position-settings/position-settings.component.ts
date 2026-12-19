import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { ShotGlassPositionsApiService } from '../../../../../shared/services/shot-glass-positions-api.service';
import { PositionSettting } from '../../../../../shared/types/position-settings';
import { PositionSettingComponent } from './position-setting/position-setting.component';

@Component({
  selector: 'app-position-settings',
  imports: [PositionSettingComponent],
  templateUrl: './position-settings.component.html',
  styleUrl: './position-settings.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class PositionSettingsComponent implements OnInit {
  private readonly positionsApiService = inject(ShotGlassPositionsApiService);

  protected readonly positionSettings = signal<PositionSettting[]>([]);

  async ngOnInit(): Promise<void> {
    try {
      this.positionSettings.set(await this.positionsApiService.getPositionSettings());
    } catch (error) {
      console.error(error);
    }
  }
}
