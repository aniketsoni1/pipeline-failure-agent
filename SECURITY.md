# Security Policy

## Reporting a vulnerability

Please do **not** open a public issue for security problems. Use the
[private report](https://github.com/aniketsoni1/pipeline-failure-agent/security/advisories/new)
of this repository. You get an answer within a few days.

## Advisories

| Fixed in | What | Do you have to act? |
| --- | --- | --- |
| 0.1.4 | [Secrets stayed readable in reports](docs/advisories/secrets-in-reports.md) | If you shared a report: check it, and replace what it contains |

## Scope highlights

- Secrets are masked before analysis, reporting, storage, or AI. This is a safety
  net and not a guarantee; [docs/privacy.md](docs/privacy.md) says what it cannot
  recognise.
- Write operations require explicit approval; the default context denies them.
- Untrusted content (logs, Jira/PR text, DB metadata) is treated as a
  prompt-injection vector and wrapped/flagged before any AI use.
- No telemetry; local-only analysis by default.

See [`docs/threat-model.md`](docs/threat-model.md) for the full model.

## Supported versions

The latest minor release receives security fixes during the research-preview
period.
