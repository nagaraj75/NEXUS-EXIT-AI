import { describe, it, expect } from 'vitest';

const BLOCKERS = [
  'Legal hold',
  'Unknown critical consumer',
  'Unresolved high-criticality data',
  'Missing accountable owner',
];

describe('Hard blockers logic', () => {
  it('identifies when any blocker is present', () => {
    const hasBlocker = (selected) => selected.some((b) => BLOCKERS.includes(b));
    expect(hasBlocker([])).toBe(false);
    expect(hasBlocker(['Legal hold'])).toBe(true);
    expect(hasBlocker(['Unknown critical consumer'])).toBe(true);
    expect(hasBlocker(['Missing accountable owner'])).toBe(true);
  });
});

describe('ROS/RRS band thresholds', () => {
  it('applies correct ROS bands', () => {
    const rosBand = (ros) => (ros >= 70 ? 'Review shortlist' : ros >= 50 ? 'Investigate' : 'Defer');
    expect(rosBand(72)).toBe('Review shortlist');
    expect(rosBand(64)).toBe('Investigate');
    expect(rosBand(44)).toBe('Defer');
  });
  it('applies correct RRS bands', () => {
    const rrsBand = (rrs) =>
      rrs >= 70
        ? 'Enhanced review · restricted execution'
        : rrs >= 40
          ? 'Standard enhanced checks'
          : 'Normal gates';
    expect(rrsBand(71)).toBe('Enhanced review · restricted execution');
    expect(rrsBand(55)).toBe('Standard enhanced checks');
    expect(rrsBand(38)).toBe('Normal gates');
  });
});

describe('ROS weights sum to 100%', () => {
  const ROS_WEIGHTS = [
    ['Low / declining business usage', 15],
    ['High operating / licensing cost', 20],
    ['Capability overlap / replacement available', 20],
    ['Unsupported / end-of-life status', 15],
    ['Low strategic alignment', 15],
    ['Operational redundancy / low criticality', 15],
  ];
  it('weights sum to 100', () => {
    const sum = ROS_WEIGHTS.reduce((acc, [, w]) => acc + w, 0);
    expect(sum).toBe(100);
  });
});
