import { describe, expect, it } from 'vitest';
import { DPAD_DEAD_ZONE, dpadDirection } from '../../src/ui/dpad';

describe('Steuerkreuz: Richtung aus Berührungspunkt (SPEC 3.1)', () => {
  const size = 100;

  it.each([
    [10, 50, 'left'],
    [90, 50, 'right'],
    [50, 10, 'up'],
    [50, 90, 'down'],
    [5, 3, 'up'],
    [3, 95, 'left'],
    [20, 40, 'left'],
    [80, 60, 'right'],
  ] as const)('Punkt (%i, %i) → %s', (x, y, expected) => {
    expect(dpadDirection(x, y, size, size)).toBe(expected);
  });

  it('löst in der Mitte keine Richtung aus', () => {
    expect(dpadDirection(50, 50, size, size)).toBeNull();
    const justInside = 50 + DPAD_DEAD_ZONE * size * 0.9;
    expect(dpadDirection(justInside, 50, size, size)).toBeNull();
    const justOutside = 50 + DPAD_DEAD_ZONE * size * 1.1;
    expect(dpadDirection(justOutside, 50, size, size)).toBe('right');
  });

  it('funktioniert auch bei nicht quadratischer Fläche', () => {
    expect(dpadDirection(10, 30, 200, 60)).toBe('left');
    expect(dpadDirection(100, 2, 200, 60)).toBe('up');
  });

  it('liefert bei leerer Fläche nichts', () => {
    expect(dpadDirection(0, 0, 0, 0)).toBeNull();
  });
});
