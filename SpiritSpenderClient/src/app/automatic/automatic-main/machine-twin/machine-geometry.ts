import { PositionDto } from '../../../shared/types/position-dto';

/** The bottle counts as above a glass up to this distance */
const SAME_POSITION_IN_MM = 1;

export function isSamePosition(a: PositionDto, b: PositionDto): boolean {
  return Math.abs(a.x.Value - b.x.Value) <= SAME_POSITION_IN_MM && Math.abs(a.y.Value - b.y.Value) <= SAME_POSITION_IN_MM;
}
