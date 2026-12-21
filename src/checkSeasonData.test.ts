import { describe, expect, test } from 'vitest'
import { checkSeasonData } from './checkSeasonData'
import { liveCombinedStats, liveMatchResults, liveSeason } from './liveData'
import matchResultsCsv from '../2026-10-23-match-results.csv?raw'
import combinedStatsCsv from '../2026-10-23-combined-batting-bowling-fielding.csv?raw'
import type { SeasonConfig } from './SeasonDashboard'

// Fails, and so blocks the deploy, when this round's data has a mistake.
test('the data about to be published has no problems', () => {
  expect(
    checkSeasonData(liveSeason, liveMatchResults, liveCombinedStats),
  ).toEqual([])
})

describe('checkSeasonData', () => {
  const ourRow = {
    position: 1,
    team: 'Tech College (Beresfield Memorial)',
    played: 2,
    won: 1,
    lost: 1,
    drawnOrNoResult: 0,
    points: 4,
    nrr: -0.754,
  }
  const opponentRows = [
    'Kotara',
    'MDCC Lions Senior Men Div 7',
    'Adamstown Cricket Club (Scorpions)',
  ].map((team, index) => ({
    position: index + 2,
    team,
    played: 0,
    won: 0,
    lost: 0,
    drawnOrNoResult: 0,
    points: 0,
    nrr: 0,
  }))
  const season: SeasonConfig = {
    team: liveSeason.team,
    season: { title: '2026/27 Summer' },
    ladder: [ourRow, ...opponentRows],
    manualTallies: {
      droppedCatches: { 'Round 1': { 'Ty Cameron': 1 }, 'Round 2': {} },
    },
    nicknames: { 'Ty Cameron': 'Tyran Cameron' },
  }
  const results = { date: '2026-10-23', contents: matchResultsCsv }
  const stats = { date: '2026-10-23', contents: combinedStatsCsv }

  test('accepts a correct round', () => {
    expect(checkSeasonData(season, results, stats)).toEqual([])
  })

  test('reports a CSV that is not the expected export', () => {
    expect(checkSeasonData(season, results, { ...stats, contents: 'oops' }))
      .toEqual([expect.stringContaining('column 1 should be "Player name"')])
    expect(checkSeasonData(season, { ...results, contents: '' }, stats))
      .toEqual([expect.stringContaining('column 1 should be "Match date"')])
  })

  test('reports a missing column and a short row', () => {
    const withoutClub = combinedStatsCsv
      .replace('Club Name,', '')
      .replaceAll('Beresfield Memorial Cricket Club,', '')
    expect(checkSeasonData(season, results, { ...stats, contents: withoutClub }))
      .toEqual([expect.stringContaining('column 2 should be "Club Name"')])

    const shortRow = combinedStatsCsv.replace(
      'Beresfield Memorial Cricket Club,',
      '',
    )
    expect(checkSeasonData(season, results, { ...stats, contents: shortRow }))
      .toEqual([expect.stringContaining('row 2 has 34 columns, not 35')])
  })

  test('reports exports from different dates', () => {
    expect(checkSeasonData(season, { ...results, date: '2026-10-30' }, stats))
      .toEqual([expect.stringContaining('Export both each round')])
  })

  test('reports a tally name that is not in PlayHQ', () => {
    expect(checkSeasonData({ ...season, nicknames: {} }, results, stats))
      .toEqual([expect.stringContaining('"Ty Cameron" is not in the PlayHQ stats')])
  })

  test('reports ladder rows that do not add up, allowing for adjustments', () => {
    const check = (row: Partial<typeof ourRow> & { pointsAdjustment?: number }) =>
      checkSeasonData(
        { ...season, ladder: [{ ...ourRow, ...row }, ...opponentRows] },
        results,
        stats,
      )
    expect(check({ played: 3 })).toEqual([
      expect.stringContaining('has played 3, but its results add up to 2'),
    ])
    expect(check({ points: 2 })).toEqual([
      expect.stringContaining('set "pointsAdjustment" to -2'),
    ])
    expect(check({ points: 2, pointsAdjustment: -2 })).toEqual([])
  })

  test('reports a ladder that disagrees with our results', () => {
    expect(
      checkSeasonData(
        {
          ...season,
          ladder: [{ ...ourRow, won: 2, lost: 0, points: 6 }, ...opponentRows],
        },
        results,
        stats,
      ),
    ).toEqual([expect.stringContaining('the match results CSV gives 1, 1, 0')])
    expect(checkSeasonData({ ...season, ladder: opponentRows.map((row) => ({ ...row, position: row.position - 1 })) }, results, stats))
      .toEqual([expect.stringContaining('is missing')])
  })

  test('reports missing teams, wrong positions and wrong order', () => {
    const check = (ladder: SeasonConfig['ladder']) =>
      checkSeasonData({ ...season, ladder }, results, stats)
    const [second, third, fourth] = opponentRows
    expect(check([ourRow, second, third])).toEqual([
      expect.stringContaining('(Scorpions) should be listed once'),
    ])
    expect(check([ourRow, second, third, { ...fourth, position: 3 }])).toEqual([
      expect.stringContaining('positions should run from 1 to 4'),
    ])
    expect(
      check([{ ...ourRow, position: 2 }, { ...second, position: 1 }, third, fourth]),
    ).toEqual([expect.stringContaining('is listed below them')])
  })

  test('reports a played round with no dropped catches entry', () => {
    const check = (droppedCatches: Record<string, Record<string, number>>) =>
      checkSeasonData(
        { ...season, manualTallies: { droppedCatches } },
        results,
        stats,
      )
    expect(check({ 'Round 1': {} })).toEqual([
      expect.stringContaining('Round 2 has no entry'),
    ])
    expect(check({ 'Rounds 1-2': {} })).toEqual([])
  })

  test('counts abandoned matches as no result and ignores finals', () => {
    const [header, round1, round2] = matchResultsCsv.split(/\r?\n/)
    const washout = round2
      .replace('COMPLETED', 'ABANDONED')
      .replace('MDCC Lions Senior Men Div 7 won by 4 wickets', 'Match drawn')
    const final = round1.replace('Round 1', 'Semi Final')
    const { droppedCatches } = season.manualTallies!
    expect(
      checkSeasonData(
        {
          ...season,
          ladder: [
            { ...ourRow, lost: 0, drawnOrNoResult: 1, points: 5 },
            opponentRows[0],
            opponentRows[1],
          ],
          manualTallies: { droppedCatches: { ...droppedCatches, 'Semi Final': {} } },
        },
        { ...results, contents: [header, round1, washout, final].join('\n') },
        stats,
      ),
    ).toEqual([])
  })
})
