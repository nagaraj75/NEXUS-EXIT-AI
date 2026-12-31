// NEXUS EXIT Agent Runtime - Factory-style agent pipeline
// 9 stages, 11 agents, human gates at every stage
// Two blocker agents: Challenge (Red Team) & Independent Verification

import { randomUUID, createHash } from 'node:crypto';
import { sqldb } from '../server.mjs';

// ============================================================================
// AGENT DEFINITIONS - 11 Specialized Agents
// ============================================================================

export const AGENT_DEFINITIONS = [
  {
    id: 'portfolio-discovery',
    name: 'Portfolio Discovery Agent',
    stage: 'discover',
    order: 1,
    description: 'Correlates inventories, telemetry, ownership, contract & spend records',
    inputs: ['raw_inventories', 'telemetry', 'contracts', 'spend_records'],
    outputs: ['candidate_records', 'source_links', 'conflict_detection'],
    forbidden: ['invent_ownership_or_asset_presence'],
    can_block: false,
  },
  {
    id: 'viability-intelligence',
    name: 'Viability Intelligence Agent',
    stage: 'assess',
    order: 2,
    description: 'Evaluates strategic fit, support status, economics, usage, risk & redundancy',
    inputs: ['usage', 'cost', 'strategy', 'support_evidence'],
    outputs: ['ros_score', 'factor_breakdown', 'confidence', 'rationale'],
    forbidden: ['treat_score_as_automatic_retirement_approval'],
    can_block: false,
  },
  {
    id: 'dependency-cartographer',
    name: 'Dependency Cartographer',
    stage: 'assess',
    order: 3,
    description: 'Builds upstream/downstream graph: services, consumers, data, jobs, APIs, owners',
    inputs: ['asset_id', 'graph_sources', 'telemetry'],
    outputs: ['edges', 'consumer_list', 'confidence', 'unknowns', 'blast_radius'],
    forbidden: ['declare_graph_complete_without_coverage_caveat'],
    can_block: false,
  },
  {
    id: 'retirement-architect',
    name: 'Retirement Architect Agent',
    stage: 'decide',
    order: 4,
    description: 'Proposes target-state replacement, consolidation or retirement options',
    inputs: ['case_dossier', 'replacement_catalog', 'standards'],
    outputs: ['options', 'target_state_proposal', 'tradeoffs', 'blockers'],
    forbidden: ['assume_replacement_parity_without_evidence'],
    can_block: false,
  },
  {
    id: 'transition-planner',
    name: 'Transition Planner Agent',
    stage: 'plan',
    order: 5,
    description: 'Sequences consumer moves, compatibility changes, comms, tests & cutover',
    inputs: ['approved_target', 'consumers', 'change_policy'],
    outputs: ['task_plan', 'timeline', 'rollback', 'readiness_checklist', 'comms_plan'],
    forbidden: ['skip_rehearsal_or_rollback_planning'],
    can_block: false,
  },
  {
    id: 'data-steward',
    name: 'Data Steward Agent',
    stage: 'plan',
    order: 6,
    description: 'Determines archival, retention, legal hold, access, encryption & disposition',
    inputs: ['dataset_metadata', 'records_policy', 'legal_holds'],
    outputs: ['data_plan', 'policy_exceptions', 'retrieval_tests'],
    forbidden: ['recommend_deletion_with_unresolved_hold'],
    can_block: false,
  },
  {
    id: 'runbook-composer',
    name: 'Runbook Composer Agent',
    stage: 'plan',
    order: 7,
    description: 'Generates controlled scripts and runbooks from approved templates',
    inputs: ['approved_plan', 'allowlisted_tools'],
    outputs: ['scripts', 'dry_run_results', 'execution_scope', 'preconditions', 'postchecks'],
    forbidden: ['use_arbitrary_commands_or_secrets_in_text'],
    can_block: false,
  },
  {
    id: 'execution-orchestrator',
    name: 'Execution Orchestrator',
    stage: 'execute',
    order: 8,
    description: 'Manages tasks, windows, gates, limited actions & retries',
    inputs: ['approved_runbooks', 'change_windows', 'gate_approvals'],
    outputs: ['execution_logs', 'action_receipts', 'state_transitions'],
    forbidden: ['execute_outside_approved_scope_or_window'],
    can_block: false,
  },
  {
    id: 'challenge-agent',
    name: 'Challenge / Red Team Agent',
    stage: 'challenge',
    order: 9,
    description: 'Finds overlooked consumers, shared assets, seasonal use, legal risks, unsafe assumptions',
    inputs: ['plan', 'independent_evidence'],
    outputs: ['adversarial_findings', 'overlooked_risks', 'blockers', 'blocking_checklist'],
    forbidden: ['rubber_stamp_plan_or_share_planners_unsupported_assumptions'],
    can_block: true,  // INDEPENDENT BLOCKER
    independent: true,
  },
  {
    id: 'independent-verification',
    name: 'Independent Verification Agent',
    stage: 'verify',
    order: 10,
    description: 'Validates migrations, residual traffic, shutdown, archive access & cost removal',
    inputs: ['expected_outcomes', 'telemetry', 'execution_receipts'],
    outputs: ['pass_fail_exceptions', 'evidence_backed_results'],
    forbidden: ['accept_agent_claims_without_external_signals'],
    can_block: true,  // INDEPENDENT BLOCKER
    independent: true,
  },
  {
    id: 'audit-closure',
    name: 'Audit & Closure Agent',
    stage: 'close',
    order: 11,
    description: 'Packages decision history, approvals, evidence, control mapping & savings',
    inputs: ['all_approvals', 'checks', 'evidence'],
    outputs: ['closure_manifest', 'certificate_draft', 'audit_bundle'],
    forbidden: ['issue_final_certificate_before_policy_gate'],
    can_block: false,
  },
];

