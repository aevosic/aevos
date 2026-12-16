import { AlertTriangle, ArrowRight, FileCode2, GitBranch, ShieldCheck } from 'lucide-react';
import {
  formatDuration,
  formatRam,
  formatRelativeTime,
} from '../lib/ledgerEngine';
import type {
  ActiveView,
  DashboardMetrics,
  EffectiveDeposit,
  FileCollision,
  Project,
} from '../lib/types';
import { StatusIndicator } from './StatusIndicator';

interface OverviewViewProps {
  metrics: DashboardMetrics;
  deposits: EffectiveDeposit[];
  projects: Project[];
  collisions: FileCollision[];
  selectedProject: Project | null;
  chainValid: boolean;
  headHash: string;
  onSelectView: (view: ActiveView) => void;
  onInspectInGraph: (projectId: string) => void;
  onSelectReviewDeposit: (depositId: string) => void;
  onCompleteRunning: (depositId: string) => Promise<void>;
  onOpenLogDeposit: () => void;
}

export function OverviewView({
  metrics,
  deposits,
  projects,
  collisions,
  selectedProject,
  chainValid,
  headHash,
  onSelectView,
  onInspectInGraph,
  onSelectReviewDeposit,
  onCompleteRunning,
  onOpenLogDeposit,
}: OverviewViewProps) {
  const projectMap = new Map(projects.map((p) => [p.id, p]));
  const runningDeposits = deposits.filter((d) => d.effectiveStatus === 'running');
  const waitingDeposits = deposits.filter((d) => d.effectiveStatus === 'waiting_review');
  const recentDeposits = deposits.slice(0, 8);

  return (
    <div className="space-y-8">
      {/* Scope Heading */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-[28px] font-semibold tracking-tight text-[var(--al-ink)] text-balance">
            {selectedProject ? selectedProject.name : 'Workspace Operations'}
          </h1>
          <p className="mt-1 text-sm text-[var(--al-muted)]">
            {selectedProject
              ? `${selectedProject.description} · ${selectedProject.repoPath}`
              : 'Live agent activity, director review queue, file-overlap guardrails, and append-only telemetry.'}
          </p>
        </div>

        {selectedProject && (
          <button
            type="button"
            onClick={() => onInspectInGraph(selectedProject.id)}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-[var(--al-ink)] bg-[var(--al-paper)] border border-[var(--al-rule)] rounded-full hover:border-[var(--al-ember)] transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            <GitBranch className="w-3.5 h-3.5 text-[var(--al-ember)]" aria-hidden="true" />
            <span>Open Project Graph</span>
          </button>
        )}
      </div>

      {/* Primary KPI Strip — Light-Weight Numerals on Flat Warm Cards */}
      <section
        aria-label="Key telemetry metrics"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
      >
        <div className="al-card p-5">
          <div className="al-meta-label">Active agents</div>
          <div className="mt-2.5 flex items-baseline justify-between gap-2">
            <span className="al-stat-num text-[var(--al-ink)]">
              {metrics.runningCount}
            </span>
            <span className="font-mono text-xs tabular-nums text-[var(--al-sage)]">
              {formatRam(metrics.totalRamActiveMb)} RAM
            </span>
          </div>
          <div className="mt-2.5 text-xs text-[var(--al-muted)] font-mono tabular-nums">
            Peak {formatRam(metrics.peakRamMb)} · Avg {formatRam(metrics.avgRamMb)}
          </div>
        </div>

        <div className="al-card p-5">
          <div className="al-meta-label">Waiting on me</div>
          <div className="mt-2.5 flex items-baseline justify-between gap-2">
            <span
              className={`al-stat-num ${
                metrics.waitingReviewCount > 0
                  ? 'text-[var(--al-ember-text)]'
                  : 'text-[var(--al-ink)]'
              }`}
            >
              {metrics.waitingReviewCount}
            </span>
            <button
              type="button"
              onClick={() => onSelectView('review')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[var(--al-ember-text)] hover:underline whitespace-nowrap"
            >
              <span>Triage</span>
              <ArrowRight className="w-3 h-3" aria-hidden="true" />
            </button>
          </div>
          <div className="mt-2.5 text-xs text-[var(--al-muted)]">
            {metrics.waitingReviewCount === 0
              ? 'All deposits reviewed'
              : 'Deposits awaiting director sign-off'}
          </div>
        </div>

        <div className="al-card p-5">
          <div className="al-meta-label">Latency (P50 / P95)</div>
          <div className="mt-2.5 flex items-baseline gap-1.5 tabular-nums">
            <span className="al-stat-num text-[var(--al-ink)]">
              {metrics.p50LatencyMs}
              <span className="text-sm font-mono text-[var(--al-muted)] ml-0.5">ms</span>
            </span>
            <span className="text-xs text-[var(--al-ghost)]">/</span>
            <span className="font-mono text-sm text-[var(--al-muted)]">
              {metrics.p95LatencyMs}ms
            </span>
          </div>
          <div className="mt-2.5 text-xs text-[var(--al-muted)] font-mono tabular-nums">
            {formatDuration(metrics.totalRuntimeMs)} total runtime
          </div>
        </div>

        <div className="al-card p-5">
          <div className="al-meta-label">Completion & chain</div>
          <div className="mt-2.5 flex items-baseline justify-between gap-2">
            <span className="al-stat-num text-[var(--al-ink)]">
              {metrics.successRate}%
            </span>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-mono bg-[var(--al-moss-chip)] text-[var(--al-moss-text)]">
              <ShieldCheck className="w-3 h-3" aria-hidden="true" />
              <span>{chainValid ? headHash.slice(0, 8) : 'Check'}</span>
            </span>
          </div>
          <div className="mt-2.5 text-xs text-[var(--al-muted)] font-mono tabular-nums">
            {metrics.doneCount} done · {metrics.failedCount} failed · {metrics.totalDeposits} total
          </div>
        </div>
      </section>

      {/* Main Split: Live & Recent Deposits (Left) + Review & Collision Guardrails (Right) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-7 items-start">
        <div className="xl:col-span-8 space-y-6">
          {/* Running Right Now */}
          {runningDeposits.length > 0 && (
            <section aria-label="Running right now">
              <div className="flex items-center justify-between mb-3 px-1">
                <h2 className="al-meta-label">Running right now</h2>
                <span className="text-xs font-mono tabular-nums text-[var(--al-muted)]">
                  {runningDeposits.length} active
                </span>
              </div>

              <div className="al-card divide-y divide-[var(--al-rule-soft)] overflow-hidden">
                {runningDeposits.map((dep) => {
                  const proj = projectMap.get(dep.projectId);
                  return (
                    <div
                      key={dep.id}
                      className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center flex-wrap gap-x-2 gap-y-0.5 text-xs text-[var(--al-muted)]">
                          <span className="font-medium text-[var(--al-ink)]">
                            {dep.agentLabel}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{proj?.name ?? dep.projectId}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">#{dep.seq}</span>
                        </div>
                        <p className="text-sm font-medium text-[var(--al-ink)]">
                          {dep.summary}
                        </p>
                        {dep.artifacts.length > 0 && (
                          <div className="flex items-center flex-wrap gap-x-3 gap-y-1 text-xs font-mono text-[var(--al-muted)]">
                            {dep.artifacts.map((art) => (
                              <span key={art} className="truncate max-w-xs">
                                {art}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="flex items-center sm:flex-col sm:items-end justify-between gap-1.5 shrink-0">
                        <div className="flex items-center gap-2.5">
                          <StatusIndicator status={dep.effectiveStatus} />
                          <button
                            type="button"
                            onClick={() => onCompleteRunning(dep.id)}
                            className="px-3 py-1 text-[11px] font-medium text-[var(--al-ink)] bg-[var(--al-paper-soft)] border border-[var(--al-rule)] rounded-full hover:border-[var(--al-moss)] hover:text-[var(--al-moss-text)] transition-colors whitespace-nowrap"
                          >
                            Mark done
                          </button>
                        </div>
                        <div className="font-mono text-xs tabular-nums text-[var(--al-muted)]">
                          {formatRam(dep.ramMb)} · {dep.latencyMs}ms · {formatDuration(dep.runtimeMs)}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Recent Deposits Table */}
          <section aria-label="Recent audit deposits">
            <div className="flex items-center justify-between mb-3 px-1">
              <h2 className="al-meta-label">Recent deposits</h2>
              <button
                type="button"
                onClick={() => onSelectView('ledger')}
                className="text-xs font-medium text-[var(--al-muted)] hover:text-[var(--al-ember-text)] transition-colors"
              >
                View full ledger →
              </button>
            </div>

            {recentDeposits.length === 0 ? (
              <div className="al-card p-8 text-center">
                <p className="text-sm text-[var(--al-muted)]">
                  No deposits recorded for this scope yet.
                </p>
                <button
                  type="button"
                  onClick={onOpenLogDeposit}
                  className="mt-4 px-4 py-2 text-xs font-medium text-white bg-[var(--al-ember)] hover:bg-[var(--al-ember-hover)] rounded-full transition-colors"
                >
                  Log first deposit
                </button>
              </div>
            ) : (
              <div className="al-card overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[var(--al-rule-soft)] text-[11px] font-mono uppercase tracking-wider text-[var(--al-muted)]">
                      <th className="py-3 pl-5 pr-3 font-medium">Seq</th>
                      <th className="py-3 px-3 font-medium">Agent & Summary</th>
                      <th className="py-3 px-3 font-medium">Project</th>
                      <th className="py-3 px-3 font-medium">Status</th>
                      <th className="py-3 px-3 font-medium text-right">RAM</th>
                      <th className="py-3 pl-3 pr-5 font-medium text-right">Latency</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--al-rule-soft)] text-sm">
                    {recentDeposits.map((dep) => {
                      const proj = projectMap.get(dep.projectId);
                      return (
                        <tr
                          key={dep.id}
                          className="hover:bg-[var(--al-paper-soft)] transition-colors"
                        >
                          <td className="py-3.5 pl-5 pr-3 font-mono text-xs tabular-nums text-[var(--al-muted)] align-top">
                            #{dep.seq}
                          </td>
                          <td className="py-3.5 px-3 align-top max-w-md">
                            <div className="font-medium text-[var(--al-ink)] leading-snug">
                              {dep.summary}
                            </div>
                            <div className="mt-1 flex items-center flex-wrap gap-x-2 text-xs text-[var(--al-muted)]">
                              <span>{dep.agentLabel}</span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono tabular-nums">
                                {dep.artifacts.length} file{dep.artifacts.length === 1 ? '' : 's'}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span>{formatRelativeTime(dep.timestamp)}</span>
                            </div>
                          </td>
                          <td className="py-3.5 px-3 text-xs text-[var(--al-muted)] whitespace-nowrap align-top">
                            <button
                              type="button"
                              onClick={() => onInspectInGraph(dep.projectId)}
                              className="hover:text-[var(--al-ember-text)] transition-colors"
                            >
                              {proj?.name ?? dep.projectId}
                            </button>
                          </td>
                          <td className="py-3.5 px-3 align-top">
                            <StatusIndicator status={dep.effectiveStatus} compact />
                          </td>
                          <td className="py-3.5 px-3 font-mono text-xs tabular-nums text-right text-[var(--al-ink-body)] whitespace-nowrap align-top">
                            {formatRam(dep.ramMb)}
                          </td>
                          <td className="py-3.5 pl-3 pr-5 font-mono text-xs tabular-nums text-right text-[var(--al-ink-body)] whitespace-nowrap align-top">
                            {dep.latencyMs}ms
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>

        {/* Right 4 cols */}
        <div className="xl:col-span-4 space-y-6">
          <section aria-label="Director review queue preview">
            <div className="flex items-center justify-between mb-3 px-1">
              <h2 className="al-meta-label">Waiting on me</h2>
              <span className="font-mono text-xs tabular-nums text-[var(--al-ember-text)]">
                {waitingDeposits.length} pending
              </span>
            </div>

            <div className="al-card divide-y divide-[var(--al-rule-soft)] overflow-hidden">
              {waitingDeposits.length === 0 ? (
                <div className="p-5 text-sm text-[var(--al-muted)]">
                  Review queue is clear. No agent runs are blocked on your sign-off.
                </div>
              ) : (
                waitingDeposits.slice(0, 4).map((dep) => {
                  const proj = projectMap.get(dep.projectId);
                  return (
                    <button
                      key={dep.id}
                      type="button"
                      onClick={() => onSelectReviewDeposit(dep.id)}
                      className="w-full text-left p-4 hover:bg-[var(--al-paper-soft)] transition-colors"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs text-[var(--al-muted)]">
                        <span>
                          {proj?.name ?? dep.projectId} · {dep.agentLabel}
                        </span>
                        <span className="font-mono tabular-nums">#{dep.seq}</span>
                      </div>
                      <p className="mt-1 text-sm font-medium text-[var(--al-ink)] leading-snug">
                        {dep.summary}
                      </p>
                      <div className="mt-2 flex items-center justify-between text-xs font-mono tabular-nums text-[var(--al-muted)]">
                        <span>{dep.artifacts.length} artifacts</span>
                        <span className="text-[var(--al-ember-text)] font-sans font-medium">
                          Inspect →
                        </span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </section>

          <section aria-label="Multi-agent file overlap alerts">
            <div className="flex items-center justify-between mb-3 px-1">
              <h2 className="al-meta-label">File overlap watch</h2>
              <span className="font-mono text-xs tabular-nums text-[var(--al-muted)]">
                {collisions.length} detected
              </span>
            </div>

            <div className="al-card divide-y divide-[var(--al-rule-soft)] overflow-hidden">
              {collisions.length === 0 ? (
                <div className="p-5 text-sm text-[var(--al-muted)]">
                  No overlapping file edits across parallel agents.
                </div>
              ) : (
                collisions.slice(0, 5).map((col) => (
                  <button
                    key={col.id}
                    type="button"
                    onClick={() => onInspectInGraph(col.projectId)}
                    className="w-full text-left p-4 hover:bg-[var(--al-paper-soft)] transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-medium text-[var(--al-ink)]">
                        {col.projectName}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 font-medium ${
                          col.severity === 'active'
                            ? 'text-[var(--al-rose-text)]'
                            : 'text-[var(--al-muted)]'
                        }`}
                      >
                        <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                        <span>{col.severity === 'active' ? 'Active overlap' : 'Historical'}</span>
                      </span>
                    </div>
                    <div className="mt-1.5 flex items-center gap-1.5 font-mono text-xs text-[var(--al-ink-body)] truncate">
                      <FileCode2 className="w-3.5 h-3.5 text-[var(--al-muted)] shrink-0" aria-hidden="true" />
                      <span className="truncate">{col.artifactPath}</span>
                    </div>
                    <div className="mt-1 text-xs text-[var(--al-muted)]">
                      Touched by {col.agents.join(', ')}
                    </div>
                  </button>
                ))
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
