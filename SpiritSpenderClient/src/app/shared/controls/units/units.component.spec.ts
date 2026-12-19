import { ComponentFixture, TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { enter, inputs } from '../../../../testing/test-helpers';
import { UnitsType } from '../../types/units-type';
import { UnitsComponent } from './units.component';

describe('UnitsComponent', () => {
  let fixture: ComponentFixture<UnitsComponent>;
  let changes: (UnitsType | undefined)[];

  beforeEach(() => {
    fixture = TestBed.createComponent(UnitsComponent);
    fixture.componentRef.setInput('title', 'X');
    fixture.componentRef.setInput('editable', true);
    fixture.componentRef.setInput('unitsParameter', { Unit: 'LengthUnit.Millimeter', Value: 1234.5 });
    changes = [];
    fixture.componentInstance.unitsParameter.subscribe(value => changes.push(value));
    fixture.detectChanges();
  });

  it('shows value and unit', () => {
    expect(inputs(fixture)[0].value).toBe('1234.50');
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('mm');
  });

  it.each([['82.7', 82.7], ['82,7', 82.7], [' 0 ', 0]])('reads "%s" as a number', (text, value) => {
    enter(inputs(fixture)[0], text);

    expect(changes).toEqual([{ Unit: 'LengthUnit.Millimeter', Value: value }]);
    expect(inputs(fixture)[0].value).toBe(value.toFixed(2));
  });

  it.each(['', 'abc', '1.2.3'])('keeps the old value when "%s" is entered', text => {
    enter(inputs(fixture)[0], text);

    expect(changes).toEqual([]);
    expect(inputs(fixture)[0].value).toBe('1234.50');
  });
});