// ============================================================================
// STAGE DEFINITIONS - 9 Stages with Human Gates
// ============================================================================

export const STAGE_DEFINITIONS = [
  {
    id: 'discover',
    name: 'Discover',
    agents: ['portfolio-discovery'],
    human_gate: 'Owner validates candidate evidence',
    gate_criteria: 'Candidate list with source evidence',
    order: 1,
  },
  {
    id: 'assess',
    name: 'Assess',
    agents: ['viability-intelligence', 'dependency-cartographer'],
    human_gate: 'Owner validates assumptions',
    gate_criteria: 'Viability and risk review completed',
    order: 2,
  },
  {
    id: 'decide',
    name: 'Decide',
    agents: ['retirement-architect'],
    human_gate: 'Portfolio board approves retirement case',
    gate_criteria: 'Business case with options approved',
    order: 3,
  },
  {
    id: 'plan',
    name: 'Plan',
    agents: ['transition-planner', 'data-steward', 'runbook-composer'],
    human_gate: 'Architecture, data, security, operations sign-off',
    gate_criteria: 'Complete migration/archive/runbook with owners',
    order: 4,
  },
  {
    id: 'prepare',
    name: 'Prepare',
    agents: [],  // Human-driven preparation
    human_gate: 'Change approval and readiness gate',
    gate_criteria: 'Tested migration, validated archive/retrieval, notified consumers, scheduled change',
    order: 5,
  },
  {
    id: 'challenge',
    name: 'Challenge',
    agents: ['challenge-agent'],
    human_gate: 'Challenge findings reviewed and resolved',
    gate_criteria: 'No blocking findings from Red Team',
    order: 6,
  },
  {
    id: 'execute',
    name: 'Execute',
    agents: ['execution-orchestrator'],
    human_gate: 'High-risk shutdown approval (dual control)',
    gate_criteria: 'Approved staged shutdown actions',
    order: 7,
  },
  {
    id: 'verify',
    name: 'Verify',
    agents: ['independent-verification'],
    human_gate: 'Owner acceptance of verification results',
    gate_criteria: 'Independent verification passed, owner sign-off',
    order: 8,
  },
  {
    id: 'close',
    name: 'Close',
    agents: ['audit-closure'],
    human_gate: 'Final gate approval',
    gate_criteria: 'Signed closure checklist and evidence pack',
    order: 9,
  },
];

// ============================================================================
// AGENT STATE MACHINE
// ============================================================================

export const AGENT_STATES = [
  'PENDING',       // Waiting for stage to start
  'RUNNING',       // Agent actively working
  'AWAITING_GATE', // Agent done, waiting for human gate
  'BLOCKED',       // Blocker agent found issues
  'COMPLETED',     // Stage passed human gate
  'FAILED',        // Stage failed
];

// ============================================================================
// PIPELINE ORCHESTRATOR
// ============================================================================

export class AgentPipeline {
  constructor(tenant, caseId) {
    this.tenant = tenant;
    this.caseId = caseId;
    this.currentStageIndex = 0;
    this.stageStates = new Map(); // stageId -> { state, agentResults, gateStatus }
    this.pipelineState = 'PENDING';
    this.blocked = false;
    this.blockers = [];
  }

