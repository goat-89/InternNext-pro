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
  getInternshipFacets,
  searchInternships,
} from './internshipsApi'

function createQuery(result) {
  const query = {}
  const methods = [
    'select',
    'eq',
    'gte',
    'lte',
    'or',
    'in',
    'ilike',
    'overlaps',
    'order',
    'range',
  ]
  for (const name of methods) {
    query[name] = vi.fn(() => query)
  }
  query.then = (resolve, reject) =>
    Promise.resolve(result).then(resolve, reject)
  return query
}

describe('searchInternships', () => {
  beforeEach(() => {
    from.mockReset()
  })

  it('applies base filters, default sort, and pagination', async () => {
    const query = createQuery({
      data: [{ id: 'a' }],
      error: null,
      count: 25,
    })
    from.mockReturnValue(query)

    const result = await searchInternships({})

    expect(from).toHaveBeenCalledWith('internships')
    expect(query.select).toHaveBeenCalledWith(
      expect.any(String),
      { count: 'exact' }
    )
    expect(query.eq).toHaveBeenCalledWith(
      'status',
      'approved'
    )
    expect(query.order).toHaveBeenCalledWith(
      'published_at',
      { ascending: false }
    )
    // page 1, size 12 -> range(0, 11)
    expect(query.range).toHaveBeenCalledWith(0, 11)

    expect(result).toEqual({
      rows: [{ id: 'a' }],
      total: 25,
      page: 1,
      pageSize: 12,
    })
  })

  it('translates every filter into a query call', async () => {
    const query = createQuery({
      data: [],
      error: null,
      count: 0,
    })
    from.mockReturnValue(query)

    await searchInternships({
      q: 'react',
      category: 'Engineering',
      workModes: ['remote', 'hybrid'],
      location: 'Pune',
      skills: ['React'],
      minStipend: 5000,
      maxDuration: 6,
      startAfter: '2026-08-01',
      industry: 'Software',
      verifiedOnly: true,
      sort: 'stipend',
      page: 2,
    })

    expect(query.or).toHaveBeenCalledWith(
      expect.stringContaining('title.ilike.%react%')
    )
    expect(query.eq).toHaveBeenCalledWith(
      'category',
      'Engineering'
    )
    expect(query.in).toHaveBeenCalledWith(
      'work_mode',
      ['remote', 'hybrid']
    )
    expect(query.ilike).toHaveBeenCalledWith(
      'location',
      '%Pune%'
    )
    expect(query.overlaps).toHaveBeenCalledWith(
      'skills_required',
      ['React']
    )
    expect(query.gte).toHaveBeenCalledWith(
      'stipend_max',
      5000
    )
    expect(query.lte).toHaveBeenCalledWith(
      'duration_months',
      6
    )
    expect(query.gte).toHaveBeenCalledWith(
      'start_date',
      '2026-08-01'
    )
    expect(query.eq).toHaveBeenCalledWith(
      'companies.industry',
      'Software'
    )
    expect(query.eq).toHaveBeenCalledWith(
      'companies.status',
      'approved'
    )
    expect(query.order).toHaveBeenCalledWith(
      'stipend_max',
      { ascending: false, nullsFirst: false }
    )
    // page 2, size 12 -> range(12, 23)
    expect(query.range).toHaveBeenCalledWith(12, 23)
  })

  it('sanitizes keyword characters that break the or() filter', async () => {
    const query = createQuery({
      data: [],
      error: null,
      count: 0,
    })
    from.mockReturnValue(query)

    await searchInternships({ q: 'a,b(c)*' })

    const orArg = query.or.mock.calls[0][0]
    // The interpolated keyword must be stripped of or()-breaking characters.
    expect(orArg).toContain('title.ilike.%a b c%')
    expect(orArg).not.toContain('a,b(c)')
  })

  it('throws on a query error', async () => {
    const query = createQuery({
      data: null,
      error: { message: 'boom' },
      count: null,
    })
    from.mockReturnValue(query)

    await expect(
      searchInternships({})
    ).rejects.toEqual({ message: 'boom' })
  })
})

describe('getInternshipFacets', () => {
  beforeEach(() => {
    rpc.mockReset()
  })

  it('normalizes the facets RPC response', async () => {
    rpc.mockResolvedValue({
      data: {
        categories: ['Engineering'],
        industries: ['Software'],
        work_modes: ['remote', 'hybrid'],
        max_stipend: '50000',
      },
      error: null,
    })

    await expect(
      getInternshipFacets()
    ).resolves.toEqual({
      categories: ['Engineering'],
      industries: ['Software'],
      workModes: ['remote', 'hybrid'],
      maxStipend: 50000,
    })
  })

  it('defaults to empty facets when fields are missing', async () => {
    rpc.mockResolvedValue({
      data: {},
      error: null,
    })

    await expect(
      getInternshipFacets()
    ).resolves.toEqual({
      categories: [],
      industries: [],
      workModes: [],
      maxStipend: 0,
    })
  })
})
