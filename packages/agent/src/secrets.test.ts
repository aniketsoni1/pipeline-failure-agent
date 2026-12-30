import { describe, expect, it } from 'vitest';
import { runFromLogText } from '@pfa/connector-local';
import { toHtml, toJson, toMarkdown, toSarif, toYaml } from '@pfa/reporting';
import { createContext } from '@pfa/connectors';
import { CANARY, MULTI_LINE, SINGLE_LINE } from '../../security/src/log-shapes.js';
import { investigateRun } from './index.js';

/**
 * From the log to every kind of report. The tests of the redaction look at single
 * lines; this one makes sure that no way leads around it.
 */
const reports = { json: toJson, markdown: toMarkdown, html: toHtml, sarif: toSarif, yaml: toYaml };

async function everyReport(log: string, meta: Parameters<typeof runFromLogText>[1] = {}, good?: string): Promise<string> {
  const run = runFromLogText(log, meta);
  const baseline = good === undefined ? undefined : { ...runFromLogText(good, {}), status: 'success' as const };
  const result = await investigateRun(createContext(), run, { ...(baseline ? { baseline } : {}) });
  return Object.values(reports)
    .map((make) => make(result))
    .join('\n');
}

describe('no report contains a secret of the log', () => {
  it.each([...SINGLE_LINE, ...MULTI_LINE].map((each) => [each.name, each.log] as const))('%s', async (_name, log) => {
    // As the error itself, and as a line around it.
    expect(await everyReport(`ERROR load failed: ${log}`)).not.toContain(CANARY);
    expect(await everyReport(`INFO start\n${log}\nValueError: bad row\nexit code 1`)).not.toContain(CANARY);
  });

  it('nor one of the file next to it or of the good run', async () => {
    const text = await everyReport(
      `ValueError: bad row`,
      {
        pipeline: 'orders password=CANARY1',
        failedStage: 'load token=CANARY22',
        parameters: { db_password: 'CANARY3', url: 'postgres://etl:CANARY4@db1/app' },
        environment: { AZURE_STORAGE_KEY: 'CANARY5', DB_PASS: 'CANARY6' },
      },
      'INFO password=CANARY7',
    );
    expect(text).not.toContain(CANARY);
    expect(text).toContain('orders');
  });

  it('nor one in the path of a stack frame', async () => {
    const text = await everyReport(
      ['Traceback (most recent call last):', '  File "https://etl:CANARY8@files.internal/job.py", line 3, in load', 'ValueError: bad row'].join('\n'),
    );
    expect(text).not.toContain(CANARY);
    expect(text).toContain('files.internal/job.py');
  });
});
