import { ChangeDetectionStrategy, Component } from '@angular/core';
import { MatTabsModule } from '@angular/material/tabs';
import { NcCommunicationComponent } from './nc-communication/nc-communication.component';
import { PositionSettingsComponent } from './positions/position-settings/position-settings.component';
import { SpiritDispenserComponent } from './spirit-dispenser/spirit-dispenser.component';
import { StatusLampComponent } from './status-lamp/status-lamp.component';

@Component({
  selector: 'app-setup-main',
  imports: [MatTabsModule, NcCommunicationComponent, PositionSettingsComponent, SpiritDispenserComponent, StatusLampComponent],
  templateUrl: './setup-main.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class SetupMainComponent { }
