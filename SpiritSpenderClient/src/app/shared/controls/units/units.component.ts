import { ChangeDetectionStrategy, Component, computed, input, model } from '@angular/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { UnitToStringPipe } from '../../pipes/unit-to-string.pipe';
import { UnitsType } from '../../types/units-type';

@Component({
  selector: 'app-units',
  imports: [MatFormFieldModule, MatInputModule, UnitToStringPipe],
  templateUrl: './units.component.html',
  styleUrl: './units.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class UnitsComponent {
  readonly title = input.required<string>();
  readonly editable = input.required<boolean>();
  readonly unitsParameter = model<UnitsType>();

  protected readonly text = computed(() => this.unitsParameter()?.Value.toFixed(2) ?? '');

  protected valueChanged(event: Event): void {
    const inputElement = event.target as HTMLInputElement;
    const entered = inputElement.value.trim().replace(',', '.');
    const value = Number(entered);
    const current = this.unitsParameter();

    if (current && entered !== '' && Number.isFinite(value)) {
      this.unitsParameter.set({ ...current, Value: value });
    }

    // Also replaces invalid input, the binding alone would not notice it
    inputElement.value = this.text();
  }
}
