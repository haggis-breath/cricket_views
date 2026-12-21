import seasonJson from '../data/season.json'
import type { SeasonConfig } from './SeasonDashboard'

export interface DatedFile {
  /** `YYYY-MM-DD` from the filename. */
  date: string
  contents: string
}

/**
 * Returns the newest date-stamped file (`YYYY-MM-DD-*.csv`), ignoring undated
 * ones. ISO dates sort lexicographically, so the last is the latest export.
 */
export function pickLatestDatedFile(files: Record<string, string>): DatedFile {
  const latest = Object.entries(files)
    .map(([path, contents]) => ({
      date: /(\d{4}-\d{2}-\d{2})-[^/]*$/.exec(path)?.[1] ?? '',
      contents,
    }))
    .filter((file) => file.date !== '')
    .sort((a, b) => a.date.localeCompare(b.date))
    .at(-1)
  return latest ?? { date: '', contents: '' }
}

export const liveSeason: SeasonConfig = seasonJson

// Weekly PlayHQ exports dropped into the repo root are picked up automatically.
export const liveMatchResults = pickLatestDatedFile(
  import.meta.glob<string>('../*-match-results.csv', {
    query: '?raw',
    import: 'default',
    eager: true,
  }),
)

export const liveCombinedStats = pickLatestDatedFile(
  import.meta.glob<string>('../*-combined-batting-bowling-fielding.csv', {
    query: '?raw',
    import: 'default',
    eager: true,
  }),
)
