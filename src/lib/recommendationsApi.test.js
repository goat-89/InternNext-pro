import {
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest'

const getUser = vi.hoisted(() => vi.fn())
const from = vi.hoisted(() => vi.fn())
const getPublicInternships = vi.hoisted(() =>
  vi.fn()
)
const getStudentProfileSettings = vi.hoisted(() =>
  vi.fn()
)

vi.mock('./supabase', () => ({
  supabase: {
    auth: { getUser },
    from,
  },
}))

vi.mock('./internshipsApi', () => ({
  getPublicInternships,
}))

vi.mock('./studentProfileApi', () => ({
  getStudentProfileSettings,
}))

import {
  clearRecommendationFeedback,
  getHiddenRecommendationIds,
  getStudentRecommendations,
  hideRecommendation,
  submitRecommendationFeedback,
} from './recommendationsApi'

function createQuery(result) {
  const query = {
    select: vi.fn(() => query),
    eq: vi.fn(() => query),
    delete: vi.fn(() => query),
    upsert: vi.fn(() => Promise.resolve(result)),
    then(resolve, reject) {
      return Promise.resolve(result).then(
        resolve,
        reject
      )
    },
  }

  return query
}

function makeInternship(overrides = {}) {
  return {
    id: 'internship-1',
    status: 'approved',
    category: 'Engineering',
    location: 'Bangalore',
    work_mode: 'remote',
    skills_required: ['React'],
    preferred_skills: [],
    deadline: '2999-01-01',
    published_at: '2026-07-01',
    ...overrides,
  }
}

describe('recommendations API', () => {
  beforeEach(() => {
    getUser.mockReset()
    from.mockReset()
    getPublicInternships.mockReset()
    getStudentProfileSettings.mockReset()

    getUser.mockResolvedValue({
      data: { user: { id: 'student-1' } },
      error: null,
    })
  })

  it('builds a feedback map and derives hidden ids', async () => {
    from.mockReturnValue(
      createQuery({
        data: [
          {
            internship_id: 'a',
            feedback: 'hidden',
          },
          {
            internship_id: 'b',
            feedback: 'helpful',
          },
        ],
        error: null,
      })
    )

    await expect(
      getHiddenRecommendationIds()
    ).resolves.toEqual(['a'])
  })

  it('treats a missing feedback table as no feedback', async () => {
    from.mockReturnValue(
      createQuery({
        data: null,
        error: {
          code: '42P01',
          message:
            'relation "recommendation_feedback" does not exist',
        },
      })
    )

    await expect(
      getHiddenRecommendationIds()
    ).resolves.toEqual([])
  })

  it('ranks recommendations and excludes applied + hidden', async () => {
    getStudentProfileSettings.mockResolvedValue({
      id: 'student-1',
      skills: ['React'],
      preferredCategories: ['Engineering'],
      preferredWorkModes: ['remote'],
    })

    getPublicInternships.mockResolvedValue([
      makeInternship({ id: 'match' }),
      makeInternship({ id: 'applied' }),
      makeInternship({ id: 'hidden' }),
    ])

    from.mockImplementation((table) => {
      if (table === 'applications') {
        return createQuery({
          data: [{ internship_id: 'applied' }],
          error: null,
        })
      }

      // recommendation_feedback
      return createQuery({
        data: [
          {
            internship_id: 'hidden',
            feedback: 'hidden',
          },
        ],
        error: null,
      })
    })

    const result =
      await getStudentRecommendations()

    const ids = result.recommendations.map(
      (item) => item.id
    )

    expect(ids).toEqual(['match'])
    expect(result.hasPreferences).toBe(true)
    expect(result.hiddenCount).toBe(1)
    expect(
      result.recommendations[0]
        .recommendationScore
    ).toBeGreaterThan(0)
  })

  it('validates feedback values before writing', async () => {
    await expect(
      submitRecommendationFeedback(
        'internship-1',
        'bogus'
      )
    ).rejects.toThrow(
      'Unsupported feedback type.'
    )

    expect(from).not.toHaveBeenCalled()
  })

  it('requires an internship id', async () => {
    await expect(
      submitRecommendationFeedback('', 'hidden')
    ).rejects.toThrow(
      'Internship ID is required.'
    )
  })

  it('upserts hidden feedback for the current student', async () => {
    const query = createQuery({
      data: null,
      error: null,
    })

    from.mockReturnValue(query)

    await expect(
      hideRecommendation('internship-1')
    ).resolves.toBe(true)

    expect(from).toHaveBeenCalledWith(
      'recommendation_feedback'
    )
    expect(query.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        student_id: 'student-1',
        internship_id: 'internship-1',
        feedback: 'hidden',
      }),
      {
        onConflict:
          'student_id,internship_id',
      }
    )
  })

  it('surfaces a friendly error when the table is missing on write', async () => {
    from.mockReturnValue(
      createQuery({
        data: null,
        error: {
          code: 'PGRST205',
          message:
            'Could not find the table recommendation_feedback in the schema cache',
        },
      })
    )

    await expect(
      hideRecommendation('internship-1')
    ).rejects.toThrow(
      'Recommendation feedback is not available yet'
    )
  })

  it('deletes feedback to un-hide', async () => {
    const query = createQuery({
      data: null,
      error: null,
    })

    from.mockReturnValue(query)

    await expect(
      clearRecommendationFeedback('internship-1')
    ).resolves.toBe(true)

    expect(query.delete).toHaveBeenCalled()
    expect(query.eq).toHaveBeenCalledWith(
      'student_id',
      'student-1'
    )
    expect(query.eq).toHaveBeenCalledWith(
      'internship_id',
      'internship-1'
    )
  })
})
