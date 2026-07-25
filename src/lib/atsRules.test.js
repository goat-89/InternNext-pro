import {
  describe,
  expect,
  it,
} from 'vitest'

import {
  ATS_STAGE_KEYS,
  buildComparisonRows,
  canBulkMoveTo,
  clampRating,
  countByStage,
  getStageLabel,
  groupByStage,
  isPipelineStage,
  normalizeTags,
  skillMatchSummary,
} from './atsRules'

describe('stage helpers', () => {
  it('exposes ordered stage keys and labels', () => {
    expect(ATS_STAGE_KEYS[0]).toBe('applied')
    expect(getStageLabel('selected')).toBe(
      'Selected'
    )
    expect(getStageLabel('nope')).toBe('Unknown')
  })

  it('recognizes pipeline stages and blocks withdrawn bulk moves', () => {
    expect(isPipelineStage('shortlisted')).toBe(
      true
    )
    expect(isPipelineStage('withdrawn')).toBe(false)
    expect(canBulkMoveTo('withdrawn')).toBe(false)
    expect(canBulkMoveTo('rejected')).toBe(true)
  })
})

describe('clampRating', () => {
  it('clamps to an integer between 0 and 5', () => {
    expect(clampRating(3.4)).toBe(3)
    expect(clampRating(9)).toBe(5)
    expect(clampRating(-2)).toBe(0)
    expect(clampRating('4')).toBe(4)
    expect(clampRating('x')).toBe(0)
  })
})

describe('normalizeTags', () => {
  it('trims, dedupes case-insensitively, and caps', () => {
    expect(
      normalizeTags([
        ' React ',
        'react',
        'Node',
        '',
        'Node',
      ])
    ).toEqual(['React', 'Node'])
  })

  it('accepts comma strings and enforces limits', () => {
    const many = Array.from(
      { length: 20 },
      (_, i) => `tag${i}`
    )
    expect(normalizeTags(many)).toHaveLength(8)

    expect(
      normalizeTags('a, b, c')
    ).toEqual(['a', 'b', 'c'])

    expect(
      normalizeTags(['x'.repeat(50)])[0]
    ).toHaveLength(24)
  })
})

describe('groupByStage / countByStage', () => {
  const apps = [
    { id: '1', status: 'applied' },
    { id: '2', status: 'applied' },
    { id: '3', status: 'selected' },
    { id: '4', status: 'withdrawn' },
  ]

  it('groups only known pipeline stages', () => {
    const grouped = groupByStage(apps)
    expect(grouped.applied).toHaveLength(2)
    expect(grouped.selected).toHaveLength(1)
    expect(grouped.withdrawn).toBeUndefined()
  })

  it('counts per stage', () => {
    const counts = countByStage(apps)
    expect(counts.applied).toBe(2)
    expect(counts.rejected).toBe(0)
  })
})

describe('skillMatchSummary', () => {
  it('computes matched skills against required skills', () => {
    expect(
      skillMatchSummary(
        ['React', 'CSS'],
        ['react', 'JavaScript']
      )
    ).toEqual({
      matched: 1,
      total: 2,
      percent: 50,
    })
  })

  it('handles internships with no required skills', () => {
    expect(
      skillMatchSummary(['React'], [])
    ).toEqual({ matched: 0, total: 0, percent: 0 })
  })
})

describe('buildComparisonRows', () => {
  it('normalizes candidates with their reviews', () => {
    const rows = buildComparisonRows(
      [
        {
          id: 'app-1',
          status: 'shortlisted',
          student: {
            full_name: 'Asha',
            college: 'IIT',
            skills: ['React', 'CSS'],
            resume_path: 'r.pdf',
          },
          internship: {
            skills_required: ['React'],
          },
        },
      ],
      {
        'app-1': {
          rating: 7,
          tags: ['Strong', 'strong'],
        },
      }
    )

    expect(rows[0]).toMatchObject({
      applicationId: 'app-1',
      name: 'Asha',
      stageLabel: 'Shortlisted',
      rating: 5,
      tags: ['Strong'],
      hasResume: true,
    })
    expect(rows[0].skillMatch.percent).toBe(100)
  })
})
