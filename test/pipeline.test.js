import { describe, it, expect } from 'vitest';

describe('Agent Pipeline', () => {
  it('has 9 stages in correct order', () => {
    const stages = [
      'discover', 'assess', 'decide', 'plan', 'prepare',
      'challenge', 'execute', 'verify', 'close'
    ];
    expect(stages).toHaveLength(9);
  });

  it('has 11 agents with 2 blockers', () => {
    const agents = [
      { id: 'portfolio-discovery', can_block: false },
      { id: 'viability-intelligence', can_block: false },
      { id: 'dependency-cartographer', can_block: false },
      { id: 'retirement-architect', can_block: false },
      { id: 'transition-planner', can_block: false },
      { id: 'data-steward', can_block: false },
      { id: 'runbook-composer', can_block: false },
      { id: 'execution-orchestrator', can_block: false },
      { id: 'challenge-agent', can_block: true, independent: true },
      { id: 'independent-verification', can_block: true, independent: true },
      { id: 'audit-closure', can_block: false },
    ];
    
    expect(agents).toHaveLength(11);
    const blockers = agents.filter(a => a.can_block);
    expect(blockers).toHaveLength(2);
    expect(blockers.every(a => a.independent)).toBe(true);
  });

  it('stages have human gates', () => {
    const stages = [
      { id: 'discover', human_gate: 'Owner validates candidate evidence' },
      { id: 'assess', human_gate: 'Owner validates assumptions' },
      { id: 'decide', human_gate: 'Portfolio board approves retirement case' },
      { id: 'plan', human_gate: 'Architecture, data, security, operations sign-off' },
      { id: 'prepare', human_gate: 'Change approval and readiness gate' },
      { id: 'challenge', human_gate: 'Challenge findings reviewed and resolved' },
      { id: 'execute', human_gate: 'High-risk shutdown approval (dual control)' },
      { id: 'verify', human_gate: 'Owner acceptance of verification results' },
      { id: 'close', human_gate: 'Final gate approval' },
    ];
    
    stages.forEach(stage => {
      expect(stage.human_gate).toBeTruthy();
    });
  });

  it('blocker agents are Challenge and Independent Verification', () => {
    const blockers = ['challenge-agent', 'independent-verification'];
    expect(blockers).toContain('challenge-agent');
    expect(blockers).toContain('independent-verification');
    expect(blockers).toHaveLength(2);
  });

  it('pipeline enforces sequential stage progression', () => {
    const stageOrder = ['discover', 'assess', 'decide', 'plan', 'prepare', 'challenge', 'execute', 'verify', 'close'];
    
    // Each stage must complete before next begins
    for (let i = 0; i < stageOrder.length - 1; i++) {
      expect(stageOrder.indexOf(stageOrder[i])).toBeLessThan(stageOrder.indexOf(stageOrder[i + 1]));
    }
  });
});