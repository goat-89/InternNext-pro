import {
  describe,
  expect,
  it,
} from 'vitest'

import {
  DEFAULT_FILTERS,
  clampPage,
  getPageCount,
  getRange,
  hasActiveFilters,
  parseFilters,
  serializeFilters,
} from './searchRules'

describe('parseFilters', () => {
  it('returns defaults for empty params', () => {
    const params = new URLSearchParams('')
    expect(parseFilters(params)).toEqual(
      DEFAULT_FILTERS
    )
  })

  it('parses and validates all params from a URLSearchParams', () => {
    const params = new URLSearchParams(
      'q=react&category=Engineering&mode=remote,hybrid,bogus&loc=Pune&skills=React,react,Node&minStipend=5000&maxDuration=6&startAfter=2026-08-01&industry=Software&verified=1&sort=stipend&page=3'
    )

    expect(parseFilters(params)).toEqual({
      q: 'react',
      category: 'Engineering',
      workModes: ['remote', 'hybrid'],
      location: 'Pune',
      skills: ['React', 'Node'],
      minStipend: 5000,
      maxDuration: 6,
      startAfter: '2026-08-01',
      industry: 'Software',
      verifiedOnly: true,
      sort: 'stipend',
      page: 3,
    })
  })

  it('rejects invalid numbers, dates, sort, and page', () => {
    const params = new URLSearchParams(
      'minStipend=-5&maxDuration=0&startAfter=not-a-date&sort=hacker&page=0'
    )
    const result = parseFilters(params)

    expect(result.minStipend).toBeNull()
    expect(result.maxDuration).toBeNull()
    expect(result.startAfter).toBeNull()
    expect(result.sort).toBe('latest')
    expect(result.page).toBe(1)
  })

  it('also accepts a plain object of params', () => {
    expect(
      parseFilters({ q: 'data', page: '2' })
    ).toMatchObject({ q: 'data', page: 2 })
  })
})

describe('serializeFilters', () => {
  it('omits default values', () => {
    expect(serializeFilters(DEFAULT_FILTERS)).toEqual(
      {}
    )
  })

  it('round-trips with parseFilters', () => {
    const state = {
      ...DEFAULT_FILTERS,
      q: 'react',
      workModes: ['remote'],
      minStipend: 8000,
      verifiedOnly: true,
      sort: 'featured',
      page: 2,
    }

    const params = new URLSearchParams(
      serializeFilters(state)
    )

    expect(parseFilters(params)).toEqual(state)
  })

  it('drops page 1 and latest sort from the URL', () => {
    const params = serializeFilters({
      ...DEFAULT_FILTERS,
      q: 'x',
      page: 1,
      sort: 'latest',
    })

    expect(params).toEqual({ q: 'x' })
  })
})

describe('hasActiveFilters', () => {
  it('is false for defaults and page/sort-only changes', () => {
    expect(hasActiveFilters(DEFAULT_FILTERS)).toBe(
      false
    )
    expect(
      hasActiveFilters({
        ...DEFAULT_FILTERS,
        page: 4,
        sort: 'stipend',
      })
    ).toBe(false)
  })

  it('is true when a discovery filter is set', () => {
    expect(
      hasActiveFilters({
        ...DEFAULT_FILTERS,
        verifiedOnly: true,
      })
    ).toBe(true)
  })
})

describe('pagination math', () => {
  it('computes page count with a floor of 1', () => {
    expect(getPageCount(0, 12)).toBe(1)
    expect(getPageCount(12, 12)).toBe(1)
    expect(getPageCount(13, 12)).toBe(2)
    expect(getPageCount(25, 12)).toBe(3)
  })

  it('clamps page into range', () => {
    expect(clampPage(5, 3)).toBe(3)
    expect(clampPage(0, 3)).toBe(1)
    expect(clampPage(2, 3)).toBe(2)
  })

  it('computes zero-based inclusive range', () => {
    expect(getRange(1, 12)).toEqual({
      from: 0,
      to: 11,
    })
    expect(getRange(3, 12)).toEqual({
      from: 24,
      to: 35,
    })
  })
})
