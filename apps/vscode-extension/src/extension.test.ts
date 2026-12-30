import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { host, resetHost, Uri, window as editorWindow } from '../test/vscode';
import { activate } from './extension.js';

/** The commands of the extension, on real files, with a stand-in for the editor. */
let folder = '';
const file = (name: string, text: string) => {
  const path = join(folder, name);
  writeFileSync(path, text);
  return Uri.file(path);
};
const run = (command: string, ...args: unknown[]) => host.commands.get(command)!(...args);
// The extension keeps one panel and reuses it, so look at the only one there is.
let panel: { webview: { html: string } } | undefined;
const report = () => (panel ??= host.panels[0])!.webview.html;

beforeAll(() => {
  folder = mkdtempSync(join(tmpdir(), 'pfa-'));
});
beforeEach(() => {
  resetHost();
  activate({
    subscriptions: [],
    secrets: { get: () => Promise.resolve(undefined) },
  } as never);
});

const editorWith = (text: string, uri = Uri.file(join(folder, 'open.log')), isDirty = true) => ({
  document: { getText: () => text, fileName: uri.fsPath, uri, isDirty },
});

describe('Investigate Active Log File', () => {
  it('reads the file that was clicked in the Explorer, not the open editor', async () => {
    editorWindow.activeTextEditor = editorWith("KeyError: 'from_the_editor'");
    await run('pfa.investigateActiveFile', file('clicked.log', "KeyError: 'from_the_explorer'"));
    expect(report()).toContain('from_the_explorer');
    expect(report()).not.toContain('from_the_editor');
  });

  it('works from the Explorer when no editor is open', async () => {
    await run('pfa.investigateActiveFile', file('alone.log', "KeyError: 'region_code'"));
    expect(report()).toContain('region_code');
    expect(host.shown.warning).toEqual([]);
  });

  it('uses the text on the screen when the editor has changes', async () => {
    editorWindow.activeTextEditor = editorWith("KeyError: 'not_saved_yet'");
    await run('pfa.investigateActiveFile');
    expect(report()).toContain('not_saved_yet');
  });

  it('compares with the good run that the metadata file names, like the command line', async () => {
    const sample = resolve(
      fileURLToPath(new URL('.', import.meta.url)),
      '../../../samples/python-column-rename/logs/run.log',
    );
    await run('pfa.investigateActiveFile', Uri.file(sample));
    expect(report()).toContain('Customer Revenue Pipeline');
    expect(report()).not.toContain('No successful baseline run was supplied');
  });

  it('reads a file from a remote folder', async () => {
    host.files.set('/logs/remote.log', "KeyError: 'remote_column'");
    await run('pfa.investigateActiveFile', {
      scheme: 'vscode-vfs',
      path: '/logs/remote.log',
      fsPath: '/logs/remote.log',
    });
    expect(report()).toContain('remote_column');
  });

  it('says plainly when the log has no error', async () => {
    await run('pfa.investigateActiveFile', file('good.log', 'INFO 12 passed, 0 failed'));
    expect(report()).toContain('No failure found');
    expect(report()).not.toContain('Root-cause hypotheses');
  });

  it('shows one message, and does not throw, when the file is gone', async () => {
    await run('pfa.investigateActiveFile', Uri.file(join(folder, 'missing.log')));
    expect(host.shown.error).toHaveLength(1);
  });

  it('explains what to do when nothing is open', async () => {
    await run('pfa.investigateActiveFile');
    expect(host.shown.warning.join(' ')).toContain('right-click a .log file');
  });
});

describe('Investigate Run', () => {
  it('lets the user choose the dbt target folder', async () => {
    host.pick = 'dbt';
    host.opened = [
      Uri.file(
        resolve(fileURLToPath(new URL('.', import.meta.url)), '../../../samples/dbt-type-mismatch/target'),
      ),
    ];
    await run('pfa.investigateRun');
    expect(host.dialogs[0]).toMatchObject({ canSelectFolders: true, canSelectFiles: false });
    expect(report()).toContain('schema.type_mismatch');
  });
});
