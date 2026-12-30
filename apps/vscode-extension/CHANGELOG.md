# Change Log

All notable changes to the **Pipeline Failure Agent** extension are documented here.

## [0.1.4]

### Fixed

- **Secrets that stayed readable in reports.** Version 0.1.2 did not mask a password in JSON
  (`"password": "..."`), variables with a prefix (`SNOWFLAKE_PASSWORD=...`), Databricks, GitLab, npm and
  fine-grained GitHub tokens, keys of AI providers, Azure storage keys and links, temporary AWS keys,
  private keys over several lines, and everything in the comparison with a good run. All of these are
  masked now. If you shared a report from an older version, check it for secrets.
- Reports about your own log files no longer mention sample data. Before, a log about a renamed column
  could show the invented incident DATA-184 as a "similar prior incident", and a change event from the
  Snowflake sample. Correlation now runs only for the recorded example runs.
- Line numbers are the ones in the editor. They were one too low, and empty lines were not counted.
- The rules for dbt, Databricks, Snowflake, MongoDB and GitHub Actions were never used for a log file.
  They now apply when the text shows that it comes from that platform.
- A good run is reported as "No failure found". Totals such as `0 failed` or `ERROR=0` were read as errors.
- Right-clicking a `.log` file in the Explorer investigates that file. It used the open editor instead, or
  did nothing when none was open. This also works for files above 50 MB, which the editor does not pass on.
- Text from a log can no longer add HTML to an exported report or close its code block.
- The Jira command says that it is a demonstration. It showed "Created DATA-..." although no issue was created.
- One message instead of two when a file cannot be read.

### Changed

- A log with a `<name>.meta.json` file next to it is compared with the good run named there, like on the
  command line.
- For a dbt project you choose the `target` folder in a dialog instead of typing its path.
- The README, the Marketplace description and the side panel say which sources work with your own files
  (local logs, dbt artifacts) and which run on recorded samples (GitHub Actions, Databricks, Snowflake,
  MongoDB, Jira).
- The settings `pfa.ai.enabled` and `pfa.ai.provider` say that they have no effect yet.
- The package contains the licence texts of the software in it (`ThirdPartyNotices.txt`).

## [0.1.2]

Metadata-only patch release. No functional changes to the investigation engine,
connectors or reporting — the extension code is unchanged from 0.1.1.

- The **Homepage** link in the Marketplace Resources panel now points at
  <https://aniketsoni.com/extensions/pipeline-failure-agent/>, a dedicated
  documentation page for this extension.
- Added a **Q & A** link pointing at <https://aniketsoni.com/extensions/support/>,
  which collects the issue tracker, reporting guidance and the security
  disclosure process in one place.
- Added a **Sponsor** link, for parity with the other extensions published under
  this publisher.

## [0.1.1]

- New Marketplace listing: custom icon, richer overview, feature list, Getting Started guide, and command/settings reference.
- Added `repository`, `homepage`, and `bugs` links so the Marketplace Resources panel is populated.
- No functional changes to the extension itself.

## [0.1.0]

- Initial release.
- Activity Bar panel with **Connections** and **Recent Failures** tree views.
- Investigate the active `.log` file, or a platform run by id.
- Ranked root-cause hypotheses with transparent confidence and labeled evidence, rendered in a webview.
- Export a Markdown incident report.
- Approval-gated Jira issue creation.
- Secret/PII redaction before any analysis; optional AI off by default.
- Shares the same core engine as the `pipeline-agent` CLI.
