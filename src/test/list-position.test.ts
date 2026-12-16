import { expect, it } from 'vitest';
import { listPosition } from '@/features/business/list-position';
it('preserves the position of an edited record', () => {
  expect(listPosition(7, [{ display_order: 0 }, { display_order: 9 }])).toBe(7);
});
it('places a new record after existing positions', () => {
  expect(listPosition(undefined, [{ display_order: 0 }, { display_order: 9 }])).toBe(10);
});
it('starts an empty list at zero', () => {
  expect(listPosition(undefined, [])).toBe(0);
});