import {
  useEffect,
  useMemo,
  useState,
} from 'react'

import {
  CheckCircle2,
  Circle,
  Download,
  FilePlus2,
  FileText,
  Info,
  LoaderCircle,
  Plus,
  Sparkles,
  Trash2,
  Wand2,
  X,
} from 'lucide-react'

import toast from 'react-hot-toast'

import { DashboardShell } from '../components/Layout'
import { studentNav } from '../lib/dashboardNav'

import {
  EMPTY_RESUME,
  RESUME_ANALYSIS_DISCLAIMER,
  RESUME_BAND_LABELS,
  analyzeResume,
  buildResumeHtml,
  normalizeResume,
  resumeFromProfile,
} from '../lib/resumeRules'

import {
  deleteResumeDraft,
  getResumeDraft,
  listResumeDrafts,
  saveResumeDraft,
} from '../lib/resumeBuilderApi'

import { getStudentProfileSettings } from '../lib/studentProfileApi'

const BAND_STYLES = {
  strong:
    'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300',
  good: 'bg-brand-50 text-brand-700 dark:bg-brand-950/30 dark:text-brand-300',
  needs_work:
    'bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300',
}

function Labeled({ label, children }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-bold text-slate-500">
        {label}
      </span>
      {children}
    </label>
  )
}

