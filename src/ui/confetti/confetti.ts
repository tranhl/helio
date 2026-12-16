/**
 * A burst of confetti over the page, for something finished: paper shot up from the bottom
 * corners, tumbling and swaying as it falls, gone in a little over two seconds. It's drawn on a
 * canvas laid over everything, on the app's frame loop (see eachFrame), and the pointer goes
 * through it. With reduced motion asked for, there's none.
 */
import { eachFrame } from '../../common/audio/sync.ts';
import type { Piece } from './confetti.types.ts';

const COLORS = ['--accent', '--good', '--info', '--bad', '--text']; // the app's own
const GRAVITY = 900; // px/s²
const DRAG = 1.6; // the share of its speed a piece keeps after a second: e^−DRAG
const SWAY = 70; // px/s, side to side as it falls
const LIFE = 2.4; // seconds, the last FADE of them fading out
const FADE = 0.5;

/** Sets off a burst: `pieces` of confetti, more for something bigger. */
export function confetti(pieces = 90): void {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const canvas = document.createElement('canvas');
  canvas.className = 'confetti';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.append(canvas);
  const { innerWidth: width, innerHeight: height } = window;
  const scale = window.devicePixelRatio || 1;
  canvas.width = width * scale;
  canvas.height = height * scale;
  const draw = canvas.getContext('2d');
  if (!draw) return canvas.remove();
  draw.scale(scale, scale);

  const style = getComputedStyle(document.documentElement);
  const colors = COLORS.map((name) => style.getPropertyValue(name).trim()).filter(Boolean);
  const flying = Array.from({ length: pieces }, (_, i) => launch(i % 2 === 0, width, height, colors[i % colors.length]));
  const start = performance.now();
  let last = start;
  const stop = eachFrame(() => {
    const now = performance.now();
    const step = Math.min(0.05, (now - last) / 1000); // a frame dropped doesn't fling the paper
    const age = (now - start) / 1000;
    last = now;
    draw.clearRect(0, 0, width, height);
    draw.globalAlpha = Math.min(1, (LIFE - age) / FADE);
    for (const piece of flying) {
      fly(piece, step, age);
      draw.save();
      draw.translate(piece.x, piece.y);
      draw.rotate(piece.angle);
      draw.fillStyle = piece.color;
      const tumbling = Math.abs(Math.cos(piece.flip)); // edge-on, then face-on, as it flips
      draw.fillRect(-piece.width / 2, (-piece.height / 2) * tumbling, piece.width, piece.height * tumbling);
      draw.restore();
    }
    if (age >= LIFE || flying.every((piece) => piece.y > height + 20)) {
      stop();
      canvas.remove();
    }
  });
}

/** A piece shot up from a bottom corner and in toward the middle, high enough to reach most of the way up. */
function launch(fromLeft: boolean, width: number, height: number, color: string): Piece {
  const aim = ((55 + Math.random() * 30) * Math.PI) / 180; // above the horizontal
  const speed = Math.sqrt(2 * GRAVITY * height) * (1.1 + Math.random() * 0.9); // drag takes the rest
  const size = 7 + Math.random() * 6;
  return {
    x: fromLeft ? Math.random() * width * 0.08 : width * (1 - Math.random() * 0.08),
    y: height + 10,
    vx: (fromLeft ? 1 : -1) * Math.cos(aim) * speed,
    vy: -Math.sin(aim) * speed,
    angle: Math.random() * Math.PI,
    spin: (Math.random() - 0.5) * 12,
    flip: Math.random() * Math.PI,
    flipSpeed: 6 + Math.random() * 8,
    sway: Math.random() * Math.PI * 2,
    width: size,
    height: size * 0.6,
    color,
  };
}

/** Moves a piece on by `step` seconds: gravity, the air slowing it, and a sway once it falls. */
function fly(piece: Piece, step: number, age: number) {
  const kept = Math.exp(-DRAG * step);
  piece.vx *= kept;
  piece.vy = piece.vy * kept + GRAVITY * step;
  piece.x += (piece.vx + (piece.vy > 0 ? Math.sin(age * 4 + piece.sway) * SWAY : 0)) * step;
  piece.y += piece.vy * step;
  piece.angle += piece.spin * step;
  piece.flip += piece.flipSpeed * step;
}
