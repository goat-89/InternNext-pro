import { motion } from 'framer-motion'
import { ArrowRight, Search, ShieldCheck, Sparkles, Users, Building2, BadgeCheck, Mail, MapPin, Phone, MessageCircle } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import {
  useEffect,
  useMemo,
  useState,
} from 'react'
import toast from 'react-hot-toast'
import { Section, StatCard, Accordion } from '../components/UI'
import InternshipCard from '../components/InternshipCard'
import {
  testimonials,
  faqs,
} from '../data/mockData'
import {
  getPublicInternships,
} from '../lib/internshipsApi'
function prepareHomeInternship(record) {
  const companyName =
    record.companies?.name ||
    'Company not available'

  const workMode =
    String(
      record.work_mode || ''
    ).toLowerCase()

  const normalizedMode =
    workMode === 'remote'
      ? 'Remote'
      : workMode === 'hybrid'
        ? 'Hybrid'
        : workMode === 'onsite'
          ? 'Onsite'
          : 'Not specified'

  return {
    ...record,

    company: companyName,

    logo:
      companyName
        .slice(0, 2)
        .toUpperCase() || 'IN',

    mode: normalizedMode,

    duration: record.duration_months
      ? `${record.duration_months} months`
      : 'Not specified',

    stipend: Number(
      record.stipend_min || 0
    ),

    skills: Array.isArray(
      record.skills_required
    )
      ? record.skills_required
      : [],

    posted: record.published_at
      ? new Date(
          record.published_at
        ).toLocaleDateString()
      : 'Recently',
  }
}
export function Home() {
  const navigate = useNavigate()

  const [query, setQuery] =
    useState('')

  const [
    internships,
    setInternships,
  ] = useState([])

  const [loading, setLoading] =
    useState(true)

  const [error, setError] =
    useState('')

  useEffect(() => {
    let active = true

    async function loadHomepage() {
      try {
        setLoading(true)
        setError('')

        const records =
          await getPublicInternships()

        if (!active) return

        setInternships(
          records.map(
            prepareHomeInternship
          )
        )
      } catch (loadError) {
        console.error(
          'Homepage internships failed:',
          loadError
        )

        if (!active) return

        setError(
          loadError?.message ||
            'Unable to load internships.'
        )
      } finally {
        if (active) {
          setLoading(false)
        }
      }
    }

    loadHomepage()

    return () => {
      active = false
    }
  }, [])

  const categories = useMemo(() => {
    return [
      ...new Set(
        internships
          .map(
            (internship) =>
              internship.category
          )
          .filter(Boolean)
      ),
    ]
      .sort()
      .slice(0, 15)
  }, [internships])

  const featuredInternships =
    useMemo(() => {
      const featured =
        internships.filter(
          (internship) =>
            internship.featured
        )

      if (featured.length > 0) {
        return featured.slice(0, 6)
      }

      return internships.slice(0, 6)
    }, [internships])

  const companyCount = useMemo(() => {
    return new Set(
      internships
        .map(
          (internship) =>
            internship.companies?.id
        )
        .filter(Boolean)
    ).size
  }, [internships])

  function handleSearch(event) {
    event?.preventDefault()

    navigate(
      `/internships?q=${encodeURIComponent(
        query.trim()
      )}`
    )
  }

  return (
    <>
      <section className="overflow-hidden bg-gradient-to-br from-brand-50 via-white to-cyan-50 py-20 dark:from-slate-950 dark:via-slate-950 dark:to-brand-950">
        <div className="container-app grid items-center gap-12 lg:grid-cols-2">
          <motion.div
            initial={{
              opacity: 0,
              y: 20,
            }}
            animate={{
              opacity: 1,
              y: 0,
            }}
          >
            <span className="badge bg-brand-100 text-brand-700">
              Verified internships. Smarter hiring.
            </span>

            <h1 className="mt-6 text-5xl font-black leading-tight tracking-tight sm:text-6xl">
              Launch your career with opportunities that{' '}
              <span className="text-brand-600">
                actually fit.
              </span>
            </h1>

            <p className="mt-6 max-w-2xl text-lg text-slate-600 dark:text-slate-300">
              Discover curated internships, receive skill-based recommendations, manage applications, and grow with premium career support.
            </p>

            <form
              onSubmit={handleSearch}
              className="mt-8 flex flex-col gap-3 rounded-3xl border bg-white p-3 shadow-soft sm:flex-row dark:bg-slate-900"
            >
              <div className="flex flex-1 items-center gap-3 px-3">
                <Search className="text-slate-400" />

                <input
                  value={query}
                  onChange={(event) =>
                    setQuery(
                      event.target.value
                    )
                  }
                  className="w-full bg-transparent py-3 outline-none"
                  placeholder="Role, skill, company, or location"
                />
              </div>

              <button
                type="submit"
                className="btn-primary"
              >
                Search internships
                <ArrowRight size={17} />
              </button>
            </form>

            <div className="mt-6 flex flex-wrap gap-4 text-sm text-slate-500">
              <span className="flex items-center gap-2">
                <ShieldCheck
                  size={17}
                  className="text-emerald-600"
                />
                Moderated listings
              </span>

              <span className="flex items-center gap-2">
                <Sparkles
                  size={17}
                  className="text-amber-500"
                />
                Personalized matches
              </span>

              <span className="flex items-center gap-2">
                <Users
                  size={17}
                  className="text-brand-600"
                />
                Student-first experience
              </span>
            </div>
          </motion.div>

          <motion.div
            initial={{
              opacity: 0,
              scale: 0.96,
            }}
            animate={{
              opacity: 1,
              scale: 1,
            }}
            className="relative"
          >
            <div className="card relative overflow-hidden p-8">
              <div className="absolute -right-12 -top-12 h-40 w-40 rounded-full bg-brand-200 blur-3xl dark:bg-brand-900" />

              <p className="text-sm font-bold text-brand-600">
                Today on InternNext
              </p>

              <div className="mt-5 grid grid-cols-2 gap-4">
                <StatCard
                  label="Active internships"
                  value={
                    loading
                      ? '...'
                      : String(
                          internships.length
                        )
                  }
                  icon={BadgeCheck}
                />

                <StatCard
                  label="Hiring companies"
                  value={
                    loading
                      ? '...'
                      : String(companyCount)
                  }
                  icon={Building2}
                />

                <StatCard
                  label="Verified listings"
                  value={
                    loading
                      ? '...'
                      : String(
                          internships.length
                        )
                  }
                  icon={ShieldCheck}
                />

                <StatCard
                  label="Career categories"
                  value={
                    loading
                      ? '...'
                      : String(
                          categories.length
                        )
                  }
                  icon={Sparkles}
                />
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      <Section
        eyebrow="Explore"
        title="Popular career categories"
        description="Browse fast-growing fields and find opportunities aligned with your skills."
      >
        {loading ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {Array.from({
              length: 10,
            }).map((_, index) => (
              <div
                key={index}
                className="card h-16 animate-pulse bg-slate-100 dark:bg-slate-900"
              />
            ))}
          </div>
        ) : categories.length > 0 ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {categories.map(
              (category) => (
                <Link
                  to={`/internships?category=${encodeURIComponent(
                    category
                  )}`}
                  className="card p-4 font-bold transition hover:-translate-y-1 hover:border-brand-300 hover:text-brand-600"
                  key={category}
                >
                  {category}
                </Link>
              )
            )}
          </div>
        ) : (
          <p className="text-slate-500">
            Categories will appear when approved internships are published.
          </p>
        )}
      </Section>

      <Section
        eyebrow="Featured opportunities"
        title="Internships worth applying for"
        className="bg-white dark:bg-slate-900/30"
      >
        {loading ? (
          <div className="grid gap-6 lg:grid-cols-3">
            {Array.from({
              length: 6,
            }).map((_, index) => (
              <div
                key={index}
                className="card h-72 animate-pulse bg-slate-100 dark:bg-slate-900"
              />
            ))}
          </div>
        ) : error ? (
          <div className="card text-center">
            <p className="font-bold">
              Unable to load internships
            </p>

            <p className="mt-2 text-sm text-slate-500">
              {error}
            </p>
          </div>
        ) : featuredInternships.length > 0 ? (
          <div className="grid gap-6 lg:grid-cols-3">
            {featuredInternships.map(
              (internship) => (
                <InternshipCard
                  item={internship}
                  key={internship.id}
                />
              )
            )}
          </div>
        ) : (
          <div className="card text-center">
            <p className="font-bold">
              No internships available yet
            </p>

            <p className="mt-2 text-sm text-slate-500">
              Approved opportunities will appear here.
            </p>
          </div>
        )}

        <div className="mt-8 text-center">
          <Link
            to="/internships"
            className="btn-primary"
          >
            Browse all internships
          </Link>
        </div>
      </Section>

      <Section
        eyebrow="Why InternNext"
        title="One platform for students and employers"
      >
        <div className="grid gap-6 md:grid-cols-3">
          {[
            [
              'For students',
              'Search, save, apply, track, and prepare for interviews from one dashboard.',
            ],
            [
              'For employers',
              'Post roles, manage candidates, schedule interviews, and measure listing performance.',
            ],
            [
              'For institutions',
              'Support campus hiring and provide students with structured career opportunities.',
            ],
          ].map(
            ([title, description]) => (
              <div
                className="card"
                key={title}
              >
                <h3 className="text-xl font-black">
                  {title}
                </h3>

                <p className="mt-3 text-slate-600 dark:text-slate-300">
                  {description}
                </p>
              </div>
            )
          )}
        </div>
      </Section>

      <Section
        eyebrow="Success stories"
        title="Trusted by ambitious people"
      >
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {testimonials.map(
            ([name, role, text]) => (
              <blockquote
                className="card"
                key={name}
              >
                <p className="text-lg">
                  “{text}”
                </p>

                <footer className="mt-5">
                  <b>{name}</b>

                  <p className="text-sm text-slate-500">
                    {role}
                  </p>
                </footer>
              </blockquote>
            )
          )}
        </div>
      </Section>

      <Section
        eyebrow="Help"
        title="Frequently asked questions"
      >
        <Accordion items={faqs} />
      </Section>

      <section className="py-16">
        <div className="container-app">
          <div className="rounded-[2rem] bg-slate-950 p-8 text-white sm:p-12">
            <div className="grid items-center gap-8 lg:grid-cols-2">
              <div>
                <h2 className="text-3xl font-black">
                  Build your next career move today.
                </h2>

                <p className="mt-3 text-slate-300">
                  Create a profile, receive tailored recommendations, and start applying.
                </p>
              </div>

              <div className="flex flex-wrap gap-3 lg:justify-end">
                <Link
                  to="/signup/student"
                  className="btn bg-white text-slate-950"
                >
                  Create account
                </Link>

                <Link
                  to="/signup/employer"
                  className="btn border border-white/20 text-white"
                >
                  Hire interns
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  )
}
export function About(){return <Section eyebrow="About InternNext" title="We make early-career hiring more transparent"><div className="grid gap-8 lg:grid-cols-2"><div className="card"><h3 className="text-2xl font-black">Our mission</h3><p className="mt-4 text-slate-600 dark:text-slate-300">InternNext connects ambitious students with credible companies through transparent listings, skill-based discovery, and structured hiring workflows.</p></div><div className="card"><h3 className="text-2xl font-black">Our vision</h3><p className="mt-4 text-slate-600 dark:text-slate-300">A future where every student can access meaningful work experience and every growing company can discover emerging talent efficiently.</p></div></div></Section>}
export function Services(){return <Section eyebrow="Services" title="Career and hiring solutions that create outcomes"><div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">{['Internship marketplace','ATS resume review','Mock interview support','Career mentorship','Featured employer listings','Campus hiring solutions'].map(x=><div className="card" key={x}><h3 className="text-xl font-black">{x}</h3><p className="mt-3 text-slate-500">Structured service delivery, clear tracking, and professional support designed for measurable progress.</p></div>)}</div></Section>}
export function Blog(){return <Section eyebrow="Resources" title="Practical career guidance"><div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">{['How to build an ATS-friendly resume','A roadmap to your first data internship','How recruiters review internship applications','Java backend interview preparation','Portfolio projects that demonstrate impact','How to follow up after an interview'].map((x,i)=><article className="card" key={x}><span className="badge bg-brand-50 text-brand-700">Career guide</span><h3 className="mt-4 text-xl font-black">{x}</h3><p className="mt-3 text-slate-500">Actionable guidance written for students preparing for competitive internship opportunities.</p><button className="mt-5 font-bold text-brand-600">Read article →</button></article>)}</div></Section>}
export function Help(){return <Section eyebrow="Help center" title="How can we help?"><div className="mb-8"><input className="input" placeholder="Search help articles"/></div><Accordion items={faqs}/></Section>}
export function Contact(){const[loading,setLoading]=useState(false);const submit=e=>{e.preventDefault();setLoading(true);setTimeout(()=>{setLoading(false);e.currentTarget.reset();toast.success('Your inquiry has been submitted')},700)};return <Section eyebrow="Contact" title="Talk to our team" description="Choose the right inquiry type and our support team will respond with the next steps."><div className="grid gap-8 lg:grid-cols-3"><form onSubmit={submit} className="card space-y-4 lg:col-span-2"><div className="grid gap-4 sm:grid-cols-2"><input required className="input" placeholder="Full name"/><input required type="email" className="input" placeholder="Email address"/><input className="input" placeholder="Phone number"/><select className="input"><option>Student support</option><option>Employer inquiry</option><option>Payment support</option><option>Partnership</option></select></div><input required className="input" placeholder="Subject"/><textarea required className="input min-h-36" placeholder="Tell us how we can help"/><button disabled={loading} className="btn-primary">{loading?'Submitting...':'Submit inquiry'}</button></form><div className="space-y-4"><div className="card"><Mail/><h3 className="mt-3 font-bold">Email support</h3><p className="text-sm text-slate-500">support@internnext.in</p></div><div className="card"><Phone/><h3 className="mt-3 font-bold">Business support</h3><p className="text-sm text-slate-500">+91 98765 43210</p></div><div className="card"><MapPin/><h3 className="mt-3 font-bold">Office</h3><p className="text-sm text-slate-500">Pune, Maharashtra, India</p></div><button className="btn-primary w-full"><MessageCircle size={18}/>Chat on WhatsApp</button></div></div></Section>}
export function Legal({type}){return <Section eyebrow="Legal" title={type}><div className="card prose max-w-none dark:prose-invert"><p>This policy describes how InternNext manages platform access, user responsibilities, data handling, service payments, and dispute resolution. Production deployment should use a legal review tailored to the operating entity and jurisdiction.</p><h3>Information and platform use</h3><p>Users must provide accurate information and use the platform only for legitimate internship and hiring activities.</p><h3>Privacy and security</h3><p>Personal data should be processed only for clearly disclosed purposes and protected using access controls, encryption, audit logs, and retention limits.</p></div></Section>}
export function NotFound(){return <div className="container-app grid min-h-[70vh] place-items-center text-center"><div><p className="text-8xl font-black text-brand-600">404</p><h1 className="mt-4 text-3xl font-black">This page took a career break.</h1><p className="mt-3 text-slate-500">Return home or continue searching for internships.</p><div className="mt-6 flex justify-center gap-3"><Link className="btn-primary" to="/">Back home</Link><Link className="btn-secondary" to="/internships">Search internships</Link></div></div></div>}
