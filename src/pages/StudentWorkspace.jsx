import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Bookmark, CalendarDays, CheckCircle2, FileText, LoaderCircle, Save, Upload, UserRound } from 'lucide-react'
import toast from 'react-hot-toast'
import { DashboardShell } from '../components/Layout'
import { EmptyState, StatCard } from '../components/UI'
import { studentNav } from '../lib/dashboardNav'
import { getStudentDashboardData } from '../lib/studentDashboardApi'
import { getStudentApplications, withdrawApplication } from '../lib/applicationsApi'
import { getSavedInternships, unsaveInternship } from '../lib/savedInternshipsApi'
import { formatDate, formatMoney, formatStatus, normalizeRelation, statusClass } from '../lib/format'
import { supabase } from '../lib/supabase'
import { requireUser } from '../lib/session'
import {
  usePlatformSettings,
} from '../context/PlatformSettingsContext';

function Loading({ title }) { return <DashboardShell title={title} navItems={studentNav}><div className="card grid min-h-72 place-items-center"><LoaderCircle className="animate-spin text-brand-600"/></div></DashboardShell> }
function ErrorView({ title, error, reload }) { return <DashboardShell title={title} navItems={studentNav}><EmptyState title="Unable to load" text={error}/><div className="mt-5 text-center"><button className="btn-primary" onClick={reload}>Try again</button></div></DashboardShell> }

export function StudentDashboard(){
  const [data,setData]=useState(null),[loading,setLoading]=useState(true),[error,setError]=useState('')
  const load=()=>{setLoading(true);setError('');getStudentDashboardData().then(setData).catch((e)=>setError(e.message)).finally(()=>setLoading(false))}
  useEffect(load,[])
  if(loading)return <Loading title="Student dashboard"/>; if(error||!data)return <ErrorView title="Student dashboard" error={error} reload={load}/>
  return <DashboardShell title="Student dashboard" navItems={studentNav}>
    <section className="rounded-3xl bg-gradient-to-r from-brand-600 to-violet-600 p-7 text-white"><p className="text-sm font-bold text-indigo-100">Welcome back</p><h2 className="mt-1 text-3xl font-black">{data.profile.full_name || 'Student'}, your next opportunity is closer.</h2><div className="mt-5 h-2 overflow-hidden rounded-full bg-white/20"><div className="h-full rounded-full bg-white" style={{width:`${data.stats.profileStrength}%`}}/></div><p className="mt-2 text-sm text-indigo-100">Profile strength: {data.stats.profileStrength}%</p></section>
    <section className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4"><StatCard label="Applications" value={data.stats.applications} icon={FileText}/><StatCard label="Saved" value={data.stats.saved} icon={Bookmark}/><StatCard label="Interviews" value={data.stats.interviews} icon={CalendarDays}/><StatCard label="Selected" value={data.stats.selected} icon={CheckCircle2}/></section>
    <section className="mt-6 grid gap-6 xl:grid-cols-2"><div className="card"><div className="flex justify-between"><div><h3 className="text-xl font-black">Recent applications</h3><p className="text-sm text-slate-500">Latest status changes.</p></div><Link className="btn-secondary" to="/student/applications">View all</Link></div><div className="mt-5 space-y-3">{data.applications.length?data.applications.map((a)=>{const i=normalizeRelation(a.internships);const c=normalizeRelation(i?.companies);return <div className="flex items-center justify-between rounded-2xl border p-4" key={a.id}><div><b>{i?.title||'Internship'}</b><p className="text-sm text-slate-500">{c?.name}</p></div><span className={`badge ${statusClass(a.status)}`}>{formatStatus(a.status)}</span></div>}):<EmptyState title="No applications yet" text="Apply to an internship to start tracking progress."/>}</div></div>
    <div className="card"><div className="flex justify-between"><div><h3 className="text-xl font-black">Upcoming interviews</h3><p className="text-sm text-slate-500">Applications marked for interview.</p></div><Link className="btn-secondary" to="/student/interviews">View</Link></div><div className="mt-5 space-y-3">{data.interviews.length?data.interviews.map((a)=>{const i=normalizeRelation(a.internships);return <div className="rounded-2xl border p-4" key={a.id}><b>{i?.title}</b><p className="mt-1 text-sm text-brand-600">Interview scheduled</p></div>}):<EmptyState title="No interviews scheduled" text="Shortlisted interviews will appear here."/>}</div></div></section>
    <section className="mt-6"><div className="mb-4 flex items-center justify-between"><h3 className="text-2xl font-black">Recommended internships</h3><Link to="/internships" className="btn-secondary">Browse all</Link></div><div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{data.recommendations.slice(0,6).map((i)=>{const c=normalizeRelation(i.companies);return <div className="card" key={i.id}><p className="text-sm font-bold text-brand-600">{c?.name}</p><h4 className="mt-1 text-lg font-black">{i.title}</h4><p className="mt-2 text-sm text-slate-500">{i.location} · {i.work_mode}</p><Link className="btn-primary mt-4 w-full" to={`/internships/${i.id}`}>View details</Link></div>})}</div></section>
  </DashboardShell>
}

