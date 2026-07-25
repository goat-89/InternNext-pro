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
const storageUpload = vi.hoisted(() => vi.fn())
const storageFrom = vi.hoisted(() =>
  vi.fn(() => ({ upload: storageUpload }))
)

vi.mock('./supabase', () => ({
  supabase: {
    auth: { getUser },
    from,
    rpc,
    storage: { from: storageFrom },
  },
}))

import {
  getMyCompanyVerification,
  submitCompanyVerification,
  uploadVerificationDocument,
} from './employerVerificationApi'

function createQuery({
  single = null,
  list = null,
} = {}) {
  const query = {
    select: vi.fn(() => query),
    eq: vi.fn(() => query),
    order: vi.fn(() => query),
    maybeSingle: vi.fn(() =>
      Promise.resolve(single)
    ),
    limit: vi.fn(() => Promise.resolve(list)),
  }
  return query
}

describe('getMyCompanyVerification', () => {
  beforeEach(() => {
    getUser.mockReset()
    from.mockReset()
    getUser.mockResolvedValue({
      data: { user: { id: 'emp-1' } },
      error: null,
    })
  })

  it('returns the company and its latest request', async () => {
    from.mockImplementation((table) => {
      if (table === 'companies') {
        return createQuery({
          single: {
            data: {
              id: 'co-1',
              name: 'Acme',
              verification_level: 'unverified',
            },
            error: null,
          },
        })
      }
      return createQuery({
        list: {
          data: [
            { id: 'req-1', status: 'submitted' },
          ],
          error: null,
        },
      })
    })

    const result =
      await getMyCompanyVerification()

    expect(result.company.id).toBe('co-1')
    expect(result.request.id).toBe('req-1')
  })

  it('returns nulls when the employer has no company', async () => {
    from.mockReturnValue(
      createQuery({
        single: { data: null, error: null },
      })
    )

    await expect(
      getMyCompanyVerification()
    ).resolves.toEqual({
      company: null,
      request: null,
    })
  })
})

describe('submitCompanyVerification', () => {
  beforeEach(() => {
    rpc.mockReset()
    rpc.mockResolvedValue({
      data: { id: 'req-1' },
      error: null,
    })
  })

  it('rejects an invalid level', async () => {
    await expect(
      submitCompanyVerification({
        companyId: 'co-1',
        requestedLevel: 'gold',
      })
    ).rejects.toThrow(
      'Select a valid verification level.'
    )
    expect(rpc).not.toHaveBeenCalled()
  })

  it('filters documents and calls the RPC', async () => {
    await submitCompanyVerification({
      companyId: 'co-1',
      requestedLevel: 'verified',
      documents: [
        {
          type: 'gst_certificate',
          path: 'emp-1/gst/1.pdf',
          name: 'gst.pdf',
        },
        { type: 'not-a-type', path: 'x' },
        { type: 'pan_card', path: '' },
      ],
      note: 'please verify',
    })

    expect(rpc).toHaveBeenCalledWith(
      'submit_company_verification',
      {
        p_company_id: 'co-1',
        p_requested_level: 'verified',
        p_documents: [
          {
            type: 'gst_certificate',
            path: 'emp-1/gst/1.pdf',
            name: 'gst.pdf',
          },
        ],
        p_note: 'please verify',
      }
    )
  })
})

describe('uploadVerificationDocument', () => {
  beforeEach(() => {
    getUser.mockReset()
    storageUpload.mockReset()
    storageFrom.mockClear()
    getUser.mockResolvedValue({
      data: { user: { id: 'emp-1' } },
      error: null,
    })
    storageUpload.mockResolvedValue({
      error: null,
    })
  })

  it('rejects an invalid document type', async () => {
    await expect(
      uploadVerificationDocument(
        { name: 'x.pdf' },
        'selfie'
      )
    ).rejects.toThrow(
      'Select a valid document type.'
    )
  })

  it('uploads under the owner id path prefix', async () => {
    const result =
      await uploadVerificationDocument(
        { name: 'my gst.pdf', type: 'application/pdf' },
        'gst_certificate'
      )

    expect(storageFrom).toHaveBeenCalledWith(
      'verification-documents'
    )
    const [path] =
      storageUpload.mock.calls[0]
    expect(path).toMatch(
      /^emp-1\/gst_certificate\//
    )
    expect(result.type).toBe('gst_certificate')
    expect(result.path).toBe(path)
  })
})
