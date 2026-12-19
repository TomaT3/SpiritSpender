import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { Subject } from 'rxjs';
import { AxisSignalRService } from 'src/app/shared/services/signal-r/axis-signal-r.service';
import { PositionDto } from 'src/app/shared/types/position-dto';
import { AutomaticApiService } from '../services/automatic-api.service';
import { AutomaticMainComponent } from './automatic-main.component';

describe('AutomaticMainComponent', () => {
  let fixture: ComponentFixture<AutomaticMainComponent>;
  let positionChanged: Subject<PositionDto>;

  beforeEach(async () => {
    positionChanged = new Subject<PositionDto>();
    await TestBed.configureTestingModule({
      declarations: [ AutomaticMainComponent ],
      providers: [
        { provide: AutomaticApiService, useValue: {} },
        { provide: AxisSignalRService, useValue: { positionChanged } }
      ],
      schemas: [ NO_ERRORS_SCHEMA ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(AutomaticMainComponent);
    fixture.detectChanges();
  });

  it('shows the position sent by the server', () => {
    // Same message as in SignalRTests.cs of the server
    positionChanged.next(JSON.parse('{"x":{"Unit":"LengthUnit.Millimeter","Value":82.7},"y":{"Unit":"LengthUnit.Millimeter","Value":2.0}}'));
    fixture.detectChanges();

    const shown = fixture.debugElement.queryAll(By.css('app-units')).map(units => units.nativeElement.unitsParameter);
    expect(shown).toEqual([
      { Unit: 'LengthUnit.Millimeter', Value: 82.7 },
      { Unit: 'LengthUnit.Millimeter', Value: 2 }
    ]);
  });

  it('stops listening when the page is left', () => {
    expect(positionChanged.observers.length).toBe(1);

    fixture.destroy();

    expect(positionChanged.observers.length).toBe(0);
  });
});
