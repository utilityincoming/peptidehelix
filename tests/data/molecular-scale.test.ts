import { expect, it } from 'vitest';
import { fittedScale, project, span, turn, type Chain } from '../../src/lib/molecular-scale';

const chain: Chain = { positions: [1, 2, 4], view: [[0, 0, 0], [3, 4, 0], [12, 4, 2]] };

it('preserves physical separations, fixed magnification and gaps through a full rotation', () => {
  const scale = fittedScale(chain.view);
  for (let angle = 0; angle <= 360; angle += 5) {
    const result = project(chain, angle, scale);
    expect(span(turn(chain.view, angle))).toBeCloseTo(span(chain.view), 10);
    expect(result.ruler).toBeCloseTo(5 * scale);
    expect(result.projected).toBeLessThanOrEqual(span(chain.view) + 1e-10);
    expect(result.links).toHaveLength(1);
    expect(result.links[0].b.position).toBe(2);
    expect(result.points.every(p => p.x >= 21 && p.x <= 459 && p.y >= 18 && p.y <= 194)).toBe(true);
  }
});

it('shows foreshortening and a calibrated five angstrom ruler', () => {
  const line: Chain = { positions: [1, 2], view: [[0, 0, 0], [5, 0, 0]] };
  const face = project(line, 0, 10);
  expect(face.points[1].x - face.points[0].x).toBe(face.ruler);
  expect(project(line, 90, 10).projected).toBeCloseTo(0);
  expect(project(line, 180, 10).projected).toBeCloseTo(5);
});
