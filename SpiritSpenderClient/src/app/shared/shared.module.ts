import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { PageNotFoundComponent } from './components/page-not-found/page-not-found.component';
import { UnitToStringPipe } from './pipes/unit-to-string.pipe';
import { EnumToArrayPipe } from './pipes/enum-to-array.pipe';
import { ShotGlassPositionsApiService } from './services/shot-glass-positions-api.service';
import { SafePipe } from './pipes/safe.pipe';
import { UnitsComponent } from './controls/units/units.component';
import { MatLegacyFormFieldModule as MatFormFieldModule } from '@angular/material/legacy-form-field';
import { MatLegacyInputModule as MatInputModule } from '@angular/material/legacy-input';

@NgModule({
  declarations: [PageNotFoundComponent, UnitToStringPipe, EnumToArrayPipe, SafePipe, UnitsComponent],
  imports: [
    CommonModule,
    MatFormFieldModule,
    MatInputModule
  ],
  exports: [
    UnitToStringPipe,
    EnumToArrayPipe,
    SafePipe,
    UnitsComponent
  ]
})
export class SharedModule { }
