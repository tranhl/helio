/** A piece of confetti in flight (see confetti.ts). Positions in CSS pixels, speeds per second. */
export interface Piece {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Its turn in the plane of the screen, radians, and how fast it turns. */
  angle: number;
  spin: number;
  /** How far through a flip it is (the paper tumbling end over end), radians, and how fast it flips. */
  flip: number;
  flipSpeed: number;
  /** Its sway from side to side as it falls: where in the sway it starts, radians. */
  sway: number;
  width: number;
  height: number;
  color: string;
}
