import type { CodeRef, FailureCategory, LogEvent, Platform } from '@pfa/core';
import { platformsInLog } from './platforms.js';
import { SIGNATURES, type Signature } from './signatures.js';

export interface SignatureMatch {
  signature: Signature;
  event: LogEvent;
  token?: string;
  codeRef?: CodeRef;
  title: string;
}

function renderTitle(title: string, m: RegExpMatchArray): string {
  return title.replace(/\$(\d)/g, (_s, d) => m[Number(d)] ?? '').trim();
}

/** Where a set of events comes from: one platform, or several for a log file. */
export type LogOrigin = Platform | ReadonlySet<Platform>;

/**
 * Which platform-specific signatures apply. A run from a connector belongs to its
 * platform. A log file says "local", which is a place and not a platform, so its
 * text decides. Pass the whole log and not only its errors: the lines that show
 * the platform are usually harmless ones.
 */
export function originOf(events: readonly LogEvent[], platform?: Platform): LogOrigin | undefined {
  return platform === 'local' ? platformsInLog(events) : platform;
}

function applies(signature: Signature, origin: LogOrigin | undefined): boolean {
  if (!signature.platform || !origin) return true;
  return typeof origin === 'string' ? signature.platform === origin : origin.has(signature.platform);
}

/** Run every signature over every event. Order preserved by event.seq. */
export function runSignatures(events: LogEvent[], platform?: LogOrigin): SignatureMatch[] {
  const origin = typeof platform === 'string' ? originOf(events, platform) : platform;
  const matches: SignatureMatch[] = [];
  for (const ev of events) {
    for (const sig of SIGNATURES) {
      if (!applies(sig, origin)) continue;
      const m = ev.message.match(sig.re);
      if (!m) continue;
      const extra = sig.extract?.(m) ?? {};
      matches.push({
        signature: sig,
        event: ev,
        token: extra.token,
        codeRef: extra.codeRef ?? ev.code,
        title: renderTitle(sig.title, m),
      });
    }
  }
  return matches;
}

export interface Classification {
  primary: FailureCategory;
  confidenceScore: number;
  matches: SignatureMatch[];
  byCategory: { category: FailureCategory; weight: number; count: number }[];
}

/**
 * Aggregate signature matches into a ranked category list. The winning category
 * is the highest summed weight; the score is normalized and transparent.
 */
export function classify(events: LogEvent[], platform?: LogOrigin): Classification {
  const matches = runSignatures(events, platform);
  const tally = new Map<FailureCategory, { weight: number; count: number }>();
  for (const match of matches) {
    const cat = match.signature.category;
    const cur = tally.get(cat) ?? { weight: 0, count: 0 };
    cur.weight += match.signature.weight;
    cur.count += 1;
    tally.set(cat, cur);
  }
  const byCategory = [...tally.entries()]
    .map(([category, v]) => ({ category, ...v }))
    .sort((a, b) => b.weight - a.weight);

  const top = byCategory[0];
  const primary: FailureCategory = top ? top.category : 'unknown';
  // Normalize: saturate around a couple of strong signals.
  const confidenceScore = top ? Math.min(1, top.weight / 1.6) : 0;
  return { primary, confidenceScore, matches, byCategory };
}