  async initialize() {
    // Load existing pipeline state from DB
    const existing = sqldb.prepare(
      'SELECT body FROM pipeline_state WHERE case_id=? AND tenant=?'
    ).get(this.caseId, this.tenant);
    
    if (existing) {
      const state = JSON.parse(existing.body);
      this.currentStageIndex = state.currentStageIndex || 0;
      this.stageStates = new Map(Object.entries(state.stageStates || {}));
      this.pipelineState = state.pipelineState || 'PENDING';
      this.blocked = state.blocked || false;
      this.blockers = state.blockers || [];
    }
    
    // Initialize all stages
    for (const stage of STAGE_DEFINITIONS) {
      if (!this.stageStates.has(stage.id)) {
        this.stageStates.set(stage.id, {
          state: 'PENDING',
          agentResults: {},
          gateStatus: 'PENDING',
          startedAt: null,
          completedAt: null,
        });
      }
    }
    
    await this.persist();
  }

  async persist() {
    const state = {
      caseId: this.caseId,
      tenant: this.tenant,
      currentStageIndex: this.currentStageIndex,
      stageStates: Object.fromEntries(this.stageStates),
      pipelineState: this.pipelineState,
      blocked: this.blocked,
      blockers: this.blockers,
      updatedAt: new Date().toISOString(),
    };
    
    sqldb.prepare(
      'INSERT INTO pipeline_state(case_id, tenant, body) VALUES (?,?,?) ON CONFLICT(case_id,tenant) DO UPDATE SET body=excluded.body'
    ).run(this.caseId, this.tenant, JSON.stringify(state));
  }

  getCurrentStage() {
    return STAGE_DEFINITIONS[this.currentStageIndex];
  }

  async runStage(stageId, inputs = {}) {
    const stage = STAGE_DEFINITIONS.find(s => s.id === stageId);
    if (!stage) throw new Error(`Unknown stage: ${stageId}`);
    
    const stageState = this.stageStates.get(stageId);
    stageState.state = 'RUNNING';
    stageState.startedAt = new Date().toISOString();
    await this.persist();

    const results = {};
    
    // Run each agent in the stage
    for (const agentId of stage.agents) {
      const agentDef = AGENT_DEFINITIONS.find(a => a.id === agentId);
      const result = await this.runAgent(agentDef, inputs, stageId);
      results[agentId] = result;
      
      // Check if this agent can block and did
      if (result.blocked) {
        stageState.state = 'BLOCKED';
        this.blocked = true;
        this.blockers.push({
          agent: agentId,
          stage: stageId,
          findings: result.blockers,
          timestamp: new Date().toISOString(),
        });
        await this.persist();
        return { blocked: true, blockers: result.blockers, results };
      }
    }

    // All agents done, move to awaiting gate
    stageState.state = 'AWAITING_GATE';
    stageState.agentResults = results;
    stageState.completedAt = new Date().toISOString();
    await this.persist();

    return { blocked: false, results };
  }

  async runAgent(agentDef, inputs, stageId) {
    // In a real implementation, this would call the actual agent (LLM + tools)
    // For now, simulate agent execution with structured output
    const agentState = {
      agent: agentDef.id,
      stage: stageId,
      status: 'RUNNING',
      startedAt: new Date().toISOString(),
    };

    // Simulate agent work - in production, call actual agent
    const result = await this.simulateAgent(agentDef, inputs);

    agentState.status = result.blocked ? 'BLOCKED' : 'COMPLETED';
    agentState.completedAt = new Date().toISOString();
    agentState.output = result;

    // Persist agent execution record
    sqldb.prepare(
      'INSERT INTO agent_executions(id, case_id, tenant, agent_id, stage_id, input, output, status, started_at, completed_at) VALUES (?,?,?,?,?,?,?,?,?,?)'
    ).run(
      randomUUID(),
      this.caseId,
      this.tenant,
      agentDef.id,
      stageId,
      JSON.stringify(inputs),
      JSON.stringify(result),
      agentState.status,
      agentState.startedAt,
      agentState.completedAt
    );

    return result;
  }

