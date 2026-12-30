import * as vscode from 'vscode';
import type { Investigation, RunDetail } from '@pfa/core';
import { investigateRun, investigatePlatformRun } from '@pfa/agent';
import { ingestLogFile, runFromLogText } from '@pfa/connector-local';
import { listPlatforms, JiraConnector } from '@pfa/connectors';
import { toMarkdown } from '@pfa/reporting';
import type { RedactionLevel } from '@pfa/security';
import { ConnectionsProvider, FailuresProvider, type FailureRef } from './tree.js';
import { ReportPanel } from './webview.js';
import { createVsCodeContext } from './context.js';

let lastInvestigation: Investigation | undefined;

function options(): { redaction: RedactionLevel; correlate: boolean } {
  const cfg = vscode.workspace.getConfiguration('pfa');
  return {
    redaction: cfg.get<RedactionLevel>('redaction', 'strict'),
    correlate: cfg.get<boolean>('correlate', true),
  };
}

export function activate(ext: vscode.ExtensionContext): void {
  const connections = new ConnectionsProvider();
  const failures = new FailuresProvider();
  ext.subscriptions.push(
    vscode.window.registerTreeDataProvider('pfaConnections', connections),
    vscode.window.registerTreeDataProvider('pfaFailures', failures),
  );

  const ctx = createVsCodeContext(ext);

  ext.subscriptions.push(
    vscode.commands.registerCommand('pfa.refresh', () => {
      connections.refresh();
      failures.refresh();
    }),

    // The Explorer passes the file that was clicked. Without it, the command is
    // about the open editor.
    vscode.commands.registerCommand('pfa.investigateActiveFile', async (clicked?: vscode.Uri) => {
      const editor = vscode.window.activeTextEditor;
      if (!clicked && !editor) {
        vscode.window.showWarningMessage(
          'Open a log file, or right-click a .log file in the Explorer. Files above 50 MB work only from the Explorer.',
        );
        return;
      }
      await withProgress('Investigating log…', async () => {
        const { run, baseline } = clicked
          ? await readLog(clicked)
          : await readEditor(editor!.document);
        lastInvestigation = await investigateRun(ctx, run, { ...options(), baseline });
        ReportPanel.show(lastInvestigation);
      });
    }),

    vscode.commands.registerCommand('pfa.investigateRun', async (ref?: FailureRef) => {
      let platform = ref?.platform;
      let runId = ref?.runId;
      if (!platform) {
        platform = await vscode.window.showQuickPick(listPlatforms(), { placeHolder: 'Platform' });
        if (!platform) return;
      }
      if (!runId) {
        runId = await askForRun(platform);
        if (!runId) return;
      }
      await withProgress(`Investigating ${platform} ${runId}…`, async () => {
        lastInvestigation = await investigatePlatformRun(ctx, platform!, runId!, {
          ...options(),
          baselineId: ref?.baselineId,
        });
        ReportPanel.show(lastInvestigation);
      });
    }),

    vscode.commands.registerCommand('pfa.exportReport', async () => {
      if (!lastInvestigation) {
        vscode.window.showWarningMessage('Run an investigation first.');
        return;
      }
      const uri = await vscode.window.showSaveDialog({
        filters: { Markdown: ['md'] },
        saveLabel: 'Export incident report',
      });
      if (!uri) return;
      await vscode.workspace.fs.writeFile(uri, Buffer.from(toMarkdown(lastInvestigation), 'utf8'));
      vscode.window.showInformationMessage(`Report written to ${uri.fsPath}`);
    }),

    vscode.commands.registerCommand('pfa.createJiraIssue', async () => {
      if (!lastInvestigation) {
        vscode.window.showWarningMessage('Run an investigation first.');
        return;
      }
      const body = toMarkdown(lastInvestigation);
      const res = await new JiraConnector().createFromReport(ctx, lastInvestigation.incident.title, body);
      if (res.ok) vscode.window.showInformationMessage('Demonstration only: the approval step works, but this version creates no real Jira issue.');
      else vscode.window.showWarningMessage(res.error.message);
    }),
  );
}

export function deactivate(): void {
  /* nothing to clean up */
}

interface LogInput {
  run: RunDetail;
  /** A good run to compare with, when a `<name>.meta.json` names one. */
  baseline?: RunDetail;
}

/** Read a file from the Explorer. On disk this is what the command line does. */
async function readLog(uri: vscode.Uri): Promise<LogInput> {
  if (uri.scheme === 'file') return ingestLogFile(uri.fsPath);
  // Remote and virtual folders have no path that Node could open.
  const bytes = await vscode.workspace.fs.readFile(uri);
  return { run: runFromLogText(new TextDecoder().decode(bytes), {}, uri.path) };
}

/** The open editor, with the text as it is on the screen when it has changes. */
async function readEditor(document: vscode.TextDocument): Promise<LogInput> {
  if (!document.isDirty && document.uri.scheme === 'file') return readLog(document.uri);
  return { run: runFromLogText(document.getText(), {}, document.fileName) };
}

/** A log and a dbt project are files, so let the user pick them instead of typing a path. */
async function askForRun(platform: string): Promise<string | undefined> {
  if (platform === 'local' || platform === 'dbt') {
    const folder = platform === 'dbt';
    const picked = await vscode.window.showOpenDialog({
      canSelectFiles: !folder,
      canSelectFolders: folder,
      canSelectMany: false,
      openLabel: 'Investigate',
      title: folder ? 'Choose the target folder of the dbt project' : 'Choose a log file',
    });
    return picked?.[0]?.fsPath;
  }
  return vscode.window.showInputBox({ prompt: `Run/query/operation id for ${platform}` });
}

function withProgress(title: string, task: () => Promise<void>): Thenable<void> {
  return vscode.window.withProgress(
    { location: vscode.ProgressLocation.Notification, title },
    async () => {
      try {
        await task();
      } catch (e) {
        // Shown once, here. Throwing it on would add a second message that only
        // says that the command failed.
        vscode.window.showErrorMessage(`Pipeline Agent: ${(e as Error).message}`);
      }
    },
  );
}
