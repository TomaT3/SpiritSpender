import { ChangeDetectionStrategy, Component, inject, linkedSignal, OnInit, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { UnitsComponent } from '../../../../../shared/controls/units/units.component';
import { UnitsType } from '../../../../../shared/types/units-type';
import { StatusLampApiService } from '../../../../services/status-lamp-api.service';
import { STATUS_LAMP_VALUES, StatusLampSetting, StatusLampValue } from '../../../../types/status-lamp-setting';

@Component({
  selector: 'app-status-lamp-settings',
  imports: [MatButtonModule, UnitsComponent],
  templateUrl: './status-lamp-settings.component.html',
  styleUrl: './status-lamp-settings.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class StatusLampSettingsComponent implements OnInit {
  private readonly statusLampApi = inject(StatusLampApiService);

  protected readonly values = STATUS_LAMP_VALUES;
  protected readonly serverSetting = signal<StatusLampSetting | undefined>(undefined);
  protected readonly newSetting = linkedSignal(() => this.serverSetting());

  async ngOnInit(): Promise<void> {
    try {
      await this.loadSetting();
    } catch (error) {
      console.error(error);
    }
  }

  protected changeValue(key: StatusLampValue, value: UnitsType | undefined): void {
    this.newSetting.update(setting => setting && value ? { ...setting, [key]: value } : setting);
  }

  protected async saveSetting(): Promise<void> {
    const setting = this.newSetting();
    if (!setting) {
      return;
    }

    await this.statusLampApi.updateSettings(setting);
    await this.loadSetting();
  }

  private async loadSetting(): Promise<void> {
    this.serverSetting.set(await this.statusLampApi.getSetting());
  }
}
