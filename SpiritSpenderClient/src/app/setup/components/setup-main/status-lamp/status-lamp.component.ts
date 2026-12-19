import { ChangeDetectionStrategy, Component } from '@angular/core';
import { StatusLampActionsComponent } from './status-lamp-actions/status-lamp-actions.component';
import { StatusLampSettingsComponent } from './status-lamp-settings/status-lamp-settings.component';

@Component({
  selector: 'app-status-lamp',
  imports: [StatusLampActionsComponent, StatusLampSettingsComponent],
  templateUrl: './status-lamp.component.html',
  styleUrl: './status-lamp.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class StatusLampComponent { }
