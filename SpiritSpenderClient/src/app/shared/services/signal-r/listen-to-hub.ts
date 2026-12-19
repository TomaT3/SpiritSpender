import { Signal, signal } from '@angular/core';
import { HubConnectionBuilder } from '@microsoft/signalr';
import { environment } from '../../../../environments/environment';

const RETRY_DELAY_IN_MS = 5000;

/**
 * Connects to a hub of the server, calls the handler for each message and reconnects when the connection is lost.
 * Returns whether the connection currently exists.
 */
export function listenToHub<T>(hub: string, method: string, handler: (data: T) => void): Signal<boolean> {
  const isConnected = signal(false);
  const connection = new HubConnectionBuilder()
    .withUrl(environment.signalRBaseUrl + hub)
    .build();

  const start = async (): Promise<void> => {
    try {
      await connection.start();
      isConnected.set(true);
      console.log(`Connected to hub ${hub}`);
    } catch (error) {
      console.log(`Connection to hub ${hub} failed, retrying...`, error);
      retry();
    }
  };
  const retry = () => setTimeout(start, RETRY_DELAY_IN_MS);

  connection.on(method, handler);
  connection.onclose(error => {
    isConnected.set(false);
    console.log(`Connection to hub ${hub} closed`, error);
    retry();
  });
  void start();
  return isConnected.asReadonly();
}
