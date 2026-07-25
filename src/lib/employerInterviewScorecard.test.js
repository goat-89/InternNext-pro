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
  getInterviewScorecard,
  submitInterviewScorecard,
} from './employerApplicantsApi'

function createQuery(result) {
  const query = {
    select: vi.fn(() => query),
    eq: vi.fn(() => query),
    maybeSingle: vi.fn(() =>
      Promise.resolve(result)
    ),
  }
  return query
}

describe('submitInterviewScorecard', () => {
  beforeEach(() => {
    rpc.mockReset()
    from.mockReset()
    rpc.mockResolvedValue({
      data: { application_id: 'app-1' },
      error: null,
    })
  })

  it('requires an application id', async () => {
    await expect(
      submitInterviewScorecard('')
    ).rejects.toThrow(
      'Application ID is required.'
    )
    expect(rpc).not.toHaveBeenCalled()
  })

  it('rejects an invalid recommendation', async () => {
    await expect(
      submitInterviewScorecard('app-1', {
        recommendation: 'perhaps',
      })
    ).rejects.toThrow(
      'Select a valid recommendation.'
    )
    expect(rpc).not.toHaveBeenCalled()
  })

  it('clamps the rating and calls the RPC', async () => {
    await submitInterviewScorecard('app-1', {
      rating: 9,
      recommendation: 'strong_yes',
      strengths: 'Great communicator',
      concerns: '',
    })

    expect(rpc).toHaveBeenCalledWith(
      'set_interview_scorecard',
      {
        p_application_id: 'app-1',
        p_rating: 5,
        p_recommendation: 'strong_yes',
        p_strengths: 'Great communicator',
        p_concerns: '',
      }
    )
  })

  it('passes null recommendation when omitted', async () => {
    await submitInterviewScorecard('app-1', {
      rating: 3,
    })

    expect(
      rpc.mock.calls[0][1].p_recommendation
    ).toBeNull()
  })
})

describe('getInterviewScorecard', () => {
  beforeEach(() => {
    from.mockReset()
  })

  it('returns null without querying for a missing id', async () => {
    await expect(
      getInterviewScorecard('')
    ).resolves.toBeNull()
    expect(from).not.toHaveBeenCalled()
  })

  it('reads the scorecard for an application', async () => {
    const query = createQuery({
      data: {
        application_id: 'app-1',
        rating: 4,
        recommendation: 'yes',
      },
      error: null,
    })
    from.mockReturnValue(query)

    await expect(
      getInterviewScorecard('app-1')
    ).resolves.toMatchObject({
      rating: 4,
      recommendation: 'yes',
    })
    expect(from).toHaveBeenCalledWith(
      'interview_scorecards'
    )
    expect(query.eq).toHaveBeenCalledWith(
      'application_id',
      'app-1'
    )
  })
})
