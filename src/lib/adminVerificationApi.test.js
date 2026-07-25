import {
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest'

const getUser = vi.hoisted(() => vi.fn())
const from = vi.hoisted(() => vi.fn())
const rpc = vi.hoisted(() => vi.fn())

vi.mock('./supabase', () => ({
  supabase: {
    auth: { getUser },
    from,
    rpc,
  },
}))

import {
  getVerificationQueue,
  reviewCompanyVerification,
} from './adminVerificationApi'

function adminProfileQuery() {
  const query = {
    select: vi.fn(() => query),
    eq: vi.fn(() => query),
    maybeSingle: vi.fn(() =>
      Promise.resolve({
        data: { id: 'admin-1', role: 'admin' },
        error: null,
      })
    ),
  }
  return query
}

function queueQuery(result) {
  const query = {
    select: vi.fn(() => query),
    order: vi.fn(() => query),
    eq: vi.fn(() => query),
    then: (resolve, reject) =>
      Promise.resolve(result).then(
        resolve,
        reject
      ),
  }
  return query
}

describe('getVerificationQueue', () => {
  beforeEach(() => {
    getUser.mockReset()
    from.mockReset()
    getUser.mockResolvedValue({
      data: { user: { id: 'admin-1' } },
      error: null,
    })
  })

  it('attaches explainable risk and flags duplicate registrations', async () => {
    from.mockImplementation((table) => {
      if (table === 'profiles') {
        return adminProfileQuery()
      }
      return queueQuery({
        data: [
          {
            id: 'req-1',
            company_id: 'co-1',
            requested_level: 'verified',
            status: 'submitted',
            documents: [],
            companies: {
              id: 'co-1',
              name: 'Acme',
              gst_number: 'GST-DUP',
              website: 'https://acme.com',
              business_email: 'hr@acme.com',
              description: 'x',
              headquarters: 'Pune',
              industry: 'Software',
              logo_path: 'l',
              created_at:
                '2026-01-01T00:00:00Z',
            },
          },
          {
            id: 'req-2',
            company_id: 'co-2',
            requested_level: 'basic',
            status: 'submitted',
            documents: [],
            companies: {
              id: 'co-2',
              name: 'Beta',
              gst_number: 'GST-DUP',
              website: 'https://beta.com',
              business_email: 'hr@beta.com',
              description: 'y',
              headquarters: 'Delhi',
              industry: 'Software',
              logo_path: 'l',
              created_at:
                '2026-01-01T00:00:00Z',
            },
          },
        ],
        error: null,
      })
    })

    const rows = await getVerificationQueue({
      status: 'submitted',
    })

    expect(rows).toHaveLength(2)
    expect(rows[0].company.id).toBe('co-1')
    expect(rows[0].risk).toBeDefined()
    // Both share GST-DUP -> duplicate registration -> high band.
    expect(
      rows[0].risk.signals.some(
        (s) =>
          s.key === 'duplicate_registration'
      )
    ).toBe(true)
    expect(rows[0].risk.band).toBe('high')
  })

  it('requires an administrator', async () => {
    from.mockImplementation(() => {
      const query = {
        select: vi.fn(() => query),
        eq: vi.fn(() => query),
        maybeSingle: vi.fn(() =>
          Promise.resolve({
            data: {
              id: 'u',
              role: 'employer',
            },
            error: null,
          })
        ),
      }
      return query
    })

    await expect(
      getVerificationQueue()
    ).rejects.toThrow(
      'Administrator access is required.'
    )
  })
})

describe('reviewCompanyVerification', () => {
  beforeEach(() => {
    rpc.mockReset()
    rpc.mockResolvedValue({
      data: { id: 'req-1', status: 'approved' },
      error: null,
    })
  })

  it('rejects an invalid decision', async () => {
    await expect(
      reviewCompanyVerification({
        requestId: 'req-1',
        decision: 'maybe',
      })
    ).rejects.toThrow(
      'Select a valid verification decision.'
    )
    expect(rpc).not.toHaveBeenCalled()
  })

  it('calls the review RPC with the decision', async () => {
    await reviewCompanyVerification({
      requestId: 'req-1',
      decision: 'approve',
      level: 'verified',
      note: 'looks good',
    })

    expect(rpc).toHaveBeenCalledWith(
      'review_company_verification',
      {
        p_request_id: 'req-1',
        p_decision: 'approve',
        p_level: 'verified',
        p_note: 'looks good',
      }
    )
  })
})
