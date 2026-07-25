import {
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest'

const from = vi.hoisted(() => vi.fn())
const rpc = vi.hoisted(() => vi.fn())

vi.mock('./supabase', () => ({
  supabase: { from, rpc },
}))

import {
  bulkUpdateApplicationStatus,
  getApplicantCareerProfile,
  getApplicationReviews,
  setApplicationReview,
} from './employerAtsApi'

function createQuery(result) {
  const query = {
    select: vi.fn(() => query),
    eq: vi.fn(() => query),
    in: vi.fn(() => query),
    order: vi.fn(() => Promise.resolve(result)),
    then(resolve, reject) {
      return Promise.resolve(result).then(
        resolve,
        reject
      )
    },
  }
  return query
}

describe('getApplicationReviews', () => {
  beforeEach(() => {
    from.mockReset()
    rpc.mockReset()
  })

  it('returns an empty map without querying when no ids', async () => {
    await expect(
      getApplicationReviews([])
    ).resolves.toEqual({})
    expect(from).not.toHaveBeenCalled()
  })

  it('keys reviews by application id and clamps rating', async () => {
    const query = createQuery({
      data: [
        {
          application_id: 'app-1',
          rating: 9,
          tags: ['Strong'],
          internal_note: 'Great fit',
        },
      ],
      error: null,
    })
    from.mockReturnValue(query)

    const map = await getApplicationReviews([
      'app-1',
      'app-1',
    ])

    expect(from).toHaveBeenCalledWith(
      'application_reviews'
    )
    expect(query.in).toHaveBeenCalledWith(
      'application_id',
      ['app-1']
    )
    expect(map['app-1']).toEqual({
      rating: 5,
      tags: ['Strong'],
      internalNote: 'Great fit',
      updatedAt: null,
    })
  })
})

describe('setApplicationReview', () => {
  beforeEach(() => {
    from.mockReset()
    rpc.mockReset()
    rpc.mockResolvedValue({
      data: {},
      error: null,
    })
  })

  it('requires an application id', async () => {
    await expect(
      setApplicationReview('')
    ).rejects.toThrow(
      'Application ID is required.'
    )
  })

  it('normalizes rating and tags before the RPC', async () => {
    await setApplicationReview('app-1', {
      rating: 8,
      tags: [' React ', 'react', 'Node'],
      internalNote: 'note',
    })

    expect(rpc).toHaveBeenCalledWith(
      'set_application_review',
      {
        p_application_id: 'app-1',
        p_rating: 5,
        p_tags: ['React', 'Node'],
        p_internal_note: 'note',
      }
    )
  })
})

describe('bulkUpdateApplicationStatus', () => {
  beforeEach(() => {
    rpc.mockReset()
    rpc.mockResolvedValue({ data: 3, error: null })
  })

  it('rejects an empty selection', async () => {
    await expect(
      bulkUpdateApplicationStatus(
        [],
        'shortlisted'
      )
    ).rejects.toThrow(
      'Select at least one candidate.'
    )
  })

  it('rejects moving to withdrawn or unknown stages', async () => {
    await expect(
      bulkUpdateApplicationStatus(
        ['a'],
        'withdrawn'
      )
    ).rejects.toThrow(
      'Invalid application status.'
    )
    expect(rpc).not.toHaveBeenCalled()
  })

  it('calls the RPC and returns the affected count', async () => {
    const count =
      await bulkUpdateApplicationStatus(
        ['a', 'b', 'a'],
        'shortlisted'
      )

    expect(rpc).toHaveBeenCalledWith(
      'bulk_update_application_status',
      {
        p_application_ids: ['a', 'b'],
        p_status: 'shortlisted',
      }
    )
    expect(count).toBe(3)
  })
})

describe('getApplicantCareerProfile', () => {
  beforeEach(() => {
    rpc.mockReset()
  })

  it('reports when a profile is private / not shared', async () => {
    rpc.mockResolvedValue({
      data: { shared: false, visibility: 'private' },
      error: null,
    })

    await expect(
      getApplicantCareerProfile('student-1')
    ).resolves.toEqual({
      shared: false,
      visibility: 'private',
    })
  })

  it('normalizes shared career data', async () => {
    rpc.mockResolvedValue({
      data: {
        shared: true,
        visibility: 'employers',
        projects: [{ title: 'App' }],
        career_interests: ['AI'],
      },
      error: null,
    })

    const result =
      await getApplicantCareerProfile('student-1')

    expect(result.shared).toBe(true)
    expect(result.projects).toEqual([
      { title: 'App' },
    ])
    expect(result.careerInterests).toEqual(['AI'])
    expect(result.experience).toEqual([])
  })
})
