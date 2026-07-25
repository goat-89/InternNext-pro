import {
  describe,
  expect,
  it,
} from 'vitest'

import {
  calculateProfileStrengthScore,
  evaluateProfileStrength,
  getProfileVisibilityLabel,
  normalizeProfileForStrength,
  normalizeProfileVisibility,
} from './profileStrengthRules'

function fullProfile() {
  return {
    fullName: 'Asha Rao',
    phone: '+91 90000 00000',
    college: 'IIT',
    degree: 'BTech',
    bio: 'A'.repeat(60),
    skills: ['React', 'JavaScript', 'CSS'],
    preferredCategories: ['Engineering'],
    preferredLocations: ['Bangalore'],
    preferredWorkModes: ['remote'],
    portfolioUrl: 'https://example.com',
    githubUrl: '',
    linkedinUrl: '',
    resumePath: 'resumes/asha.pdf',
    projects: [{ title: 'App' }],
    experience: [{ title: 'Intern' }],
    certifications: [{ title: 'AWS' }],
    achievements: [],
    languages: [{ name: 'English' }],
    careerInterests: ['AI'],
  }
}

describe('profile visibility helpers', () => {
  it('normalizes unknown visibility to employers', () => {
    expect(
      normalizeProfileVisibility('bogus')
    ).toBe('employers')
    expect(
      normalizeProfileVisibility('private')
    ).toBe('private')
  })

  it('labels every visibility value', () => {
    expect(
      getProfileVisibilityLabel('public')
    ).toMatch(/anyone/i)
    expect(
      getProfileVisibilityLabel('private')
    ).toMatch(/only you/i)
  })
})

describe('normalizeProfileForStrength', () => {
  it('accepts snake_case rows', () => {
    const normalized = normalizeProfileForStrength({
      full_name: 'Asha',
      preferred_categories: ['Eng'],
      primary_resume_path: 'r.pdf',
      career_interests: ['AI'],
    })

    expect(normalized.fullName).toBe('Asha')
    expect(normalized.preferredCategories).toEqual([
      'Eng',
    ])
    expect(normalized.resumePath).toBe('r.pdf')
    expect(normalized.careerInterests).toEqual([
      'AI',
    ])
  })
})

describe('evaluateProfileStrength', () => {
  it('scores an empty profile at zero with a next action', () => {
    const result = evaluateProfileStrength({})

    expect(result.score).toBe(0)
    expect(result.completedCount).toBe(0)
    expect(result.nextAction).not.toBeNull()
    // Highest-weight missing section is skills (15).
    expect(result.nextAction.key).toBe('skills')
  })

  it('reaches 100 only when every section is complete', () => {
    const profile = fullProfile()
    // achievements empty but credentials section also counts certifications.
    const result = evaluateProfileStrength(profile)

    expect(result.score).toBe(100)
    expect(result.missingSections).toEqual([])
    expect(result.nextAction).toBeNull()
  })

  it('weights sections transparently and lists what is missing', () => {
    const profile = fullProfile()
    profile.skills = ['React'] // only one skill -> skills incomplete (needs 3)
    profile.projects = [] // projects incomplete

    const result = evaluateProfileStrength(profile)

    const missingKeys = result.missingSections.map(
      (section) => section.key
    )

    expect(missingKeys).toContain('skills')
    expect(missingKeys).toContain('projects')
    // skills (15) outweighs projects (9), so it is the next action.
    expect(result.nextAction.key).toBe('skills')
    expect(result.score).toBe(76) // 100 - 15 - 9
  })

  it('exposes the same score through the convenience helper', () => {
    const profile = fullProfile()
    expect(
      calculateProfileStrengthScore(profile)
    ).toBe(evaluateProfileStrength(profile).score)
  })

  it('every section weight sums to 100', () => {
    const result = evaluateProfileStrength({})
    const total = result.sections.reduce(
      (sum, section) => sum + section.weight,
      0
    )
    expect(total).toBe(100)
  })
})
