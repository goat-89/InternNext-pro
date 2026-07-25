import {
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest'

const getUser = vi.hoisted(() => vi.fn())
const from = vi.hoisted(() => vi.fn())

vi.mock('./supabase', () => ({
  supabase: { auth: { getUser }, from },
}))

import {
  deleteResumeDraft,
  listResumeDrafts,
  saveResumeDraft,
} from './resumeBuilderApi'

function createQuery(result) {
  const query = {
    select: vi.fn(() => query),
    eq: vi.fn(() => query),
    order: vi.fn(() =>
      Promise.resolve(result)
    ),
    insert: vi.fn(() => query),
    update: vi.fn(() => query),
    delete: vi.fn(() => query),
    single: vi.fn(() =>
      Promise.resolve(result)
    ),
    maybeSingle: vi.fn(() =>
      Promise.resolve(result)
    ),
    then: (resolve, reject) =>
      Promise.resolve(result).then(
        resolve,
        reject
      ),
  }
  return query
}

describe('resume builder API', () => {
  beforeEach(() => {
    getUser.mockReset()
    from.mockReset()
    getUser.mockResolvedValue({
      data: { user: { id: 'student-1' } },
      error: null,
    })
  })

  it('lists drafts for the current student', async () => {
    const query = createQuery({
      data: [{ id: 'd1', title: 'My resume' }],
      error: null,
    })
    from.mockReturnValue(query)

    await expect(
      listResumeDrafts()
    ).resolves.toEqual([
      { id: 'd1', title: 'My resume' },
    ])
    expect(query.eq).toHaveBeenCalledWith(
      'student_id',
      'student-1'
    )
  })

  it('inserts a new draft with the owner id and normalized content', async () => {
    const query = createQuery({
      data: { id: 'd2', title: 'My resume' },
      error: null,
    })
    from.mockReturnValue(query)

    await saveResumeDraft({
      title: '  ',
      content: { skills: [' React ', ''] },
    })

    const inserted =
      query.insert.mock.calls[0][0]
    expect(inserted.student_id).toBe(
      'student-1'
    )
    // Empty title falls back to a default.
    expect(inserted.title).toBe('My resume')
    // Content is normalized (trimmed, empties dropped).
    expect(inserted.content.skills).toEqual([
      'React',
    ])
  })

  it('updates an existing draft scoped to the student', async () => {
    const query = createQuery({
      data: { id: 'd3', title: 'Updated' },
      error: null,
    })
    from.mockReturnValue(query)

    await saveResumeDraft({
      id: 'd3',
      title: 'Updated',
      content: {},
    })

    expect(query.update).toHaveBeenCalled()
    expect(query.eq).toHaveBeenCalledWith(
      'id',
      'd3'
    )
    expect(query.eq).toHaveBeenCalledWith(
      'student_id',
      'student-1'
    )
  })

  it('requires a draft id to delete', async () => {
    await expect(
      deleteResumeDraft('')
    ).rejects.toThrow('Draft ID is required.')
    expect(from).not.toHaveBeenCalled()
  })
})
