import { PositionDto } from '../../../shared/types/position-dto';

/**
 * The machine is drawn from the front and slightly from above. One unit is one millimeter in X direction.
 * The origin is the point below the bottle when both axes are at 0, at the back left.
 */
export const VIEW = { left: -66, top: -188, width: 376, height: 374 };
export const VIEW_BOX = `${VIEW.left} ${VIEW.top} ${VIEW.width} ${VIEW.height}`;

/** The area of one glass, relative to the center of its hole. Has to fit between two neighbors. */
export const GLASS = { left: -34, top: -36, width: 68, height: 64 };
export const GLASS_VIEW_BOX = `${GLASS.left} ${GLASS.top} ${GLASS.width} ${GLASS.height}`;

/** The Y axis looks shorter because it leads away from the viewer */
const DEPTH = 0.95;

/** The bottle counts as above a glass up to this distance */
const SAME_POSITION_IN_MM = 1;

export interface Point {
  x: number;
  y: number;
}

export function project(position: PositionDto): Point {
  return { x: position.x.Value, y: position.y.Value * DEPTH };
}

export function isSamePosition(a: PositionDto, b: PositionDto): boolean {
  return Math.abs(a.x.Value - b.x.Value) <= SAME_POSITION_IN_MM && Math.abs(a.y.Value - b.y.Value) <= SAME_POSITION_IN_MM;
}
