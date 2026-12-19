import { HubConnectionBuilder } from '@microsoft/signalr';
import { environment } from '../../../../environments/environment';

const RETRY_DELAY_IN_MS = 5000;

/** Connects to a hub of the server, calls the handler for each message and reconnects when the connection is lost. */
export function listenToHub<T>(hub: string, method: string, handler: (data: T) => void): void {
  const connection = new HubConnectionBuilder()
    .withUrl(environment.signalRBaseUrl + hub)
    .build();

  const start = async (): Promise<void> => {
    try {
      await connection.start();
      console.log(`Connected to hub ${hub}`);
    } catch (error) {
      console.log(`Connection to hub ${hub} failed, retrying...`, error);
      retry();
    }
  };
  const retry = () => setTimeout(start, RETRY_DELAY_IN_MS);

  connection.on(method, handler);
  connection.onclose(error => {
    console.log(`Connection to hub ${hub} closed`, error);
    retry();
  });
  void start();
}