  async simulateAgent(agentDef, inputs) {
    // Simulate agent work - in production, this calls the actual agent LLM
    // Returns structured output matching agent's defined outputs
    
    switch (agentDef.id) {
      case 'portfolio-discovery':
        return {
          candidates_found: 5,
          sources: ['cmdb', 'cloud', 'apm'],
          conflicts: 0,
          evidence_refs: ['ref-1', 'ref-2'],
        };
      
      case 'viability-intelligence':
        return {
          ros: 78,
          rrs: 42,
          factors: { usage: 15, cost: 20, overlap: 20, eol: 15, alignment: 15, redundancy: 15 },
          confidence: 0.85,
          rationale: 'High cost, declining usage, replacement available',
        };
      
      case 'dependency-cartographer':
        return {
          edges: 12,
          consumers: 4,
          unknowns: 1,
          blast_radius: 'low',
          confidence: 0.92,
        };
      
      case 'retirement-architect':
        return {
          options: ['Retire', 'Consolidate'],
          target_state: 'Unified Order Gateway',
          tradeoffs: { retire: 'save $182k/yr', consolidate: 'partial savings' },
          blockers: [],
        };
      
      case 'transition-planner':
        return {
          tasks: 8,
          timeline_weeks: 6,
          rollback_defined: true,
          readiness_items: 7,
        };
      
      case 'data-steward':
        return {
          datasets_archived: 3,
          legal_holds_resolved: 1,
          retrieval_tests_passed: 3,
        };
      
      case 'runbook-composer':
        return {
          scripts: 5,
          dry_run_passed: true,
          preconditions_verified: 5,
        };
      
      case 'execution-orchestrator':
        return {
          actions_executed: 12,
          receipts_captured: 12,
          production_writes: 0,
        };
      
      case 'challenge-agent':
        // The blocker agent - can return blocked=true
        const hasIssues = Math.random() < 0.1; // 10% chance of finding issues
        if (hasIssues) {
          return {
            blocked: true,
            blockers: ['Undocumented seasonal consumer detected', 'Shared library dependency not migrated'],
            findings: ['Seasonal peak usage in Q4', 'notify-lib used by 14 services'],
            severity: 'high',
          };
        }
        return {
          blocked: false,
          findings: ['No critical issues found'],
          severity: 'none',
        };
      
      case 'independent-verification':
        // The other blocker agent
        const verificationFailed = Math.random() < 0.05; // 5% chance
        if (verificationFailed) {
          return {
            blocked: true,
            blockers: ['Residual traffic detected on legacy endpoint'],
            findings: ['5 req/min still hitting legacy API', 'Archive retrieval test passed'],
            severity: 'high',
          };
        }
        return {
          blocked: false,
          findings: ['All migrations verified', 'Zero residual traffic', 'Archive integrity confirmed'],
          severity: 'none',
        };
      
      case 'audit-closure':
        return {
          certificate_issued: true,
          evidence_items: 47,
          savings_verified: 182000,
        };
      
      default:
        return { status: 'completed' };
    }
  }

  async passHumanGate(stageId, approved, notes = '') {
    const stageState = this.stageStates.get(stageId);
    if (!stageState) throw new Error(`Stage not found: ${stageId}`);
    
    if (stageState.state !== 'AWAITING_GATE') {
      throw new Error(`Stage not awaiting gate: ${stageState.state}`);
    }

    if (approved) {
      stageState.state = 'COMPLETED';
      stageState.gateStatus = 'APPROVED';
      stageState.gateNotes = notes;
      stageState.gatedAt = new Date().toISOString();
      
      // Move to next stage
      this.currentStageIndex = STAGE_DEFINITIONS.findIndex(s => s.id === stageId) + 1;
      
      // If this was the last stage, pipeline complete
      if (this.currentStageIndex >= STAGE_DEFINITIONS.length) {
        this.pipelineState = 'COMPLETED';
      }
    } else {
      stageState.gateStatus = 'REJECTED';
      stageState.gateNotes = notes;
      this.pipelineState = 'REJECTED';
    }

    await this.persist();
    return { success: approved, pipelineState: this.pipelineState };
  }

  getPipelineStatus() {
    return {
      caseId: this.caseId,
      tenant: this.tenant,
      pipelineState: this.pipelineState,
      currentStage: this.getCurrentStage()?.id,
      currentStageIndex: this.currentStageIndex,
      blocked: this.blocked,
      blockers: this.blockers,
      stages: Array.from(this.stageStates.entries()).map(([id, state]) => ({
        id,
        ...state,
      })),
    };
  }
}

// ============================================================================
// PIPELINE STATE TABLE (run once at startup)
// ============================================================================

export function initPipelineTables() {
  sqldb.exec(`
    CREATE TABLE IF NOT EXISTS pipeline_state (
      case_id TEXT,
      tenant TEXT,
      body TEXT NOT NULL,
      PRIMARY KEY (case_id, tenant)
    );

    CREATE TABLE IF NOT EXISTS agent_executions (
      id TEXT PRIMARY KEY,
      case_id TEXT,
      tenant TEXT,
      agent_id TEXT,
      stage_id TEXT,
      input TEXT,
      output TEXT,
      status TEXT,
      started_at TEXT,
      completed_at TEXT
    );

    CREATE INDEX IF NOT EXISTS idx_pipeline_case ON pipeline_state(case_id);
    CREATE INDEX IF NOT EXISTS idx_agent_exec_case ON agent_executions(case_id);
    CREATE INDEX IF NOT EXISTS idx_agent_exec_stage ON agent_executions(stage_id);
  `);
}

// All constants exported inline above