import { expect, it } from 'vitest';
import { turned } from '../../src/v2/map/glide';

const turn = (deltaY: number, more = {}) =>
  2 ** turned({ deltaY, deltaMode: 0, ctrlKey: false, ...more });

it('zooms by a fifth for each notch of the wheel, and never jumps', () => {
  expect(turn(-100)).toBeCloseTo(1.2);
  expect(turn(100)).toBeCloseTo(1 / 1.2);
  // Firefox counts lines. A touchpad sends many small turns.
  expect(turn(-3, { deltaMode: 1 })).toBeCloseTo(1.2, 1);
  expect(turn(-4)).toBeLessThan(1.01);
  expect(turn(-4, { ctrlKey: true })).toBeCloseTo(1.04, 1);
  expect(turn(-5000)).toBeCloseTo(1.44);
  expect(turn(0)).toBe(1);
});