export function StudentApplications(){
  const {
  applicationWithdrawalEnabled,
} = usePlatformSettings();
  const [rows,setRows]=useState([]),[loading,setLoading]=useState(true),[error,setError]=useState(''),[busy,setBusy]=useState(null)
  const load=()=>{setLoading(true);setError('');getStudentApplications().then(setRows).catch((e)=>setError(e.message)).finally(()=>setLoading(false))};useEffect(load,[])
  if (!applicationWithdrawalEnabled) {
  toast.error(
    'Application withdrawal is currently disabled.'
  );

  return;
}
{[
  'applied',
  'under_review',
  'shortlisted',
].includes(row.status) ? (
  applicationWithdrawalEnabled ? (
    <button
      type="button"
      disabled={
        busy === row.id
      }
      onClick={() =>
        withdraw(row)
      }
      className="btn-secondary"
    >
      {busy === row.id
        ? 'Withdrawing…'
        : 'Withdraw'}
    </button>
  ) : (
    <span className="text-sm font-semibold text-amber-600">
      Withdrawals disabled
    </span>
  )
) : (
  <span className="text-sm text-slate-500">
    No action
  </span>
)}
  if(loading)return <Loading title="My applications"/>;if(error)return <ErrorView title="My applications" error={error} reload={load}/>
  return <DashboardShell title="My applications" navItems={studentNav}>{rows.length?<div className="card overflow-x-auto"><table className="w-full min-w-[850px] text-left"><thead><tr className="text-sm text-slate-500"><th className="pb-4">Internship</th><th>Company</th><th>Status</th><th>Applied</th><th>Action</th></tr></thead><tbody>{rows.map((row)=>{const i=normalizeRelation(row.internships);const c=normalizeRelation(i?.companies);return <tr key={row.id} className="border-t"><td className="py-4"><Link className="font-bold hover:text-brand-600" to={`/internships/${i?.id}`}>{i?.title||'Internship'}</Link></td><td>{c?.name||'—'}</td><td><span className={`badge ${statusClass(row.status)}`}>{formatStatus(row.status)}</span></td><td>{formatDate(row.created_at)}</td><td>{['applied','under_review','shortlisted','interview_scheduled'].includes(row.status)?<button disabled={busy===row.id} onClick={()=>withdraw(row)} className="btn-secondary">{busy===row.id?'Withdrawing…':'Withdraw'}</button>:<span className="text-sm text-slate-500">No action</span>}</td></tr>})}</tbody></table></div>:<EmptyState title="No applications" text="Your submitted applications will appear here." action={<Link to="/internships" className="btn-primary">Find internships</Link>}/>}</DashboardShell>
}

export function SavedInternships(){
  const [rows,setRows]=useState([]),[loading,setLoading]=useState(true),[error,setError]=useState('')
  const load=()=>{setLoading(true);setError('');getSavedInternships().then(setRows).catch((e)=>setError(e.message)).finally(()=>setLoading(false))};useEffect(load,[])
  async function remove(id){try{await unsaveInternship(id);setRows((x)=>x.filter((r)=>r.id!==id));toast.success('Removed from saved internships.')}catch(e){toast.error(e.message)}}
  if(loading)return <Loading title="Saved internships"/>;if(error)return <ErrorView title="Saved internships" error={error} reload={load}/>
  return <DashboardShell title="Saved internships" navItems={studentNav}>{rows.length?<div className="grid gap-5 md:grid-cols-2">{rows.map((i)=>{const c=normalizeRelation(i.companies);return <div className="card" key={i.id}><p className="text-sm font-bold text-brand-600">{c?.name}</p><h3 className="mt-1 text-xl font-black">{i.title}</h3><p className="mt-2 text-sm text-slate-500">{i.location} · {i.work_mode}</p><p className="mt-3 font-bold">{formatMoney(i.stipend_min,i.stipend_max,i.currency,i.stipend_period,i.compensation_type)}</p><div className="mt-4 flex gap-2"><Link className="btn-primary flex-1" to={`/internships/${i.id}`}>View</Link><button className="btn-secondary" onClick={()=>remove(i.id)}>Remove</button></div></div>})}</div>:<EmptyState title="No saved internships" text="Bookmark roles to build a focused shortlist." action={<Link to="/internships" className="btn-primary">Browse internships</Link>}/>}</DashboardShell>
}

export function StudentInterviews(){
  const [rows,setRows]=useState([]),[loading,setLoading]=useState(true),[error,setError]=useState('');const load=()=>{setLoading(true);getStudentApplications().then((all)=>setRows(all.filter((a)=>a.status==='interview_scheduled'))).catch((e)=>setError(e.message)).finally(()=>setLoading(false))};useEffect(load,[])
  if(loading)return <Loading title="Interviews"/>;if(error)return <ErrorView title="Interviews" error={error} reload={load}/>
  return <DashboardShell title="Interviews" navItems={studentNav}>{rows.length?<div className="grid gap-4 md:grid-cols-2">{rows.map((a)=>{const i=normalizeRelation(a.internships);const c=normalizeRelation(i?.companies);return <div className="card" key={a.id}><span className="badge bg-indigo-100 text-indigo-700">Interview scheduled</span><h3 className="mt-3 text-xl font-black">{i?.title}</h3><p className="mt-1 text-slate-500">{c?.name}</p><p className="mt-4 text-sm">The employer will share schedule details through your registered email.</p></div>})}</div>:<EmptyState title="No interviews scheduled" text="Interview invitations will appear after an employer updates your application."/>}</DashboardShell>
}

