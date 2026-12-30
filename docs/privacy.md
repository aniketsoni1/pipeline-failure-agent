# Privacy

## Principles

- **Local-only by default.** All analysis is deterministic and runs on your
  machine / runner. No data leaves the process unless you explicitly enable AI.
- **No telemetry.** The tool collects and transmits no usage analytics. The config
  schema pins `security.telemetry = false`.
- **Masking before anything else.** Secrets and mail addresses are masked as soon as a
  log is read - before analysis, storage, reporting, or AI.

## What is processed

| Data | Where it goes | Notes |
| --- | --- | --- |
| Log content | In-memory, redacted | Read completely, never written to disk by the tool. |
| Query text / DB metadata | In-memory, redacted | No raw business rows; MongoDB values excluded by default. |
| Credentials | Provider only | Never written to config, reports, logs, or history. |
| Reports you export | Where you save them | You control the destination. |
| AI context | Nowhere in this version | No provider is included. |

## What is masked, and what cannot be

Masked are values that have a name (`password`, `DB_PASSWORD`, `client_secret`, `accessToken`,
`api key`, ...) in `name=value`, JSON, YAML, Python, XML, SQL, flags, headers and addresses, also when
the value is on the next line; private keys; and tokens with a known form, such as those of AWS, Azure,
Google, GitHub, GitLab, Slack, Databricks, dbt Cloud, npm, Hugging Face, Vault, OpenAI and Anthropic.

A program cannot recognise

- a secret without a name and without a known form, for example a line of `.pgpass` or a cell of a CSV file;
- names in other languages, such as `Kennwort`;
- personal data other than mail addresses: names, account numbers, addresses, dates of birth;
- a password that is an ordinary word in an ordinary sentence.

So look at a report before you share it. `strict` (the default) also masks mail addresses, `standard`
leaves them, `none` masks nothing.

## Retention & deletion

- Nothing about a run is kept. Reports exist only where you write them.
- `~/.pfa/` (override with `PFA_HOME`) holds the configuration of the command-line
  tool and nothing else. Delete that directory to remove all local state.
- `security.maxLogChars` and `security.retentionDays` are reserved names in the
  configuration. They have no effect in this version.

## AI controls

This version contains no AI provider, so nothing can be sent. The interface for a
later one already has these rules: enable/disable per provider and model; require approval before requests; cap
token usage; mask named fields; exclude file globs; or disable remote AI entirely.
With AI disabled (the default) the product is fully functional.
