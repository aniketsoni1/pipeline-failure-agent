import type { LogEvent, Platform } from '@pfa/core';

/**
 * Some signatures are only safe on one platform: "duplicate" is a failed test in
 * a dbt log and nothing special elsewhere. A log file on disk does not say where
 * it comes from, so its text has to.
 *
 * These markers are things only that platform prints. A mention of its name is
 * not enough: plenty of logs say "loading into snowflake".
 */
const MARKERS: ReadonlyArray<{ platform: Platform; re: RegExp }> = [
  { platform: 'dbt', re: /\bRunning with dbt=|\bRegistered adapter:|\bFailure in (?:unit_)?test |\b(?:Compilation|Database|Runtime) Error in (?:model|test|seed|snapshot|source)|\bPASS=\d+ WARN=\d+ ERROR=\d+/ },
  { platform: 'databricks', re: /\bcom\.databricks\.|\bdbfs:\/|\bdatabricks\.sdk\b|\/databricks\/|\bUnity Catalog\b|\bnotebook_path\b/ },
  { platform: 'snowflake', re: /\bsnowflake\.(?:connector|snowpark|sqlalchemy)\b|\bsnowflakecomputing\.com\b|\bnet\.snowflake\./ },
  { platform: 'mongodb', re: /\bpymongo\b|\bMongo(?:Server|Bulk|Write|Network)?(?:Error|Exception)\b|\bE11000\b|\bcom\.mongodb\./ },
  { platform: 'github-actions', re: /##\[(?:error|group|warning)\]|^::(?:error|group|warning)\b|\bGITHUB_(?:TOKEN|ACTIONS|WORKFLOW)\b|\bRun actions\// },
];

/** The platforms whose own output appears in a log. */
export function platformsInLog(events: readonly LogEvent[]): ReadonlySet<Platform> {
  const found = new Set<Platform>();
  for (const event of events) {
    for (const marker of MARKERS) {
      if (!found.has(marker.platform) && marker.re.test(event.message)) found.add(marker.platform);
    }
    if (found.size === MARKERS.length) break;
  }
  return found;
}