export function StudentSettings(){
  const [form,setForm]=useState({fullName:'',phone:'',bio:'',linkedinUrl:'',githubUrl:'',portfolioUrl:''}),[resume,setResume]=useState(null),[loading,setLoading]=useState(true),[saving,setSaving]=useState(false)
  useEffect(()=>{(async()=>{try{const {user,profile}=await requireUser('student');const {data,error}=await supabase.from('student_profiles').select('*').eq('user_id',user.id).maybeSingle();if(error)throw error;setForm({fullName:profile.full_name||'',phone:profile.phone||'',bio:data?.bio||'',linkedinUrl:data?.linkedin_url||'',githubUrl:data?.github_url||'',portfolioUrl:data?.portfolio_url||''})}catch(e){toast.error(e.message)}finally{setLoading(false)}})()},[])
  const change=(e)=>setForm((f)=>({...f,[e.target.name]:e.target.value}))
  async function save(e){e.preventDefault();try{setSaving(true);const {user}=await requireUser('student');let resumePath=null;if(resume){resumePath=`${user.id}/${Date.now()}-${resume.name.replace(/[^a-zA-Z0-9._-]/g,'_')}`;const upload=await supabase.storage.from('resumes').upload(resumePath,resume,{upsert:true});if(upload.error)throw upload.error}const profileResult=await supabase.from('profiles').update({full_name:form.fullName.trim(),phone:form.phone.trim(),updated_at:new Date().toISOString()}).eq('id',user.id);if(profileResult.error)throw profileResult.error;const details={user_id:user.id,bio:form.bio.trim(),linkedin_url:form.linkedinUrl.trim()||null,github_url:form.githubUrl.trim()||null,portfolio_url:form.portfolioUrl.trim()||null,updated_at:new Date().toISOString()};if(resumePath)details.primary_resume_path=resumePath;const result=await supabase.from('student_profiles').upsert(details,{onConflict:'user_id'});if(result.error)throw result.error;toast.success('Profile updated.')}catch(e){toast.error(e.message)}finally{setSaving(false)}}
  if(loading)return <Loading title="Settings"/>
  return <DashboardShell title="Settings" navItems={studentNav}><form onSubmit={save} className="card max-w-3xl space-y-4"><div className="flex items-center gap-3"><UserRound className="text-brand-600"/><div><h2 className="text-xl font-black">Profile settings</h2><p className="text-sm text-slate-500">Keep your contact details and resume current.</p></div></div><div className="grid gap-4 sm:grid-cols-2"><input required name="fullName" value={form.fullName} onChange={change} className="input" placeholder="Full name"/><input name="phone" value={form.phone} onChange={change} className="input" placeholder="Phone"/><input name="linkedinUrl" value={form.linkedinUrl} onChange={change} className="input" placeholder="LinkedIn URL"/><input name="githubUrl" value={form.githubUrl} onChange={change} className="input" placeholder="GitHub URL"/><input name="portfolioUrl" value={form.portfolioUrl} onChange={change} className="input sm:col-span-2" placeholder="Portfolio URL"/><textarea name="bio" value={form.bio} onChange={change} className="input min-h-32 sm:col-span-2" placeholder="Professional bio"/><label className="sm:col-span-2"><span className="mb-2 block text-sm font-bold">Resume (PDF)</span><input type="file" accept="application/pdf" onChange={(e)=>setResume(e.target.files?.[0]||null)} className="input"/></label></div><button disabled={saving} className="btn-primary"><Save size={18}/>{saving?'Saving…':'Save settings'}</button></form></DashboardShell>
}

export function StudentNotifications(){return <DashboardShell title="Notifications" navItems={studentNav}><div className="card"><h2 className="text-xl font-black">Notification center</h2><p className="mt-2 text-slate-500">Application status updates, interview alerts, and platform announcements appear here. Email notifications are sent by Supabase authentication and your production email provider.</p></div></DashboardShell>}
export function StudentBilling(){return <DashboardShell title="Billing" navItems={studentNav}><div className="grid gap-5 lg:grid-cols-2"><div className="card"><h2 className="text-xl font-black">Current plan</h2><p className="mt-2 text-slate-500">Free Student plan</p><Link to="/pricing" className="btn-primary mt-5">View upgrade options</Link></div><div className="card"><h2 className="text-xl font-black">Payments</h2><p className="mt-2 text-slate-500">The included checkout is a UI demo. Connect a server-side payment gateway before accepting live payments.</p></div></div></DashboardShell>}