function RepeatableList({
  title,
  items,
  emptyItem,
  fields,
  onChange,
  addLabel,
}) {
  const rows = Array.isArray(items) ? items : []

  return (
    <div className="rounded-2xl border p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="font-black">{title}</span>
        <button
          type="button"
          className="btn-secondary text-sm"
          onClick={() =>
            onChange([...rows, { ...emptyItem }])
          }
        >
          <Plus className="h-4 w-4" />
          {addLabel}
        </button>
      </div>

      {rows.length === 0 ? (
        <p className="mt-3 text-sm text-slate-500">
          Nothing added yet.
        </p>
      ) : (
        <div className="mt-3 space-y-3">
          {rows.map((row, index) => (
            <div
              key={index}
              className="relative rounded-xl border bg-slate-50/60 p-3 dark:bg-slate-800/40"
            >
              <button
                type="button"
                aria-label="Remove"
                className="absolute right-2 top-2 rounded p-1 text-slate-400 hover:text-red-600"
                onClick={() =>
                  onChange(
                    rows.filter(
                      (_, i) => i !== index
                    )
                  )
                }
              >
                <X className="h-4 w-4" />
              </button>

              <div className="grid gap-2 pr-6 sm:grid-cols-2">
                {fields.map((field) => (
                  <div
                    key={field.key}
                    className={
                      field.textarea
                        ? 'sm:col-span-2'
                        : ''
                    }
                  >
                    <span className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-slate-400">
                      {field.label}
                    </span>
                    {field.textarea ? (
                      <textarea
                        className="input min-h-16 resize-y text-sm"
                        value={
                          row[field.key] || ''
                        }
                        placeholder={
                          field.placeholder
                        }
                        onChange={(event) =>
                          onChange(
                            rows.map((r, i) =>
                              i === index
                                ? {
                                    ...r,
                                    [field.key]:
                                      event.target
                                        .value,
                                  }
                                : r
                            )
                          )
                        }
                      />
                    ) : (
                      <input
                        className="input text-sm"
                        value={
                          row[field.key] || ''
                        }
                        placeholder={
                          field.placeholder
                        }
                        onChange={(event) =>
                          onChange(
                            rows.map((r, i) =>
                              i === index
                                ? {
                                    ...r,
                                    [field.key]:
                                      event.target
                                        .value,
                                  }
                                : r
                            )
                          )
                        }
                      />
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

// Experience bullets are stored as an array; the editor edits them as text.
function toEditable(resume) {
  return {
    ...resume,
    experience: resume.experience.map(
      (entry) => ({
        ...entry,
        bulletsText: Array.isArray(
          entry?.bullets
        )
          ? entry.bullets.join('\n')
          : entry?.bulletsText || '',
      })
    ),
  }
}

function toResume(editable) {
  return normalizeResume({
    ...editable,
    experience: (
      editable.experience || []
    ).map((entry) => ({
      role: entry.role || '',
      organization: entry.organization || '',
      period: entry.period || '',
      bullets: String(entry.bulletsText || '')
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean),
    })),
  })
}

export default function ResumeBuilder() {
  const [editable, setEditable] = useState(() =>
    toEditable(EMPTY_RESUME)
  )
  const [title, setTitle] =
    useState('My resume')
  const [drafts, setDrafts] = useState([])
  const [currentId, setCurrentId] =
    useState(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  const resume = useMemo(
    () => toResume(editable),
    [editable]
  )
  const analysis = useMemo(
    () => analyzeResume(resume),
    [resume]
  )

  async function refreshDrafts() {
    const list = await listResumeDrafts()
    setDrafts(list)
    return list
  }

  useEffect(() => {
    let active = true
    async function load() {
      try {
        const list = await refreshDrafts()
        if (active && list.length === 0) {
          // Prefill from the career profile for a first-time builder.
          const profile =
            await getStudentProfileSettings()
          if (active) {
            setEditable(
              toEditable(
                resumeFromProfile(profile)
              )
            )
          }
        }
      } catch (error) {
        console.error(
          'Unable to load resume builder:',
          error
        )
      } finally {
        if (active) {
          setLoading(false)
        }
      }
    }
    void load()
    return () => {
      active = false
    }
  }, [])

  function patch(partial) {
    setEditable((current) => ({
      ...current,
      ...partial,
    }))
  }

  async function handleLoadDraft(id) {
    if (!id) {
      return
    }
    try {
      const draft = await getResumeDraft(id)
      if (draft) {
        setEditable(
          toEditable(draft.content)
        )
        setTitle(draft.title)
        setCurrentId(draft.id)
      }
    } catch (error) {
      toast.error(
        error?.message ||
          'Unable to load the draft.'
      )
    }
  }

  async function handleSave() {
    if (saving) {
      return
    }
    try {
      setSaving(true)
      const saved = await saveResumeDraft({
        id: currentId,
        title,
        content: resume,
      })
      setCurrentId(saved.id)
      await refreshDrafts()
      toast.success('Resume saved.')
    } catch (error) {
      toast.error(
        error?.message ||
          'Unable to save your resume.'
      )
    } finally {
      setSaving(false)
    }
  }

  function handleNew() {
    setEditable(toEditable(EMPTY_RESUME))
    setTitle('My resume')
    setCurrentId(null)
  }

  async function handlePrefill() {
    try {
      const profile =
        await getStudentProfileSettings()
      setEditable(
        toEditable(
          resumeFromProfile(profile)
        )
      )
      toast.success(
        'Prefilled from your profile.'
      )
    } catch (error) {
      toast.error(
        error?.message ||
          'Unable to prefill from your profile.'
      )
    }
  }

  async function handleDelete() {
    if (!currentId) {
      return
    }
    if (
      !window.confirm('Delete this resume draft?')
    ) {
      return
    }
    try {
      await deleteResumeDraft(currentId)
      await refreshDrafts()
      handleNew()
      toast.success('Resume draft deleted.')
    } catch (error) {
      toast.error(
        error?.message ||
          'Unable to delete the draft.'
      )
    }
  }

  function handleExportPdf() {
    const win = window.open('', '_blank')
    if (!win) {
      toast.error(
        'Allow pop-ups to export your resume.'
      )
      return
    }
    win.document.write(
      buildResumeHtml(resume)
    )
    win.document.close()
    win.focus()
    win.print()
  }

  if (loading) {
    return (
      <DashboardShell
        title="Resume builder"
        navItems={studentNav}
      >
        <div className="card flex min-h-60 items-center justify-center">
          <LoaderCircle className="h-8 w-8 animate-spin text-brand-600" />
        </div>
      </DashboardShell>
    )
  }

  return (
    <DashboardShell
      title="Resume builder"
      navItems={studentNav}
    >
      <section className="mb-6 rounded-3xl border bg-white p-5 shadow-sm dark:bg-slate-900">
        <div className="flex flex-wrap items-center gap-3">
          <input
            className="input h-11 max-w-xs"
            value={title}
            onChange={(event) =>
              setTitle(event.target.value)
            }
            placeholder="Resume title"
          />

          {drafts.length > 0 && (
            <select
              className="input h-11 w-auto"
              value={currentId || ''}
              onChange={(event) =>
                handleLoadDraft(
                  event.target.value
                )
              }
            >
              <option value="">
                Load a saved draft…
              </option>
              {drafts.map((draft) => (
                <option
                  key={draft.id}
                  value={draft.id}
                >
                  {draft.title}
                </option>
              ))}
            </select>
          )}

          <div className="ml-auto flex flex-wrap gap-2">
            <button
              type="button"
              className="btn-secondary"
              onClick={handlePrefill}
            >
              <Wand2 className="h-4 w-4" />
              Prefill from profile
            </button>
            <button
              type="button"
              className="btn-secondary"
              onClick={handleNew}
            >
              <FilePlus2 className="h-4 w-4" />
              New
            </button>
            <button
              type="button"
              className="btn-secondary"
              onClick={handleExportPdf}
            >
              <Download className="h-4 w-4" />
              Export PDF
            </button>
            <button
              type="button"
              className="btn-primary"
              disabled={saving}
              onClick={handleSave}
            >
              {saving ? (
                <LoaderCircle className="h-4 w-4 animate-spin" />
              ) : (
                <FileText className="h-4 w-4" />
              )}
              Save
            </button>
            {currentId && (
              <button
                type="button"
                className="btn-secondary text-red-600"
                onClick={handleDelete}
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </section>

      <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
        {/* Editor */}
        <div className="space-y-5">
          <section className="card space-y-4">
            <h2 className="font-black">Basics</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <Labeled label="Full name">
                <input
                  className="input"
                  value={editable.fullName}
                  onChange={(e) =>
                    patch({
                      fullName: e.target.value,
                    })
                  }
                />
              </Labeled>
              <Labeled label="Headline">
                <input
                  className="input"
                  value={editable.headline}
                  onChange={(e) =>
                    patch({
                      headline: e.target.value,
                    })
                  }
                  placeholder="Frontend Developer"
                />
              </Labeled>
              <Labeled label="Email">
                <input
                  className="input"
                  value={editable.email}
                  onChange={(e) =>
                    patch({
                      email: e.target.value,
                    })
                  }
                />
              </Labeled>
              <Labeled label="Phone">
                <input
                  className="input"
                  value={editable.phone}
                  onChange={(e) =>
                    patch({
                      phone: e.target.value,
                    })
                  }
                />
              </Labeled>
              <Labeled label="Location">
                <input
                  className="input"
                  value={editable.location}
                  onChange={(e) =>
                    patch({
                      location: e.target.value,
                    })
                  }
                />
              </Labeled>
            </div>

            <Labeled label="Summary">
              <textarea
                className="input min-h-24 resize-y"
                value={editable.summary}
                maxLength={800}
                onChange={(e) =>
                  patch({
                    summary: e.target.value,
                  })
                }
              />
            </Labeled>

            <Labeled label="Skills (comma separated)">
              <input
                className="input"
                value={(
                  editable.skills || []
                ).join(', ')}
                onChange={(e) =>
                  patch({
                    skills: e.target.value
                      .split(',')
                      .map((s) => s.trim())
                      .filter(Boolean),
                  })
                }
                placeholder="React, JavaScript, CSS"
              />
            </Labeled>
          </section>

          <RepeatableList
            title="Links"
            items={editable.links}
            emptyItem={{ label: '', url: '' }}
            addLabel="Add link"
            onChange={(links) =>
              patch({ links })
            }
            fields={[
              {
                key: 'label',
                label: 'Label',
                placeholder: 'Portfolio',
              },
              {
                key: 'url',
                label: 'URL',
                placeholder: 'https://…',
              },
            ]}
          />

          <RepeatableList
            title="Experience"
            items={editable.experience}
            emptyItem={{
              role: '',
              organization: '',
              period: '',
              bulletsText: '',
            }}
            addLabel="Add experience"
            onChange={(experience) =>
              patch({ experience })
            }
            fields={[
              {
                key: 'role',
                label: 'Role',
                placeholder: 'Frontend Intern',
              },
              {
                key: 'organization',
                label: 'Organization',
              },
              {
                key: 'period',
                label: 'Period',
                placeholder: '2025',
              },
              {
                key: 'bulletsText',
                label:
                  'Highlights (one per line)',
                textarea: true,
                placeholder:
                  'Improved load time by 40%…',
              },
            ]}
          />

          <RepeatableList
            title="Projects"
            items={editable.projects}
            emptyItem={{
              title: '',
              description: '',
            }}
            addLabel="Add project"
            onChange={(projects) =>
              patch({ projects })
            }
            fields={[
              { key: 'title', label: 'Title' },
              {
                key: 'description',
                label: 'Description',
                textarea: true,
              },
            ]}
          />

          <RepeatableList
            title="Education"
            items={editable.education}
            emptyItem={{
              degree: '',
              school: '',
              year: '',
            }}
            addLabel="Add education"
            onChange={(education) =>
              patch({ education })
            }
            fields={[
              { key: 'degree', label: 'Degree' },
              { key: 'school', label: 'School' },
              { key: 'year', label: 'Year' },
            ]}
          />
        </div>

        {/* Analysis + preview */}
        <aside className="space-y-5 xl:sticky xl:top-24 xl:self-start">
          <section className="card">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 font-black">
                <Sparkles className="h-4 w-4 text-brand-600" />
                ATS readability
              </div>
              <span
                className={`badge ${
                  BAND_STYLES[analysis.band]
                }`}
              >
                {analysis.score}% ·{' '}
                {
                  RESUME_BAND_LABELS[
                    analysis.band
                  ]
                }
              </span>
            </div>

            <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
              <div
                className="h-full rounded-full bg-brand-600 transition-all"
                style={{
                  width: `${analysis.score}%`,
                }}
              />
            </div>

            <ul className="mt-4 space-y-2">
              {analysis.checks.map((check) => (
                <li
                  key={check.key}
                  className="flex items-start gap-2 text-sm"
                >
                  {check.passed ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                  ) : (
                    <Circle className="mt-0.5 h-4 w-4 shrink-0 text-slate-300" />
                  )}
                  <span
                    className={
                      check.passed
                        ? 'text-slate-500'
                        : 'font-semibold'
                    }
                  >
                    {check.label}
                    {!check.passed && (
                      <span className="mt-0.5 block text-xs font-normal text-slate-500">
                        {check.hint}
                      </span>
                    )}
                  </span>
                </li>
              ))}
            </ul>

            <p className="mt-4 flex items-start gap-1.5 text-xs text-slate-400">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              {RESUME_ANALYSIS_DISCLAIMER}
            </p>
          </section>

          <section className="card">
            <h2 className="mb-3 font-black">
              Preview
            </h2>
            <div className="rounded-2xl border bg-white p-4 text-slate-800 dark:bg-slate-950 dark:text-slate-100">
              <p className="text-lg font-black">
                {resume.fullName || 'Your name'}
              </p>
              {resume.headline && (
                <p className="text-sm text-slate-500">
                  {resume.headline}
                </p>
              )}
              <p className="mt-1 text-xs text-slate-500">
                {[
                  resume.email,
                  resume.phone,
                  resume.location,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
              {resume.summary && (
                <p className="mt-3 text-xs leading-5">
                  {resume.summary}
                </p>
              )}
              {resume.skills.length > 0 && (
                <p className="mt-3 text-xs">
                  <span className="font-bold">
                    Skills:{' '}
                  </span>
                  {resume.skills.join(' · ')}
                </p>
              )}
              {resume.experience.length > 0 && (
                <div className="mt-3">
                  <p className="text-xs font-black uppercase tracking-wide text-slate-400">
                    Experience
                  </p>
                  {resume.experience.map(
                    (entry, i) => (
                      <div
                        key={i}
                        className="mt-1"
                      >
                        <p className="text-xs font-bold">
                          {entry.role}
                          {entry.organization
                            ? ` — ${entry.organization}`
                            : ''}
                        </p>
                        <ul className="ml-4 list-disc text-xs">
                          {(
                            entry.bullets || []
                          ).map((b, bi) => (
                            <li key={bi}>{b}</li>
                          ))}
                        </ul>
                      </div>
                    )
                  )}
                </div>
              )}
            </div>
          </section>
        </aside>
      </div>
    </DashboardShell>
  )
}
