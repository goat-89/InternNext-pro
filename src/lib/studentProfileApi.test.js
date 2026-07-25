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
  updateStudentCareerProfile,
} from './studentProfileApi'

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

function routeFrom({ profileRole = 'student' } = {}) {
  from.mockImplementation((table) => {
    if (table === 'profiles') {
      return createQuery({
        data: {
          id: 'student-1',
          email: 's@example.com',
          full_name: 'Asha',
          role: profileRole,
          account_status: 'active',
        },
        error: null,
      })
    }

    // student_profiles
    return createQuery({
      data: {
        user_id: 'student-1',
        profile_visibility: 'employers',
      },
      error: null,
    })
  })
}

describe('updateStudentCareerProfile', () => {
  beforeEach(() => {
    getUser.mockReset()
    from.mockReset()
    rpc.mockReset()

    getUser.mockResolvedValue({
      data: { user: { id: 'student-1' } },
      error: null,
    })

    rpc.mockResolvedValue({ error: null })
  })

  it('requires a student account', async () => {
    routeFrom({ profileRole: 'employer' })

    await expect(
      updateStudentCareerProfile({})
    ).rejects.toThrow(
      'Student access is required.'
    )

    expect(rpc).not.toHaveBeenCalled()
  })

  it('sanitizes career sections and normalizes visibility', async () => {
    routeFrom()

    await updateStudentCareerProfile({
      profileVisibility: 'not-a-real-value',
      projects: [
        {
          title: '  Portfolio site  ',
          description: 'React app',
          url: 'https://x.com',
          evil: 'drop me',
        },
        { description: 'missing title' },
        'not an object',
      ],
      languages: [
        { name: 'English', proficiency: 'Native' },
        { proficiency: 'no name' },
      ],
      careerInterests: [
        'AI',
        ' AI ',
        '',
        'Robotics',
      ],
    })

    expect(rpc).toHaveBeenCalledWith(
      'update_student_career_profile',
      expect.objectContaining({
        profile_data: expect.any(Object),
      })
    )

    const payload =
      rpc.mock.calls[0][1].profile_data

    // Unknown visibility falls back to employers.
    expect(payload.profile_visibility).toBe(
      'employers'
    )

    // Only the valid project survives, trimmed, with allowed fields only.
    expect(payload.projects).toEqual([
      {
        title: 'Portfolio site',
        description: 'React app',
        url: 'https://x.com',
      },
    ])

    // Entry without the required "name" is dropped.
    expect(payload.languages).toEqual([
      {
        name: 'English',
        proficiency: 'Native',
      },
    ])

    // Career interests de-duplicated and emptied entries removed.
    expect(payload.career_interests).toEqual([
      'AI',
      'Robotics',
    ])
  })

  it('passes through a valid visibility choice', async () => {
    routeFrom()

    await updateStudentCareerProfile({
      profileVisibility: 'private',
    })

    expect(
      rpc.mock.calls[0][1].profile_data
        .profile_visibility
    ).toBe('private')
  })
})
