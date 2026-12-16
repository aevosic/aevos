import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  FileCode2,
  GitBranch,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import {
  formatDuration,
  formatRam,
  formatRelativeTime,
} from '../lib/ledgerEngine';
import type { EffectiveDeposit, FileCollision, Project } from '../lib/types';
import { StatusIndicator } from './StatusIndicator';

interface ReviewQueueViewProps {
  deposits: EffectiveDeposit[];
  projects: Project[];
  collisions: FileCollision[];
  initialSelectedId: string | null;
  onResolveDeposit: (
    depositId: string,
    status: 'done' | 'failed',
    note: string
  ) => Promise<void>;
  onInspectInGraph: (projectId: string) => void;
  onOpenLogDeposit: () => void;
}

export function ReviewQueueView({
  deposits,
  projects,
  collisions,
  initialSelectedId,
  onResolveDeposit,
  onInspectInGraph,
  onOpenLogDeposit,
}: ReviewQueueViewProps) {
  const pending = deposits.filter((d) => d.effectiveStatus === 'waiting_review');
  const recentlyResolved = deposits
    .filter((d) => d.resolutionSeq !== undefined)
    .slice(0, 5);

  const [selectedId, setSelectedId] = useState<string | null>(
    initialSelectedId ?? pending[0]?.id ?? null
  );
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState<'done' | 'failed' | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (initialSelectedId && pending.some((d) => d.id === initialSelectedId)) {
      setSelectedId(initialSelectedId);
    }
  }, [initialSelectedId, pending]);

  useEffect(() => {
    if (pending.length === 0) {
      setSelectedId(null);
    } else if (!selectedId || !pending.some((d) => d.id === selectedId)) {
      setSelectedId(pending[0].id);
    }
  }, [pending, selectedId]);

  const activeDeposit = pending.find((d) => d.id === selectedId) ?? pending[0] ?? null;
  const projectMap = new Map(projects.map((p) => [p.id, p]));
  const activeProject = activeDeposit ? projectMap.get(activeDeposit.projectId) : null;

  const activeCollisions = activeDeposit
    ? collisions.filter(
        (c) =>
          c.projectId === activeDeposit.projectId &&
          activeDeposit.artifacts.includes(c.artifactPath)
      )
    : [];

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.metaKey || e.ctrlKey) {
        return;
      }
      if (pending.length <= 1) return;
      const idx = pending.findIndex((d) => d.id === selectedId);
      if (e.key === 'j') {
        e.preventDefault();
        const next = pending[(idx + 1) % pending.length];
        setSelectedId(next.id);
      } else if (e.key === 'k') {
        e.preventDefault();
        const prev = pending[(idx - 1 + pending.length) % pending.length];
        setSelectedId(prev.id);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [pending, selectedId]);

  const handleAction = async (decision: 'done' | 'failed') => {
    if (!activeDeposit) return;
    setSubmitting(decision);
    setErrorMsg(null);
    try {
      await onResolveDeposit(activeDeposit.id, decision, note);
      setNote('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to record review decision.');
    } finally {
      setSubmitting(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-[28px] font-semibold tracking-tight text-[var(--al-ink)]">
            Review Queue
          </h1>
          <p className="mt-1 text-sm text-[var(--al-muted)]">
            Inspect artifacts, verification runs, and decisions before appending sign-off to the audit ledger.
          </p>
        </div>
        <div className="text-xs font-mono tabular-nums text-[var(--al-muted)]">
          {pending.length} waiting · Press J / K to step
        </div>
      </div>

      {pending.length === 0 ? (
        <div className="al-card p-12 text-center space-y-3">
          <div className="mx-auto w-11 h-11 rounded-full bg-[var(--al-moss-chip)] text-[var(--al-moss-text)] flex items-center justify-center">
            <ShieldCheck className="w-5 h-5" aria-hidden="true" />
          </div>
          <h2 className="font-display text-base font-semibold text-[var(--al-ink)]">
            All agent deposits reviewed
          </h2>
          <p className="text-sm text-[var(--al-muted)] max-w-md mx-auto">
            No pending runs are waiting on director approval. Every prior decision is sealed in the append-only disk ledger.
          </p>
          <div className="pt-2">
            <button
              type="button"
              onClick={onOpenLogDeposit}
              className="px-4 py-2 text-xs font-medium text-white bg-[var(--al-ember)] hover:bg-[var(--al-ember-hover)] rounded-full transition-colors"
            >
              Log a new deposit
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Queue List */}
          <div className="lg:col-span-5 al-card divide-y divide-[var(--al-rule-soft)] overflow-hidden">
            {pending.map((dep) => {
              const proj = projectMap.get(dep.projectId);
              const isSelected = dep.id === activeDeposit?.id;
              const hasOverlap = collisions.some(
                (c) => c.projectId === dep.projectId && dep.artifacts.includes(c.artifactPath)
              );

              return (
                <button
                  key={dep.id}
                  type="button"
                  onClick={() => setSelectedId(dep.id)}
                  aria-pressed={isSelected}
                  className={`w-full text-left p-4 transition-colors ${
                    isSelected
                      ? 'bg-[var(--al-paper-soft)] border-l-2 border-l-[var(--al-ember)]'
                      : 'hover:bg-[var(--al-paper-soft)]/60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs text-[var(--al-muted)]">
                    <span className="truncate">
                      <span className="font-medium text-[var(--al-ink)]">
                        {proj?.name ?? dep.projectId}
                      </span>{' '}
                      · {dep.agentLabel}
                    </span>
                    <span className="font-mono tabular-nums shrink-0">#{dep.seq}</span>
                  </div>
                  <p className="mt-1.5 text-sm font-medium text-[var(--al-ink)] leading-snug">
                    {dep.summary}
                  </p>
                  <div className="mt-2 flex items-center justify-between gap-2 text-xs font-mono tabular-nums text-[var(--al-muted)]">
                    <span>
                      {dep.artifacts.length} file{dep.artifacts.length === 1 ? '' : 's'} ·{' '}
                      {formatRam(dep.ramMb)} · {dep.latencyMs}ms
                    </span>
                    {hasOverlap && (
                      <span className="inline-flex items-center gap-1 text-[var(--al-rose-text)] font-sans font-medium">
                        <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                        <span>Overlap</span>
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Inspection Dossier */}
          {activeDeposit && (
            <div className="lg:col-span-7 al-card p-6 space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--al-rule-soft)] pb-5">
                <div className="space-y-1.5 min-w-0">
                  <div className="flex items-center flex-wrap gap-x-2 gap-y-1 text-xs text-[var(--al-muted)]">
                    <span className="font-medium text-[var(--al-ink)]">
                      {activeProject?.name ?? activeDeposit.projectId}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{activeDeposit.agentLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">Seq #{activeDeposit.seq}</span>
                    <span aria-hidden="true">·</span>
                    <span>{formatRelativeTime(activeDeposit.timestamp)}</span>
                  </div>
                  <h2 className="font-display text-lg font-semibold text-[var(--al-ink)] leading-snug">
                    {activeDeposit.summary}
                  </h2>
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  <StatusIndicator status={activeDeposit.effectiveStatus} />
                  <button
                    type="button"
                    onClick={() => onInspectInGraph(activeDeposit.projectId)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[var(--al-ink)] bg-[var(--al-paper-soft)] border border-[var(--al-rule)] rounded-full hover:border-[var(--al-ember)] transition-colors whitespace-nowrap"
                  >
                    <GitBranch className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Graph</span>
                  </button>
                </div>
              </div>

              {/* Resource Telemetry Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-1">
                <div>
                  <div className="al-meta-label">RAM usage</div>
                  <div className="mt-1 font-mono text-sm font-semibold tabular-nums text-[var(--al-ink)]">
                    {formatRam(activeDeposit.ramMb)}
                  </div>
                </div>
                <div>
                  <div className="al-meta-label">Runtime</div>
                  <div className="mt-1 font-mono text-sm font-semibold tabular-nums text-[var(--al-ink)]">
                    {formatDuration(activeDeposit.runtimeMs)}
                  </div>
                </div>
                <div>
                  <div className="al-meta-label">Latency</div>
                  <div className="mt-1 font-mono text-sm font-semibold tabular-nums text-[var(--al-ink)]">
                    {activeDeposit.latencyMs}ms
                  </div>
                </div>
                <div>
                  <div className="al-meta-label">Verified runs</div>
                  <div className="mt-1 font-mono text-sm font-semibold tabular-nums text-[var(--al-ink)]">
                    {activeDeposit.verificationRuns ?? 1}x
                  </div>
                </div>
              </div>

              {/* Decision & Physical Proof Notes */}
              <div className="space-y-1.5">
                <h3 className="al-meta-label">Decision & proof notes</h3>
                <p className="font-serif text-[16px] leading-relaxed text-[var(--al-ink-body)]">
                  {activeDeposit.decision || 'No additional decision notes attached to this deposit.'}
                </p>
              </div>

              {/* Artifacts Produced */}
              <div className="space-y-2">
                <h3 className="al-meta-label">
                  Exact artifacts ({activeDeposit.artifacts.length})
                </h3>
                {activeDeposit.artifacts.length === 0 ? (
                  <p className="text-xs text-[var(--al-muted)]">No file artifacts declared.</p>
                ) : (
                  <ul className="divide-y divide-[var(--al-rule-soft)] border border-[var(--al-rule-soft)] rounded-2xl overflow-hidden bg-[var(--al-paper-soft)]">
                    {activeDeposit.artifacts.map((art) => {
                      const col = activeCollisions.find((c) => c.artifactPath === art);
                      return (
                        <li
                          key={art}
                          className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs font-mono"
                        >
                          <span className="flex items-center gap-2 min-w-0 text-[var(--al-ink-body)]">
                            <FileCode2
                              className="w-3.5 h-3.5 text-[var(--al-muted)] shrink-0"
                              aria-hidden="true"
                            />
                            <span className="truncate">{art}</span>
                          </span>
                          {col && (
                            <span className="text-[var(--al-rose-text)] font-sans font-medium whitespace-nowrap shrink-0">
                              Also touched by{' '}
                              {col.agents.filter((a) => a !== activeDeposit.agentLabel).join(', ')}
                            </span>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>

              {/* Append-only Resolution Form */}
              <div className="pt-4 border-t border-[var(--al-rule-soft)] space-y-3">
                <label
                  htmlFor="director-review-note"
                  className="block al-meta-label"
                >
                  Director review note (appended immutably to disk ledger)
                </label>
                <textarea
                  id="director-review-note"
                  rows={2}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Optional verification note or revision instruction…"
                  className="w-full px-3.5 py-2.5 text-sm bg-[var(--al-paper-soft)] border border-[var(--al-rule)] rounded-2xl text-[var(--al-ink)] placeholder:text-[var(--al-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--al-ember)]/40 focus:border-[var(--al-ember)]"
                />

                {errorMsg && (
                  <p role="alert" className="text-xs text-[var(--al-rose-text)]">
                    {errorMsg}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <span className="font-mono text-xs text-[var(--al-muted)] min-w-0 break-all">
                    Hash {activeDeposit.hash}
                  </span>
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      disabled={submitting !== null}
                      onClick={() => handleAction('failed')}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-[var(--al-rose-text)] bg-[var(--al-rose-chip)] rounded-full hover:opacity-90 disabled:opacity-50 transition-opacity whitespace-nowrap"
                    >
                      <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{submitting === 'failed' ? 'Recording…' : 'Flag for Revision'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={submitting !== null}
                      onClick={() => handleAction('done')}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[var(--al-ember)] hover:bg-[var(--al-ember-hover)] disabled:opacity-50 rounded-full transition-colors whitespace-nowrap"
                    >
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{submitting === 'done' ? 'Approving…' : 'Record Approval'}</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Recently Resolved Audit Trail */}
      {recentlyResolved.length > 0 && (
        <section aria-label="Recently resolved reviews" className="pt-2">
          <h2 className="al-meta-label mb-3 px-1">Recently signed off</h2>
          <div className="al-card divide-y divide-[var(--al-rule-soft)] overflow-hidden">
            {recentlyResolved.map((dep) => {
              const proj = projectMap.get(dep.projectId);
              return (
                <div
                  key={dep.id}
                  className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm"
                >
                  <div className="min-w-0">
                    <span className="font-medium text-[var(--al-ink)]">{dep.summary}</span>
                    <div className="text-xs text-[var(--al-muted)] mt-0.5">
                      {proj?.name ?? dep.projectId} · {dep.agentLabel} · Resolved via seq #
                      {dep.resolutionSeq} — {dep.resolutionNote}
                    </div>
                  </div>
                  <StatusIndicator status={dep.effectiveStatus} />
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
