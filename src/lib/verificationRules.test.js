import {
  describe,
  expect,
  it,
} from 'vitest'

import {
  evaluateCompanyRisk,
  getRequestStatusLabel,
  getVerificationLevelLabel,
  getVerificationLevelRank,
  isVerificationDecision,
  isVerificationDocumentType,
  isVerificationLevel,
  statusForDecision,
} from './verificationRules'

const NOW = new Date('2026-07-23T00:00:00.000Z')

function cleanCompany(overrides = {}) {
  return {
    name: 'Acme Labs',
    website: 'https://acme.com',
    business_email: 'hr@acme.com',
    gst_number: '22AAAAA0000A1Z5',
    registration_number: 'U12345',
    description: 'We build things.',
    headquarters: 'Pune',
    industry: 'Software',
    logo_path: 'acme/logo.png',
    created_at: '2026-01-01T00:00:00.000Z',
    ...overrides,
  }
}

describe('verification level and decision helpers', () => {
  it('labels and ranks levels', () => {
    expect(isVerificationLevel('verified')).toBe(
      true
    )
    expect(isVerificationLevel('bogus')).toBe(false)
    expect(
      getVerificationLevelLabel('premium')
    ).toBe('Premium')
    expect(
      getVerificationLevelRank('verified')
    ).toBe(2)
    expect(
      getVerificationLevelRank('bogus')
    ).toBe(0)
  })

  it('maps decisions to request statuses', () => {
    expect(isVerificationDecision('approve')).toBe(
      true
    )
    expect(isVerificationDecision('delete')).toBe(
      false
    )
    expect(statusForDecision('approve')).toBe(
      'approved'
    )
    expect(
      statusForDecision('request_changes')
    ).toBe('changes_requested')
    expect(statusForDecision('bogus')).toBeNull()
  })

  it('labels request statuses and validates document types', () => {
    expect(
      getRequestStatusLabel('changes_requested')
    ).toBe('Changes requested')
    expect(
      isVerificationDocumentType('gst_certificate')
    ).toBe(true)
    expect(
      isVerificationDocumentType('selfie')
    ).toBe(false)
  })
})

describe('evaluateCompanyRisk', () => {
  it('returns low band with no signals for a complete company', () => {
    const result = evaluateCompanyRisk(
      cleanCompany(),
      { now: NOW }
    )

    expect(result.signals).toEqual([])
    expect(result.band).toBe('low')
    expect(result.score).toBe(0)
  })

  it('flags a missing website and personal email as medium signals', () => {
    const result = evaluateCompanyRisk(
      cleanCompany({
        website: '',
        business_email: 'founder@gmail.com',
      }),
      { now: NOW }
    )

    const keys = result.signals.map((s) => s.key)
    expect(keys).toContain('no_website')
    expect(keys).toContain('personal_email')
    expect(result.band).toBe('medium')
  })

  it('treats missing registration as high band', () => {
    const result = evaluateCompanyRisk(
      cleanCompany({
        gst_number: '',
        registration_number: '',
      }),
      { now: NOW }
    )

    expect(
      result.signals.some(
        (s) => s.key === 'no_registration'
      )
    ).toBe(true)
    expect(result.band).toBe('high')
  })

  it('detects domain mismatch and recent creation', () => {
    const result = evaluateCompanyRisk(
      cleanCompany({
        website: 'https://acme.com',
        business_email: 'hr@othercorp.com',
        created_at: '2026-07-20T00:00:00.000Z',
      }),
      { now: NOW }
    )

    const keys = result.signals.map((s) => s.key)
    expect(keys).toContain('domain_mismatch')
    expect(keys).toContain('recently_created')
  })

  it('surfaces cross-company context signals', () => {
    const result = evaluateCompanyRisk(
      cleanCompany(),
      {
        now: NOW,
        context: {
          duplicateRegistration: true,
        },
      }
    )

    expect(
      result.signals.some(
        (s) => s.key === 'duplicate_registration'
      )
    ).toBe(true)
    expect(result.band).toBe('high')
  })

  it('keeps signal wording non-accusatory', () => {
    const result = evaluateCompanyRisk(
      cleanCompany({
        website: '',
        gst_number: '',
        registration_number: '',
      }),
      { now: NOW }
    )

    const text = result.signals
      .map((s) => `${s.label} ${s.explanation}`)
      .join(' ')
      .toLowerCase()

    for (const banned of [
      'fraud',
      'scam',
      'fake',
      'illegitimate',
      'suspicious',
    ]) {
      expect(text).not.toContain(banned)
    }
  })
})
