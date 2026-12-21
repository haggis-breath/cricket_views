import seasonJson from '../data/season.json'
import type { SeasonConfig } from './SeasonDashboard'

export interface DatedFile {
  /** `YYYY-MM-DD` from the filename. */
  date: string
  contents: string
}

/**
 * Returns the newest date-stamped file (`YYYY-MM-DD-*.csv`).
 * ISO dates sort lexicographically, so the last filename is the latest export.
 */
export function pickLatestDatedFile(files: Record<string, string>): DatedFile {
  const path = Object.keys(files).sort().at(-1)
  if (!path) return { date: '', contents: '' }
  return {
    date: /\d{4}-\d{2}-\d{2}/.exec(path)?.[0] ?? '',
    contents: files[path],
  }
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
