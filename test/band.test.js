import { describe, it, expect } from 'vitest';

const band = (ros) => (ros >= 70 ? 'Shortlist' : ros >= 50 ? 'Investigate' : 'Defer');

describe('ROS band classification', () => {
  it('classifies ROS >= 70 as Shortlist', () => {
    expect(band(70)).toBe('Shortlist');
    expect(band(85)).toBe('Shortlist');
    expect(band(100)).toBe('Shortlist');
  });
  it('classifies ROS 50-69 as Investigate', () => {
    expect(band(50)).toBe('Investigate');
    expect(band(64)).toBe('Investigate');
    expect(band(69)).toBe('Investigate');
  });
  it('classifies ROS < 50 as Defer', () => {
    expect(band(0)).toBe('Defer');
    expect(band(44)).toBe('Defer');
    expect(band(49)).toBe('Defer');
  });
});
