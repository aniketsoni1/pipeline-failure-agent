# Pipeline Failure Agent

[![VS Marketplace](https://img.shields.io/visual-studio-marketplace/v/AniketSoni.pipeline-failure-agent-vscode?label=Marketplace&color=2563EB)](https://marketplace.visualstudio.com/items?itemName=AniketSoni.pipeline-failure-agent-vscode)
[![Installs](https://img.shields.io/visual-studio-marketplace/i/AniketSoni.pipeline-failure-agent-vscode?color=06B6D4)](https://marketplace.visualstudio.com/items?itemName=AniketSoni.pipeline-failure-agent-vscode)
[![Build](https://img.shields.io/github/actions/workflow/status/aniketsoni1/pipeline-failure-agent/ci.yml?branch=main&label=build)](https://github.com/aniketsoni1/pipeline-failure-agent/actions/workflows/ci.yml)
[![License](https://img.shields.io/badge/license-Apache--2.0-blue)](https://github.com/aniketsoni1/pipeline-failure-agent/blob/main/LICENSE)

Open a failed run's log file, or a dbt project's run artifacts, and the extension looks for the **first meaningful error** instead of the hundred errors that follow it. It classifies the error and writes a ranked report in which every finding says **how well it is supported**.

> **Did you share a report from version 0.1.2 or older?** It can contain passwords or tokens from your log. [Read what to do](https://github.com/aniketsoni1/pipeline-failure-agent/blob/main/docs/advisories/secrets-in-reports.md).

> **Rules first, and private.** The analysis runs on your computer. Secrets and mail addresses are masked before anything is inspected. There is **no telemetry**, and version 0.1 makes **no network requests**.

The extension and the `pipeline-agent` command-line tool use the same core, so both give the same answer.

## What works today

| Source | Status in version 0.1 |
| --- | --- |
| Local log files (Python, SQL, dbt) | Works with your own files |
| dbt artifacts (`run_results.json`, `manifest.json`) | Works with your own files |
| GitHub Actions, Databricks, Snowflake, MongoDB, Jira | **Sample data only.** These connectors run on recorded examples and show how findings from several systems fit together. They do not connect to a real account yet |
| AI explanations | Prepared in the settings, but no provider is included yet |

## Features

- **First real error** - separates the first meaningful error from the errors it causes later.
- **Root-cause report** - ranked explanations with a visible score from 0 to 1.
- **Labeled evidence** - each finding is marked `confirmed`, `strong_correlation`, `inference`, `assumption` or `missing_information`.
- **Comparison with a good run** - shown in the recorded examples. For your own `run.log`, put a `run.meta.json` with `{ "baseline": "good.log" }` next to it.
- **Works on a log file** - run it on the open `.log` file, or right-click a `.log` file in the Explorer.
- **Markdown report** - save the full report as a `.md` file.
- **Masked secrets** - passwords, tokens, keys and e-mail addresses are masked before the analysis starts, also in JSON, in commands and over several lines. It is a safety net: a secret that has no name and no known form cannot be recognised, so look at a report before you share it.
- **Sample failures** - the side panel contains four recorded failures, so you can try the report without a real incident.

## Getting started

### 1. Install

Search **"Pipeline Failure Agent"** in the VS Code Extensions panel, or run `code --install-extension AniketSoni.pipeline-failure-agent-vscode`.

### 2. Open the panel

Click the **Pipeline Failure Agent** icon in the Activity Bar. **Connections** lists the sources from the table above. **Recorded Examples** contains four recorded examples in this version.

### 3. Investigate a failure

| You have… | Do this |
| --- | --- |
| A local log file | Open the `.log` file and run **Pipeline Agent: Investigate Active Log File** - or right-click the file in the Explorer. |
| A dbt project | Run **Pipeline Agent: Investigate Run…**, choose `dbt`, then the `target` folder. |
| No incident at hand | Click one of the recorded examples in **Recorded Examples**. |

All actions are also in the Command Palette (`Cmd`/`Ctrl`+`Shift`+`P` → type "Pipeline Agent").

### 4. Read the report

The report panel opens with the ranked root-cause hypotheses, each with its confidence score and labeled evidence. Where a baseline is available, the failed-vs-healthy diff is shown inline.

### 5. Export it

**Pipeline Agent: Export Incident Report** writes the full report to a Markdown file. **Pipeline Agent: Create Jira Issue from Report** shows how the approval step works. It runs on sample data and does not create a real issue yet.

## Commands

| Command | Description |
| --- | --- |
| `Pipeline Agent: Investigate Active Log File` | Analyze the log in the active editor |
| `Pipeline Agent: Investigate Run…` | Choose a log file or a dbt `target` folder, or open a recorded platform example by id |
| `Pipeline Agent: Export Incident Report` | Save the last report as Markdown |
| `Pipeline Agent: Create Jira Issue from Report` | Show the approval step (sample data, no real issue) |
| `Pipeline Agent: Refresh` | Reload the side panel |

## Settings

| Setting | Default | Description |
| --- | --- | --- |
| `pfa.redaction` | `strict` | What is masked: `strict`, `standard` (mail addresses stay) or `none`. User settings only |
| `pfa.correlate` | `true` | Look for related changes and earlier incidents (sample data for the platforms) |
| `pfa.ai.enabled` | `false` | Reserved for an optional explanation step. No provider is included yet |
| `pfa.ai.provider` | `""` | Reserved for the provider name |

## Privacy

The analysis runs in your VS Code environment. Secrets and mail addresses are masked before any content is inspected. Version 0.1 makes no network requests and sends **no telemetry**. A later version that connects to a platform will ask you first.

See the full [privacy policy](https://aniketsoni.com/extensions/privacy/) for details.

## Requirements

- VS Code **1.85** or later.
- A log file of a failed run, or dbt run artifacts.

## Links

- [Source, docs and issues on GitHub](https://github.com/aniketsoni1/pipeline-failure-agent)
- [Changelog](https://github.com/aniketsoni1/pipeline-failure-agent/blob/main/CHANGELOG.md)
- [Report an issue](https://github.com/aniketsoni1/pipeline-failure-agent/issues)
- License: [Apache-2.0](https://github.com/aniketsoni1/pipeline-failure-agent/blob/main/LICENSE)
