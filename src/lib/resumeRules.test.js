import {
  describe,
  expect,
  it,
} from 'vitest'

import {
  EMPTY_RESUME,
  analyzeResume,
  buildResumeHtml,
  normalizeResume,
  resumeFromProfile,
} from './resumeRules'

function strongResume() {
  return {
    fullName: 'Asha Rao',
    headline: 'Frontend Developer',
    email: 'asha@example.com',
    phone: '+91 90000 00000',
    location: 'Bangalore',
    summary:
      'Frontend developer with a focus on React and accessible interfaces, seeking an impactful internship.',
    links: [
      {
        label: 'GitHub',
        url: 'https://github.com/asha',
      },
    ],
    skills: [
      'React',
      'JavaScript',
      'CSS',
      'TypeScript',
      'Git',
    ],
    education: [
      {
        degree: 'BTech CSE',
        school: 'IIT',
        year: '2027',
      },
    ],
    experience: [
      {
        role: 'Frontend Intern',
        organization: 'Acme',
        period: '2025',
        bullets: [
          'Improved page load time by 40% by code-splitting.',
        ],
      },
    ],
    projects: [],
    certifications: [],
  }
}

describe('normalizeResume', () => {
  it('fills every field with the right type', () => {
    const result = normalizeResume(null)
    expect(result).toEqual(EMPTY_RESUME)
    expect(Array.isArray(result.skills)).toBe(
      true
    )
  })

  it('trims and drops empty skills', () => {
    expect(
      normalizeResume({
        skills: [' React ', '', 'CSS'],
      }).skills
    ).toEqual(['React', 'CSS'])
  })
})

describe('resumeFromProfile', () => {
  it('prefills from a career profile', () => {
    const resume = resumeFromProfile({
      fullName: 'Asha Rao',
      degree: 'BTech',
      specialization: 'CSE',
      email: 'asha@example.com',
      linkedinUrl: 'https://linkedin.com/in/asha',
      skills: ['React'],
      preferredLocations: ['Bangalore'],
      bio: 'A short bio.',
    })

    expect(resume.fullName).toBe('Asha Rao')
    expect(resume.headline).toContain('BTech')
    expect(resume.location).toBe('Bangalore')
    expect(
      resume.links.some(
        (link) => link.label === 'LinkedIn'
      )
    ).toBe(true)
  })
})

describe('analyzeResume', () => {
  it('scores a complete resume highly', () => {
    const result = analyzeResume(strongResume())
    expect(result.score).toBeGreaterThanOrEqual(
      85
    )
    expect(result.band).toBe('strong')
    expect(result.suggestions).toEqual([])
  })

  it('flags missing sections with actionable, non-guaranteeing hints', () => {
    const result = analyzeResume({
      fullName: 'X',
      email: 'not-an-email',
    })

    expect(result.score).toBeLessThan(60)
    expect(result.band).toBe('needs_work')

    const keys = result.checks
      .filter((c) => !c.passed)
      .map((c) => c.key)
    expect(keys).toContain('contact_email')
    expect(keys).toContain('skills')
    expect(keys).toContain(
      'experience_or_projects'
    )

    // Suggestions are ordered by weight (highest impact first).
    expect(
      result.suggestions[0].hint
    ).toBeTruthy()
  })

  it('rewards quantified impact', () => {
    const withNumber = analyzeResume(
      strongResume()
    )
    const noNumber = analyzeResume({
      ...strongResume(),
      experience: [
        {
          role: 'Intern',
          bullets: ['Worked on the frontend.'],
        },
      ],
    })

    expect(
      withNumber.checks.find(
        (c) => c.key === 'quantified_impact'
      ).passed
    ).toBe(true)
    expect(
      noNumber.checks.find(
        (c) => c.key === 'quantified_impact'
      ).passed
    ).toBe(false)
  })
})

describe('buildResumeHtml', () => {
  it('produces a self-contained document with the content', () => {
    const html = buildResumeHtml(strongResume())
    expect(html).toContain('<!doctype html>')
    expect(html).toContain('Asha Rao')
    expect(html).toContain('Frontend Intern')
    expect(html).toContain('Experience')
    // No external resource references.
    expect(html).not.toMatch(/https?:\/\/[^"]*\.(css|js)/)
  })

  it('escapes HTML to prevent injection in the print document', () => {
    const html = buildResumeHtml({
      fullName: '<script>alert(1)</script>',
    })
    expect(html).not.toContain(
      '<script>alert(1)</script>'
    )
    expect(html).toContain('&lt;script&gt;')
  })
})
