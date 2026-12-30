/**
 * A small stand-in for the `vscode` module, so that the commands can run without
 * an editor. It shows what the extension asks the editor to do; how a real editor
 * answers has to be checked in one.
 */
export interface FakeUri {
  scheme: string;
  fsPath: string;
  path: string;
}

export const host = {
  commands: new Map<string, (...args: unknown[]) => Promise<void>>(),
  settings: new Map<string, unknown>(),
  files: new Map<string, string>(),
  shown: { info: [] as string[], warning: [] as string[], error: [] as string[] },
  panels: [] as Array<{ webview: { html: string } }>,
  dialogs: [] as Array<Record<string, unknown>>,
  pick: undefined as string | undefined,
  opened: undefined as FakeUri[] | undefined,
};

export function resetHost(): void {
  host.commands.clear();
  host.settings.clear();
  host.files.clear();
  host.shown = { info: [], warning: [], error: [] };
  host.panels = [];
  host.dialogs = [];
  host.pick = undefined;
  host.opened = undefined;
  window.activeTextEditor = undefined;
}

export const Uri = {
  file: (path: string): FakeUri => ({ scheme: 'file', fsPath: path, path }),
};

const show = (kind: 'info' | 'warning' | 'error') => (text: string) => {
  host.shown[kind].push(text);
  return Promise.resolve(undefined);
};

export const window = {
  activeTextEditor: undefined as { document: unknown } | undefined,
  registerTreeDataProvider: () => ({ dispose: () => undefined }),
  createOutputChannel: () => ({ appendLine: () => undefined, dispose: () => undefined }),
  showInformationMessage: show('info'),
  showWarningMessage: show('warning'),
  showErrorMessage: show('error'),
  showQuickPick: () => Promise.resolve(host.pick),
  showInputBox: () => Promise.resolve(undefined),
  showOpenDialog: (options: Record<string, unknown>) => {
    host.dialogs.push(options);
    return Promise.resolve(host.opened);
  },
  showSaveDialog: () => Promise.resolve(undefined),
  withProgress: (_options: unknown, task: () => Promise<unknown>) => task(),
  createWebviewPanel: () => {
    let closed: () => void = () => undefined;
    const panel = {
      webview: { html: '' },
      reveal: () => undefined,
      onDidDispose: (listener: () => void) => void (closed = listener),
      close: () => closed(),
    };
    host.panels.push(panel);
    return panel;
  },
};

export const workspace = {
  getConfiguration: () => ({
    get: (key: string, fallback: unknown) => host.settings.get(key) ?? fallback,
  }),
  fs: {
    readFile: (uri: FakeUri) => {
      const text = host.files.get(uri.path);
      return text === undefined
        ? Promise.reject(new Error(`no such file: ${uri.path}`))
        : Promise.resolve(new TextEncoder().encode(text));
    },
    writeFile: () => Promise.resolve(),
  },
};

export const commands = {
  registerCommand: (id: string, handler: (...args: unknown[]) => Promise<void>) => {
    host.commands.set(id, handler);
    return { dispose: () => undefined };
  },
};

export class EventEmitter<T> {
  event = (_listener: (value: T) => void) => ({ dispose: () => undefined });
  fire(_value: T): void {}
}
export class TreeItem {
  constructor(
    public label: string,
    public collapsibleState?: number,
  ) {}
}
export class ThemeIcon {
  constructor(public id: string) {}
}
export const TreeItemCollapsibleState = { None: 0 } as const;
export const ProgressLocation = { Notification: 15 } as const;
export const ViewColumn = { Beside: -2 } as const;
