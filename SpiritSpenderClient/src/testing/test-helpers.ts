import { ComponentFixture } from '@angular/core/testing';
import { HubConnection, HubConnectionBuilder } from '@microsoft/signalr';
import { vi } from 'vitest';
import { MachineState } from '../app/shared/types/machine-state';

/** Lets pending promises finish and updates the view. Unlike whenStable() it does not wait for open requests. */
export async function settle(fixture: ComponentFixture<unknown>): Promise<void> {
  await new Promise(resolve => setTimeout(resolve));
  fixture.detectChanges();
}

export function findButton(fixture: ComponentFixture<unknown>, text: string): HTMLButtonElement {
  const buttons = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('button'));
  const button = buttons.find(candidate => candidate.textContent.includes(text));
  if (!button) {
    throw new Error(`No button with the text "${text}"`);
  }
  return button;
}

/** The input fields in the order of the page */
export function inputs(fixture: ComponentFixture<unknown>): HTMLInputElement[] {
  return Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('input'));
}

export function enter(input: HTMLInputElement, value: string): void {
  input.value = value;
  input.dispatchEvent(new Event('change'));
}

/** Replaces the connection to the server. Returns a function that sends a message like the server does. */
export function fakeHub(): (method: string, data: unknown) => void {
  const handlers = new Map<string, (data: unknown) => void>();
  vi.spyOn(HubConnectionBuilder.prototype, 'build').mockReturnValue({
    on: (method: string, handler: (data: unknown) => void) => handlers.set(method, handler),
    onclose: () => undefined,
    start: () => Promise.resolve()
  } as unknown as HubConnection);

  return (method, data) => {
    const handler = handlers.get(method);
    if (!handler) {
      throw new Error(`Nobody listens to ${method}`);
    }
    handler(data);
  };
}

/** A machine that is referenced and ready to pour, with the given differences */
export function machineState(change: Partial<MachineState> = {}): MachineState {
  return {
    automatic: 'Ready',
    axes: 'Ready',
    dispenser: 'Ready',
    isEmergencyStopPressed: false,
    areAxesReferenced: true,
    dispenserPosition: 'Home',
    dispenserTarget: 'Home',
    dispenserDrivingTimeInMs: 0,
    ...change
  };
}
