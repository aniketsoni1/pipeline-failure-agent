import {
  shortId,
  type ChangeEvent,
  type ExternalIssue,
  type FieldDiff,
  type Incident,
  type Investigation,
  type RunDetail,
  type RunDiff,
  type SourceRef,
} from '@pfa/core';
import {
  classify,
  dedupErrors,
  diffRuns,
  earliestMeaningfulFailure,
  originOf,
} from '@pfa/rule-engine';
import { maskFields, isSecretName, redactLogEvents, redactText, type RedactionLevel } from '@pfa/security';
import { buildHypotheses } from './hypotheses.js';

export interface InvestigationInput {
  /** The failed run, already normalized by a connector. */
  run: RunDetail;
  /** A previous successful run for comparison, if available. */
  baseline?: RunDetail;
  /** Change events (commits, PRs, schema changes) from connected systems. */
  changes?: ChangeEvent[];
  /** Related historical issues (e.g. from Jira). */
  relatedIssues?: ExternalIssue[];
  redaction?: RedactionLevel;
}

/**
 * The investigation workflow. A pure function over the normalized model, so the
 * CLI, the VS Code extension and the tests all run *exactly* this pipeline.
 *
 * Steps (mirrors the documented 19-step workflow):
 *   collect → redact → segment → dedup cascades → earliest failure → locate →
 *   classify → compare runs → correlate changes → search incidents →
 *   rank hypotheses (transparent confidence) → recommend → report.
 */
export function runInvestigation(input: InvestigationInput): Investigation {
  const notes: string[] = [];
  const redaction = input.redaction ?? 'strict';

  // 3. Redact secrets/PII at the boundary.
  const { events: redacted, hitCount } = redactLogEvents(input.run.logs, redaction);
  // These names can come from a file next to the log, and they are in the title.
  const pipeline = redactText(input.run.pipeline, redaction).text;
  const stage = input.run.failedStage && redactText(input.run.failedStage, redaction).text;
  if (hitCount > 0) notes.push(`Redacted ${hitCount} sensitive value(s) before analysis.`);

  // 4–5. Segment + collapse duplicates/cascades.
  const { events: meaningful, removedDuplicates, removedCascades } = dedupErrors(redacted);
  if (removedDuplicates + removedCascades > 0) {
    notes.push(
      `Collapsed ${removedDuplicates} duplicate and ${removedCascades} cascading error line(s).`,
    );
  }

  // 6–7. Earliest meaningful failure + locate.
  const origin = originOf(redacted, input.run.platform);
  const earliest = earliestMeaningfulFailure(meaningful, origin);

  // 8. Classify.
  const classification = classify(meaningful, origin);

  // 10. Compare against baseline.
  let diff: RunDiff | undefined;
  if (input.baseline) {
    // The comparison ends up in the report as well, so its texts are masked. The
    // values are compared first: that a password changed is worth knowing.
    diff = maskDiff(
      diffRuns(
        { ...input.run, logs: redacted },
        { ...input.baseline, logs: redactLogEvents(input.baseline.logs, redaction).events },
      ),
      redaction,
    );
  } else {
    notes.push('No baseline run provided; add one with --baseline for stronger correlation.');
  }

  // 11–15. Correlate + rank hypotheses.
  const changes = input.changes ?? [];
  const relatedIssues = input.relatedIssues ?? [];
  // Without a single error line there is nothing to explain. A guess about a run
  // that may well have succeeded is worse than saying so.
  const hypotheses =
    meaningful.length > 0
      ? buildHypotheses({ classification, earliest, diff, changes, relatedIssues })
      : [];

  const top = hypotheses[0];
  const target: SourceRef = input.run.sourceRef;

  const incident: Incident = {
    id: shortId('inc' + input.run.id),
    title: `${pipeline}: ${top?.title ?? 'No failure found'}`,
    primaryPlatform: input.run.platform,
    pipeline,
    failedStage: stage ?? earliest?.event.source,
    category: top?.category ?? 'unknown',
    confidence: top?.confidence ?? 'low',
    summary: buildSummary(pipeline, top?.title, earliest?.event.message),
    createdAt: new Date().toISOString(),
    hypotheses,
    relatedIssues,
  };

  return {
    id: shortId('investigation' + input.run.id + Date.now()),
    createdAt: new Date().toISOString(),
    target,
    status: hypotheses.length > 0 && meaningful.length > 0 ? 'completed' : 'insufficient_evidence',
    incident,
    meaningfulErrors: meaningful,
    diff,
    changes,
    notes,
  };
}

/** Mask the values of a comparison; the names of what changed stay readable. */
function maskDiff(diff: RunDiff, level: RedactionLevel): RunDiff {
  if (level === 'none') return diff;
  const mask = (rows: FieldDiff[]): FieldDiff[] =>
    rows.map((row) => {
      const secret = isSecretName(row.key) ? ['before', 'after'] : [];
      const values: Record<string, string> = {};
      if (row.before !== undefined) values.before = row.before;
      if (row.after !== undefined) values.after = row.after;
      return { key: row.key, ...maskFields(values, secret, level) };
    });
  return {
    ...diff,
    changedParameters: mask(diff.changedParameters),
    changedConfig: mask(diff.changedConfig),
    changedDependencies: mask(diff.changedDependencies),
    environmentDeltas: mask(diff.environmentDeltas),
  };
}

function buildSummary(pipeline: string, title?: string, firstError?: string): string {
  if (!title) {
    return `No error was found in the log of ${pipeline}. Either the run succeeded, or the failure was reported somewhere else.`;
  }
  const cause = firstError ? ` The earliest meaningful error was: ${firstError}` : '';
  return `${pipeline} failed with probable cause: ${title}.${cause}`;
}
