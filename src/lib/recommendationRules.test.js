import {
  describe,
  expect,
  it,
} from 'vitest'

import {
  hasPreferenceSignals,
  isRecommendableInternship,
  normalizeStudentProfile,
  rankRecommendations,
  scoreInternship,
} from './recommendationRules'

const NOW = new Date('2026-07-23T00:00:00.000Z')

function makeInternship(overrides = {}) {
  return {
    id: 'internship-1',
    status: 'approved',
    category: 'Engineering',
    location: 'Bangalore, India',
    work_mode: 'remote',
    skills_required: ['React', 'JavaScript'],
    preferred_skills: ['TypeScript'],
    start_date: '2026-08-01',
    deadline: '2026-12-01',
    published_at: '2026-07-01',
    featured: false,
    ...overrides,
  }
}

describe('recommendation profile normalization', () => {
  it('accepts camelCase and snake_case shapes', () => {
    expect(
      normalizeStudentProfile({
        skills: ['React', ' react ', 'Node'],
        preferred_categories: ['Engineering'],
        preferredWorkModes: ['Remote'],
      })
    ).toEqual({
      skills: ['react', 'node'],
      preferredCategories: ['engineering'],
      preferredLocations: [],
      preferredWorkModes: ['remote'],
      availableImmediately: false,
    })
  })

  it('detects whether any preference signal exists', () => {
    expect(hasPreferenceSignals(null)).toBe(false)
    expect(
      hasPreferenceSignals({ skills: ['React'] })
    ).toBe(true)
  })
})

describe('scoreInternship', () => {
  it('returns a full match when every signal aligns', () => {
    const result = scoreInternship(
      makeInternship(),
      {
        skills: ['React', 'JavaScript', 'TypeScript'],
        preferredCategories: ['Engineering'],
        preferredWorkModes: ['remote'],
        preferredLocations: ['Bangalore'],
        availableImmediately: true,
      },
      { now: NOW }
    )

    expect(result.score).toBe(100)
    expect(result.matchLevel).toBe('strong')
    expect(result.missingSkills).toEqual([])
    expect(result.matchedSkills).toEqual(
      expect.arrayContaining([
        'react',
        'javascript',
        'typescript',
      ])
    )
  })

  it('reports missing required skills', () => {
    const result = scoreInternship(
      makeInternship(),
      {
        skills: ['React'],
        preferredCategories: ['Engineering'],
      },
      { now: NOW }
    )

    expect(result.missingSkills).toEqual([
      'javascript',
    ])
    expect(result.matchedSkills).toEqual(['react'])
    expect(result.score).toBeGreaterThan(0)
    expect(result.score).toBeLessThan(100)
  })

  it('normalizes to a percentage over applicable signals only', () => {
    // Internship exposes skills, category, work mode, location.
    // Student matches work mode only -> 15 / (45+20+15+12) = 16%.
    const result = scoreInternship(
      makeInternship({
        start_date: null,
      }),
      {
        preferredWorkModes: ['remote'],
      },
      { now: NOW }
    )

    expect(result.score).toBe(16)
    expect(result.reasons).toContain(
      'Preferred work mode'
    )
  })

  it('returns zero when nothing can be matched', () => {
    const result = scoreInternship(
      {
        id: 'x',
        category: '',
        location: '',
        work_mode: '',
        skills_required: [],
        preferred_skills: [],
      },
      { skills: ['React'] },
      { now: NOW }
    )

    expect(result.score).toBe(0)
    expect(result.matchLevel).toBe('low')
  })

  it('only credits availability for immediately-available students', () => {
    const soon = makeInternship({
      category: '',
      location: '',
      work_mode: '',
      skills_required: [],
      preferred_skills: [],
      start_date: '2026-08-01',
    })

    const available = scoreInternship(
      soon,
      { availableImmediately: true },
      { now: NOW }
    )

    const notAvailable = scoreInternship(
      soon,
      { availableImmediately: false },
      { now: NOW }
    )

    expect(available.score).toBe(100)
    // Availability signal is not applicable, so no signals apply.
    expect(notAvailable.score).toBe(0)
  })
})

describe('isRecommendableInternship', () => {
  it('rejects expired, unapproved, or invalid internships', () => {
    expect(
      isRecommendableInternship(null, { now: NOW })
    ).toBe(false)

    expect(
      isRecommendableInternship(
        makeInternship({ status: 'pending' }),
        { now: NOW }
      )
    ).toBe(false)

    expect(
      isRecommendableInternship(
        makeInternship({ deadline: '2026-01-01' }),
        { now: NOW }
      )
    ).toBe(false)
  })

  it('accepts approved, non-expired internships', () => {
    expect(
      isRecommendableInternship(makeInternship(), {
        now: NOW,
      })
    ).toBe(true)
  })
})

describe('rankRecommendations', () => {
  const profile = {
    skills: ['React', 'JavaScript'],
    preferredCategories: ['Engineering'],
    preferredWorkModes: ['remote'],
  }

  it('sorts by score and drops excluded, hidden, and weak matches', () => {
    const internships = [
      makeInternship({
        id: 'strong',
      }),
      makeInternship({
        id: 'applied',
      }),
      makeInternship({
        id: 'hidden',
      }),
      makeInternship({
        id: 'weak',
        category: '',
        location: '',
        work_mode: 'onsite',
        skills_required: ['Rust'],
        preferred_skills: [],
        start_date: null,
      }),
      makeInternship({
        id: 'expired',
        deadline: '2020-01-01',
      }),
    ]

    const ranked = rankRecommendations(
      internships,
      profile,
      {
        excludeIds: ['applied'],
        hiddenIds: ['hidden'],
        now: NOW,
      }
    )

    const ids = ranked.map((item) => item.id)

    expect(ids).toContain('strong')
    expect(ids).not.toContain('applied')
    expect(ids).not.toContain('hidden')
    expect(ids).not.toContain('expired')
    // weak match against 'Rust' only -> 0 score, dropped by minScore.
    expect(ids).not.toContain('weak')
  })

  it('attaches explanation fields and respects limit', () => {
    const ranked = rankRecommendations(
      [
        makeInternship({ id: 'a' }),
        makeInternship({ id: 'b' }),
        makeInternship({ id: 'c' }),
      ],
      profile,
      { limit: 2, now: NOW }
    )

    expect(ranked).toHaveLength(2)
    expect(ranked[0]).toHaveProperty(
      'recommendationScore'
    )
    expect(ranked[0]).toHaveProperty(
      'recommendationReasons'
    )
    expect(ranked[0]).toHaveProperty(
      'recommendationMissingSkills'
    )
  })

  it('breaks score ties with featured then recency', () => {
    const ranked = rankRecommendations(
      [
        makeInternship({
          id: 'older',
          published_at: '2026-06-01',
        }),
        makeInternship({
          id: 'featured',
          featured: true,
          published_at: '2026-05-01',
        }),
        makeInternship({
          id: 'newer',
          published_at: '2026-07-10',
        }),
      ],
      profile,
      { now: NOW }
    )

    expect(ranked[0].id).toBe('featured')
    expect(ranked[1].id).toBe('newer')
    expect(ranked[2].id).toBe('older')
  })
})
