import { ChangeDetectionStrategy, Component, inject, linkedSignal, OnInit, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { UnitsComponent } from '../../../../../shared/controls/units/units.component';
import { UnitsType } from '../../../../../shared/types/units-type';
import { SpiritDispenserApiService } from '../../../../services/spirit-dispenser-api.service';
import { SPIRIT_DISPENSER_VALUES, SpiritDispenserSetting, SpiritDispenserValue } from '../../../../types/spirit-dispenser-setting';

@Component({
  selector: 'app-spirit-dispenser-settings',
  imports: [MatButtonModule, UnitsComponent],
  templateUrl: './spirit-dispenser-settings.component.html',
  styleUrl: './spirit-dispenser-settings.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class SpiritDispenserSettingsComponent implements OnInit {
  private readonly spiritDispenserApi = inject(SpiritDispenserApiService);

  protected readonly values = SPIRIT_DISPENSER_VALUES;
  protected readonly serverSetting = signal<SpiritDispenserSetting | undefined>(undefined);
  protected readonly newSetting = linkedSignal(() => this.serverSetting());

  async ngOnInit(): Promise<void> {
    try {
      await this.loadSetting();
    } catch (error) {
      console.error(error);
    }
  }

  protected changeValue(key: SpiritDispenserValue, value: UnitsType | undefined): void {
    this.newSetting.update(setting => setting && value ? { ...setting, [key]: value } : setting);
  }

  protected async saveSetting(): Promise<void> {
    const setting = this.newSetting();
    if (!setting) {
      return;
    }

    await this.spiritDispenserApi.updateSettings(setting);
    await this.loadSetting();
  }

  private async loadSetting(): Promise<void> {
    this.serverSetting.set(await this.spiritDispenserApi.getSetting());
  }
}
