import { HubConnection, HubConnectionBuilder } from '@microsoft/signalr';
import { PositionDto } from '../../types/position-dto';
import { AxisSignalRService } from './axis-signal-r.service';

describe('AxisSignalRService', () => {
  it('hands the last position to a page that is opened later', () => {
    const handlers: { [method: string]: (data: any) => void } = {};
    spyOn(HubConnectionBuilder.prototype, 'build').and.returnValue({
      on: (method: string, handler: (data: any) => void) => handlers[method] = handler,
      onclose: () => { },
      start: () => Promise.resolve()
    } as unknown as HubConnection);
    const service = new AxisSignalRService();

    handlers['PositionChanged'](JSON.parse('{"x":{"Unit":"LengthUnit.Millimeter","Value":1},"y":{"Unit":"LengthUnit.Millimeter","Value":1}}'));
    handlers['PositionChanged'](JSON.parse('{"x":{"Unit":"LengthUnit.Millimeter","Value":82.7},"y":{"Unit":"LengthUnit.Millimeter","Value":2}}'));

    const received: PositionDto[] = [];
    service.positionChanged.subscribe(position => received.push(position));
    expect(received.map(position => [position.x.Value, position.y.Value])).toEqual([[82.7, 2]]);
  });
});
