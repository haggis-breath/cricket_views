import type { DatedFile } from './liveData'
import {
  type ParsedMatchRow,
  isByeMatch,
  isSameTeam,
  parseCsvRows,
  parseMatchResults,
} from './matchResults'
import type { SeasonConfig } from './SeasonDashboard'
import {
  getPlayerKey,
  parseSeasonStats,
  totalManualTallies,
} from './seasonStats'

const INNINGS_COLUMNS = ['1st', '2nd', '3rd', '4th'].flatMap((ordinal) =>
  [
    'Team',
    'Team Score',
    'Closure Type',
    'Batting Performance',
    'Bowling Performance',
  ].map((column) => `${ordinal} Innings ${column}`),
)

const MATCH_RESULTS_COLUMNS = [
  'Match date',
  'Round name',
  'Home team',
  'Home Team Score',
  'Away team',
  'Away Team Score',
  'Grade name',
  'Status',
  'Format',
  'Result',
  'Venue',
  ...INNINGS_COLUMNS,
]

// The parser reads by position because PlayHQ repeats some of these names.
const COMBINED_STATS_COLUMNS = [
  'Player name',
  'Club Name',
  'Matches played',
  'Innings',
  'Average',
  'Batting Aggregate',
  'Balls Faced',
  'Not outs',
  '50s scored',
  '100s scored',
  'Ducks',
  'High Score',
  'High Score Dismissal Status',
  'Strike Rate',
  '4s scored',
  '6s scored',
  'Wickets',
  'Maidens',
  'Runs scored',
  'Balls Bowled',
  '5 Wickets',
  'Bowling Best Innings',
  'Average',
  'Strike Rate',
  'Economy Rate',
  'Wides',
  'No balls',
  'Catches Non Wicket Keeper',
  'Catches Wicket Keeper',
  'Total Catches',
  'Run Outs Unassisted',
  'Run Outs Assisted',
  'Stumpings',
]

function checkCsv(
  label: string,
  contents: string,
  expectedColumns: string[],
): string[] {
  const [header = [], ...rows] = parseCsvRows(contents)
  const wrongIndex = expectedColumns.findIndex(
    (column, index) => header[index]?.toLowerCase() !== column.toLowerCase(),
  )
  if (wrongIndex !== -1) {
    return [
      `${label} CSV: column ${wrongIndex + 1} should be "${expectedColumns[wrongIndex]}" but is "${header[wrongIndex] ?? ''}". Is it the right PlayHQ export?`,
    ]
  }
  if (rows.length === 0) return [`${label} CSV: has no rows.`]
  return rows.flatMap((row, index) =>
    row.length === header.length
      ? []
      : [
          `${label} CSV: row ${index + 2} has ${row.length} columns, not ${header.length}.`,
        ],
  )
}

/** Our record in ladder rounds; finals and byes are left out. */
function countOurResults(matches: ParsedMatchRow[], teamName: string) {
  const record = { won: 0, lost: 0, drawnOrNoResult: 0 }
  for (const match of matches) {
    if (['UPCOMING', 'IN PROGRESS', 'LIVE'].includes(match.status)) continue
    if (!/^round \d+$/i.test(match.roundName) || isByeMatch(match)) continue
    const winner = /^(.*) won\b/i.exec(match.result)?.[1]
    if (winner === undefined) record.drawnOrNoResult++
    else if (isSameTeam(winner, teamName)) record.won++
    else record.lost++
  }
  return record
}

function checkLadder(
  { ladder = [], team }: SeasonConfig,
  matches: ParsedMatchRow[],
): string[] {
  const problems: string[] = []

  for (const row of ladder) {
    const { won, lost, drawnOrNoResult, pointsAdjustment = 0 } = row
    const played = won + lost + drawnOrNoResult
    if (row.played !== played) {
      problems.push(
        `Ladder: ${row.team} has played ${row.played}, but its results add up to ${played}.`,
      )
    }
    const points = 3 * won + lost + 2 * drawnOrNoResult + pointsAdjustment
    if (row.points !== points) {
      problems.push(
        `Ladder: ${row.team} has ${row.points} points, but its results add up to ${points}. If PlayHQ really shows ${row.points}, set "pointsAdjustment" to ${row.points - points + pointsAdjustment} on that row.`,
      )
    }
  }

  const ours = ladder.find((row) => isSameTeam(row.team, team.name))
  if (!ours) {
    problems.push(`Ladder: "${team.name}" is missing.`)
    return problems
  }
  const results = countOurResults(matches, team.name)
  if (
    ours.won !== results.won ||
    ours.lost !== results.lost ||
    ours.drawnOrNoResult !== results.drawnOrNoResult
  ) {
    problems.push(
      `Ladder: ${team.name} is ${ours.won} won, ${ours.lost} lost, ${ours.drawnOrNoResult} drawn or no result, but the match results CSV gives ${results.won}, ${results.lost}, ${results.drawnOrNoResult}. Are both from the same round?`,
    )
  }
  return problems
}

function checkTallyNames(
  { manualTallies, nicknames }: SeasonConfig,
  combinedStatsCsv: string,
): string[] {
  const playHqKeys = new Set(
    parseSeasonStats(combinedStatsCsv).map((player) => player.playerKey),
  )
  return Object.entries(totalManualTallies(manualTallies, nicknames)).flatMap(
    ([category, counts = {}]) =>
      Object.keys(counts)
        .filter((name) => !playHqKeys.has(getPlayerKey(name)))
        .map(
          (name) =>
            `${category}: "${name}" is not in the PlayHQ stats. Fix the spelling or add it to "nicknames".`,
        ),
  )
}

/** Lists everything wrong with a round's data; empty means safe to publish. */
export function checkSeasonData(
  season: SeasonConfig,
  matchResults: DatedFile,
  combinedStats: DatedFile,
): string[] {
  const matchCsvProblems = checkCsv(
    'Match results',
    matchResults.contents,
    MATCH_RESULTS_COLUMNS,
  )
  const statsCsvProblems = checkCsv(
    'Combined stats',
    combinedStats.contents,
    COMBINED_STATS_COLUMNS,
  )
  const problems = [...matchCsvProblems, ...statsCsvProblems]

  if (matchResults.date !== combinedStats.date) {
    problems.push(
      `The newest match results CSV is dated ${matchResults.date} but the newest combined stats CSV is dated ${combinedStats.date}. Export both each round.`,
    )
  }
  // An unreadable CSV would make every check against it fail as well.
  if (matchCsvProblems.length === 0) {
    problems.push(
      ...checkLadder(season, parseMatchResults(matchResults.contents)),
    )
  }
  if (statsCsvProblems.length === 0) {
    problems.push(...checkTallyNames(season, combinedStats.contents))
  }
  return problems
}
