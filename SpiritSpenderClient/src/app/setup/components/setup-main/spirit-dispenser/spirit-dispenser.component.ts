import { ChangeDetectionStrategy, Component } from '@angular/core';
import { SpiritDispenserActionsComponent } from './spirit-dispenser-actions/spirit-dispenser-actions.component';
import { SpiritDispenserSettingsComponent } from './spirit-dispenser-settings/spirit-dispenser-settings.component';

@Component({
  selector: 'app-spirit-dispenser',
  imports: [SpiritDispenserActionsComponent, SpiritDispenserSettingsComponent],
  templateUrl: './spirit-dispenser.component.html',
  styleUrl: './spirit-dispenser.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class SpiritDispenserComponent { }
