import { describe, expect, it } from 'vitest';
import { createContext } from '@pfa/connectors';
import { runFromLogText } from '@pfa/connector-local';
import { render } from '@pfa/reporting';
import { investigateRun } from './index.js';

/**
 * Reports about a user's own log file, from the text to the finished report.
 * Each case is a mistake that version 0.1.2 makes.
 */
const investigate = (log: string) =>
  investigateRun(createContext(), runFromLogText(log, {}, 'mine.log'));

describe('line numbers', () => {
  it('counts empty lines, so that the number is the one in the editor', async () => {
    const inv = await investigate(
      ['INFO start', '', '', 'Traceback (most recent call last):', '', "KeyError: 'region'"].join('\n'),
    );
    expect(render(inv, 'markdown')).toContain("(line 6): KeyError: 'region'");
    expect(render(inv, 'markdown')).toContain("[line 6] KeyError: 'region'");
    expect(inv.incident.hypotheses[0]?.evidence[0]?.logLine).toBe(6);
  });
});

describe('platform rules for a log file', () => {
  it.each([
    ['dbt', 'Running with dbt=1.8.2\nFailure in test not_null_orders_id (models/schema.yml)\nERROR not_null_orders_id failed', 'data.null_violation'],
    ['Databricks', 'com.databricks.sql: ERROR User does not have permission SELECT on table main.sales.orders', 'governance.permission'],
    ['GitHub Actions', '##[group]Run load\n##[error]Input required and not supplied: WAREHOUSE_TOKEN', 'auth.secret_missing_or_expired'],
    ['MongoDB', 'pymongo.errors.DuplicateKeyError: E11000 duplicate key error collection: shop.orders', 'data.duplicate_records'],
  ])('uses the rules for %s when the text shows where it comes from', async (_name, log, category) => {
    expect((await investigate(log)).incident.category).toBe(category);
  });

  it('does not use them when nothing points to the platform', async () => {
    // "duplicate" alone is a dbt test only in a dbt log.
    const inv = await investigate('ERROR could not remove duplicate folder');
    expect(inv.incident.category).toBe('unknown');
  });
});

describe('logs of good runs', () => {
  it.each([
    ['test totals', 'INFO 12 passed, 0 failed\nINFO done'],
    ['dbt totals', '06:00:00  Done. PASS=12 WARN=0 ERROR=0 SKIP=0 TOTAL=12'],
    ['counters', 'INFO loaded=100 rejected=0 failed=0 errors=0\nINFO no errors found'],
    ['a named level', '2026-01-01 00:00:00 INFO retry policy: on failed attempts wait 5 s'],
  ])('finds no failure in %s', async (_name, log) => {
    const inv = await investigate(log);
    expect(inv.meaningfulErrors).toEqual([]);
    expect(inv.status).toBe('insufficient_evidence');
    expect(inv.incident.title).toBe('Local pipeline: No failure found');
    expect(inv.incident.summary).toContain('No error was found');
  });

  it('still sees a real failure next to a zero', async () => {
    const inv = await investigate('INFO 0 failed so far\nERROR 3 tests failed');
    expect(inv.meaningfulErrors).toHaveLength(1);
  });

  it('writes no finding into SARIF when there is none', async () => {
    const sarif = JSON.parse(render(await investigate('INFO done'), 'sarif')) as {
      runs: Array<{ results: unknown[]; tool: { driver: { informationUri: string } } }>;
    };
    expect(sarif.runs[0]?.results).toEqual([]);
    expect(sarif.runs[0]?.tool.driver.informationUri).toContain('aniketsoni1');
  });
});

describe('text from a log stays text', () => {
  it('cannot add a script to the HTML report', async () => {
    const inv = await investigate("KeyError: '</title><script>alert(1)</script>'");
    const html = render(inv, 'html');
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;');
  });

  it('cannot end the code block of the Markdown report', async () => {
    const inv = await investigate('ERROR ``` load failed\n# not a heading of the report');
    const markdown = render(inv, 'markdown');
    expect(markdown).toContain('````text\n[line 1] ERROR ``` load failed\n````');
  });
});

describe('comparison with a good run', () => {
  it('masks secrets in the errors, the parameters and the environment', async () => {
    const run = runFromLogText('ERROR login failed password=Tr0ub4dor3', {
      parameters: { run_date: '2026-01-02', api_token: 'abc123def456' },
      environment: { DB_PASSWORD: 'Tr0ub4dor3', TZ: 'UTC' },
    });
    const baseline = runFromLogText('INFO done', {
      parameters: { run_date: '2026-01-01', api_token: 'old123old456' },
      environment: { DB_PASSWORD: 'other0ne', TZ: 'UTC' },
    });
    const inv = await investigateRun(createContext(), run, { baseline });
    const report = render(inv, 'json') + render(inv, 'markdown');
    for (const secret of ['Tr0ub4dor3', 'other0ne', 'abc123def456', 'old123old456']) {
      expect(report).not.toContain(secret);
    }
    expect(inv.diff?.changedParameters.map((p) => p.key)).toEqual(['api_token', 'run_date']);
    // That a password is a different one is often the cause, so this is shown.
    expect(inv.diff?.environmentDeltas).toEqual([
      { key: 'DB_PASSWORD', before: '«REDACTED»', after: '«REDACTED»' },
    ]);
  });
});
