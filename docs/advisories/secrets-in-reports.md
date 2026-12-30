# Secrets stayed readable in reports (fixed in 0.1.4)

| | |
| --- | --- |
| Affected | Pipeline Failure Agent for VS Code and the command line, 0.1.0 to 0.1.2 |
| Fixed in | 0.1.4 |
| Severity | Moderate (our own assessment) |
| Weakness | CWE-532, sensitive information in a log file |
| Misuse | None known. The tool sends nothing anywhere, so only reports that people shared matter |

## What happened

The tool reads the log of a failed run and masks passwords, tokens and keys before it writes a report.
Up to version 0.1.2 it recognised only a few simple forms, such as `password=...`. A password in JSON, in a
variable like `SNOWFLAKE_PASSWORD`, in a header or on the next line stayed readable, and the comparison with
a good run was not masked at all. The page of the extension said that secrets are masked, so people could
rely on it.

## Do you have to do something?

- **You kept your reports to yourself:** no. The log they were made from contains the same text.
- **You shared a report,** in a ticket, a chat or a repository: open it and look for passwords, tokens, keys
  and addresses with a password. Replace every secret you find, and delete the report where you can. A secret
  that other people could read should be replaced even when it was deleted quickly.

## What 0.1.4 does differently

- It knows what secrets are called and reads the value that belongs to the name, in the forms that logs of data
  pipelines have, also over several lines.
- The good run, parameters, settings and paths are masked as well.
- 150 made-up shapes go through every kind of report in the tests.

It is still a safety net and not a guarantee: [what it cannot recognise](../privacy.md#what-is-masked-and-what-cannot-be).
