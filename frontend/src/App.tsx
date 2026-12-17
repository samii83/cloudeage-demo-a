import { useEffect, useMemo, useState } from 'react'
import Editor from 'react-simple-code-editor'
import Prism from 'prismjs'
import 'prismjs/components/prism-python'
import {
  Activity, ArrowLeft, ArrowRight, ArrowUpRight, BadgeCheck, Bell,
  Braces, Check, CheckCircle2, ChevronDown, ChevronRight, CircleHelp, Clock3,
  Cloud, Code2, FileCode2, FileJson2, FileText, FlaskConical, Gauge, KeyRound,
  LayoutDashboard, LockKeyhole, Menu, Plus, Search, Settings, ShieldCheck,
  Sparkles, Upload, X,
} from 'lucide-react'

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000').replace(/\/+$/, '')
const API = `${API_BASE_URL}/api`
const NAV = ['Dashboard', 'Integrations', 'Create Integration', 'Activity Logs', 'Settings']

type Endpoint = {
  path: string; method: string; operation_id?: string; summary?: string
  parameters: Array<Record<string, any>>; request_body?: Record<string, any> | null
  responses: Record<string, any>
}
type Analysis = {
  title: string; version: string; base_url?: string | null
  endpoints: Endpoint[]; authentication: Array<Record<string, any>>
  schemas: Record<string, any>
}
type Integration = { name: string; title: string; status: 'Approved' | 'Pending'; date: string; code?: string }
type ActivityItem = { label: string; detail: string; time: string; kind: string }

const starterIntegrations: Integration[] = [
  { name: 'Slack Workspace', title: 'Slack API', status: 'Approved', date: 'Today' },
  { name: 'Workday HR', title: 'Workday API', status: 'Pending', date: 'Yesterday' },
  { name: 'Salesforce CRM', title: 'Salesforce REST API', status: 'Approved', date: 'Jun 12, 2025' },
]

function readStorage<T>(key: string, fallback: T): T {
  try { const saved = localStorage.getItem(key); return saved ? JSON.parse(saved) as T : fallback }
  catch { return fallback }
}

function App() {
  const [page, setPage] = useState('Dashboard')
  const [mobileNav, setMobileNav] = useState(false)
  const [apiOnline, setApiOnline] = useState(false)
  const [integrations, setIntegrations] = useState<Integration[]>(() => readStorage('ce-integrations', starterIntegrations))
  const [activity, setActivity] = useState<ActivityItem[]>(() => readStorage('ce-activity', [
    { label: 'Integration approved', detail: 'Slack Workspace was approved for deployment', time: '10 min ago', kind: 'approved' },
    { label: 'Code generated', detail: 'Workday HR API client generated', time: '1 hour ago', kind: 'code' },
    { label: 'API analyzed', detail: 'Salesforce REST API specification analyzed', time: 'Yesterday', kind: 'analyzed' },
  ]))
  const [name, setName] = useState('')
  const [specText, setSpecText] = useState('')
  const [analysis, setAnalysis] = useState<Analysis | null>(null)
  const [code, setCode] = useState('')
  const [validation, setValidation] = useState<any>(null)
  const [loading, setLoading] = useState<'analyze' | 'generate' | 'validate' | ''>('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [step, setStep] = useState(0)
  const [fileName, setFileName] = useState('')
  const [search, setSearch] = useState('')

  useEffect(() => { localStorage.setItem('ce-integrations', JSON.stringify(integrations)) }, [integrations])
  useEffect(() => { localStorage.setItem('ce-activity', JSON.stringify(activity)) }, [activity])
  useEffect(() => {
    fetch(`${API}/health`).then(r => setApiOnline(r.ok)).catch(() => setApiOnline(false))
  }, [])

  const addActivity = (item: ActivityItem) => setActivity(current => [item, ...current].slice(0, 12))
  const navigate = (target: string) => {
    setPage(target)
    setMobileNav(false)
    setError('')
    if (target === 'Create Integration') setStep(0)
  }
  const request = async (path: string, body: unknown) => {
    const response = await fetch(`${API}${path}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    })
    const data = await response.json().catch(() => ({}))
    if (!response.ok) throw new Error(data.detail || `Request failed (${response.status})`)
    return data
  }

  const loadSample = async () => {
    try {
      const response = await fetch('/sample-openapi.yaml')
      if (!response.ok) throw new Error('Could not load the sample API specification.')
      setSpecText(await response.text())
      setName(current => current || 'Northstar Commerce')
      setFileName('sample-openapi.yaml')
      setError('')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load the sample API specification.')
    }
  }
  const loadFile = async (file?: File) => {
    if (!file) return
    if (!/\.(json|ya?ml)$/i.test(file.name)) { setError('Choose an OpenAPI .json, .yaml, or .yml file.'); return }
    setSpecText(await file.text())
    setFileName(file.name)
    setError('')
  }
  const analyze = async () => {
    if (!name.trim()) { setError('Enter an integration name to continue.'); return }
    if (!specText.trim()) { setError('Upload a specification or paste one into the editor.'); return }
    setLoading('analyze'); setError(''); setAnalysis(null); setCode(''); setValidation(null)
    try {
      const result = await request('/analyze', { specification: specText })
      setAnalysis(result); setStep(1); setPage('Create Integration')
      addActivity({ label: 'API analyzed', detail: `${result.title} specification analyzed`, time: 'Just now', kind: 'analyzed' })
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not analyze the API specification.') }
    finally { setLoading('') }
  }
  const generate = async () => {
    if (!analysis) return
    setLoading('generate'); setError('')
    try {
      const result = await request('/generate', { integration_name: name.trim(), analysis })
      setCode(result.code); setValidation(null); setStep(2)
      addActivity({ label: 'Code generated', detail: `${name} Python client generated`, time: 'Just now', kind: 'code' })
    } catch (e) { setError(e instanceof Error ? e.message : 'Code generation failed.') }
    finally { setLoading('') }
  }
  const validate = async () => {
    setLoading('validate'); setError('')
    try { setValidation(await request('/validate', { code })); setStep(3) }
    catch (e) { setError(e instanceof Error ? e.message : 'Validation failed.') }
    finally { setLoading('') }
  }
  const approve = () => {
    const record = { name: name.trim(), title: analysis?.title || name.trim(), status: 'Approved' as const, date: 'Just now', code }
    setIntegrations(current => [record, ...current.filter(item => item.name !== record.name)])
    addActivity({ label: 'Deployment approved', detail: `${record.name} approved for deployment`, time: 'Just now', kind: 'approved' })
    setNotice(`${record.name} approved. This is a simulated approval; no production deployment occurred.`)
    setPage('Integrations')
  }

  const total = integrations.length
  const approved = integrations.filter(item => item.status === 'Approved').length
  const pending = integrations.filter(item => item.status === 'Pending').length
  const pageTitle = page === 'Create Integration' ? 'Create Integration' : page

  return (
    <div className="min-h-screen bg-[#f6f8fc] text-[#17233c]">
      {mobileNav && <button className="fixed inset-0 z-30 bg-slate-950/40 lg:hidden" aria-label="Close navigation" onClick={() => setMobileNav(false)} />}
      <aside className={`fixed inset-y-0 left-0 z-40 flex w-[248px] flex-col bg-[#101a35] text-white transition-transform lg:translate-x-0 ${mobileNav ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="flex h-[76px] items-center gap-3 border-b border-white/10 px-6">
          <div className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-blue-400 to-violet-500"><Cloud size={21} /></div>
          <div><p className="text-[13px] font-semibold leading-4">CloudEagle</p><p className="mt-1 text-[10px] tracking-wide text-slate-400">AI INTEGRATION STUDIO</p></div>
          <button className="ml-auto text-slate-400 lg:hidden" onClick={() => setMobileNav(false)}><X size={18} /></button>
        </div>
        <div className="px-4 pt-7">
          <p className="mb-3 px-3 text-[10px] font-semibold uppercase tracking-[.15em] text-slate-500">Workspace</p>
          <nav className="space-y-1">
            {NAV.map((item, index) => {
              const Icon = [LayoutDashboard, Braces, Plus, Activity, Settings][index]
              const active = page === item || (item === 'Create Integration' && page === 'Create Integration')
              return <button key={item} onClick={() => navigate(item)} className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[13px] transition ${active ? 'bg-[#26365d] font-medium text-white' : 'text-slate-400 hover:bg-white/5 hover:text-white'}`}>
                <Icon size={17} strokeWidth={1.8} /><span>{item}</span>
                {item === 'Integrations' && <span className="ml-auto rounded-md bg-white/10 px-2 py-0.5 text-[10px] text-slate-300">{total}</span>}
              </button>
            })}
          </nav>
        </div>
        <div className="mt-auto p-4">
          <div className="rounded-xl border border-white/10 bg-white/[.04] p-4">
            <div className="mb-3 flex items-center gap-2 text-[12px] font-medium"><Sparkles size={15} className="text-violet-300" />Build with AI</div>
            <p className="mb-3 text-[11px] leading-5 text-slate-400">Turn any API spec into a production-ready integration.</p>
            <button onClick={() => navigate('Create Integration')} className="w-full rounded-lg bg-white/10 py-2 text-[11px] font-medium text-white hover:bg-white/15">Create integration <ArrowRight size={13} className="ml-1 inline" /></button>
          </div>
          <div className="mt-4 flex items-center gap-2 px-2 text-[10px] text-slate-500"><span className={`h-1.5 w-1.5 rounded-full ${apiOnline ? 'bg-emerald-400' : 'bg-amber-400'}`} /> API {apiOnline ? 'connected' : 'not connected'}</div>
        </div>
      </aside>

      <main className="min-h-screen lg:ml-[248px]">
        <header className="sticky top-0 z-20 flex h-[76px] items-center justify-between border-b border-[#e8ecf3] bg-white/90 px-5 backdrop-blur md:px-9">
          <div className="flex items-center gap-3">
            <button className="text-slate-500 lg:hidden" onClick={() => setMobileNav(true)} aria-label="Open navigation"><Menu size={21} /></button>
            <div className="hidden items-center gap-2 text-xs text-slate-400 sm:flex"><span>Workspace</span><ChevronRight size={13} /><span className="font-medium text-slate-700">{pageTitle}</span></div>
            <h1 className="text-sm font-semibold sm:hidden">{pageTitle}</h1>
          </div>
          <div className="flex items-center gap-3 md:gap-5">
            <div className="hidden items-center gap-2 rounded-full bg-[#f4f6fa] px-3 py-2 text-[11px] text-slate-600 sm:flex"><span className={`h-1.5 w-1.5 rounded-full ${apiOnline ? 'bg-emerald-500' : 'bg-amber-500'}`} />{apiOnline ? 'Backend connected' : 'Backend offline'}</div>
            <button className="relative text-slate-400 hover:text-slate-700" aria-label="Notifications"><Bell size={18} /><span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full border border-white bg-blue-500" /></button>
            <div className="grid h-8 w-8 place-items-center rounded-full bg-[#e8eaff] text-[11px] font-semibold text-[#4c59b5]">JD</div>
            <span className="hidden text-[12px] font-medium text-slate-700 md:block">Jordan Davis</span>
            <ChevronDown size={14} className="hidden text-slate-400 md:block" />
          </div>
        </header>

        <div className="mx-auto max-w-[1440px] px-5 py-7 md:px-9 md:py-9">
          {error && <div className="mb-5 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"><CircleHelp size={17} className="mt-0.5 shrink-0" /><span>{error}</span><button className="ml-auto" onClick={() => setError('')} aria-label="Dismiss error"><X size={15} /></button></div>}
          {notice && <div className="mb-5 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"><CheckCircle2 size={17} className="mt-0.5 shrink-0" /><span>{notice}</span><button className="ml-auto" onClick={() => setNotice('')} aria-label="Dismiss message"><X size={15} /></button></div>}

          {page === 'Dashboard' && <Dashboard
            total={total} approved={approved} pending={pending} apiOnline={apiOnline} integrations={integrations} activity={activity}
            onCreate={() => navigate('Create Integration')} onBrowse={() => navigate('Integrations')} />}
          {page === 'Create Integration' && <CreateFlow
            name={name} setName={setName} specText={specText} setSpecText={setSpecText}
            analysis={analysis} code={code} setCode={setCode} validation={validation}
            loading={loading} step={step} fileName={fileName} loadFile={loadFile}
            loadSample={loadSample} analyze={analyze} generate={generate} validate={validate}
            approve={approve} setStep={setStep} />}
          {page === 'Integrations' && <Integrations integrations={integrations} search={search} setSearch={setSearch} onCreate={() => navigate('Create Integration')} />}
          {page === 'Activity Logs' && <ActivityPage activity={activity} />}
          {page === 'Settings' && <SettingsPage apiOnline={apiOnline} />}
        </div>
      </main>
    </div>
  )
}

function Dashboard({ total, approved, pending, apiOnline, integrations, activity, onCreate, onBrowse }: {
  total: number; approved: number; pending: number; apiOnline: boolean; integrations: Integration[]; activity: ActivityItem[]
  onCreate: () => void; onBrowse: () => void
}) {
  return <div className="space-y-7">
    <div className="flex flex-col justify-between gap-5 md:flex-row md:items-end">
      <div><p className="mb-2 text-[11px] font-semibold uppercase tracking-[.12em] text-[#737e96]">Workspace overview</p><h2 className="text-[26px] font-semibold tracking-[-.03em] text-[#17233c] md:text-[30px]">Good morning, Jordan <span className="text-2xl">✦</span></h2><p className="mt-2 text-[13px] text-slate-500">Here's what's happening with your integrations today.</p></div>
      <button onClick={onCreate} className="flex items-center justify-center gap-2 rounded-lg bg-[#4355d8] px-4 py-2.5 text-[12px] font-semibold text-white shadow-sm shadow-blue-200 transition hover:bg-[#3547c7]"><Plus size={16} />Create integration</button>
    </div>
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <Metric title="Total integrations" value={total.toString()} caption="+2 this month" icon={Braces} tint="blue" trend="up" />
      <Metric title="Successful" value={approved.toString()} caption="Ready to use" icon={CheckCircle2} tint="green" />
      <Metric title="Pending approvals" value={pending.toString()} caption={pending ? 'Needs your review' : 'All caught up'} icon={Clock3} tint="amber" />
      <Metric title="API health" value={apiOnline ? 'Online' : 'Offline'} caption={apiOnline ? 'Backend is reachable' : 'Start the local backend'} icon={Gauge} tint="violet" dot={apiOnline} />
    </div>
    <section className="overflow-hidden rounded-2xl bg-gradient-to-r from-[#18264a] via-[#263a72] to-[#484bb2] p-6 text-white shadow-sm md:flex md:items-center md:justify-between md:p-8">
      <div className="max-w-[550px]"><div className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-2.5 py-1 text-[10px] font-medium text-blue-100"><Sparkles size={12} /> AI-POWERED INTEGRATIONS</div><h3 className="text-xl font-semibold tracking-tight md:text-2xl">Connect your stack, faster.</h3><p className="mt-2 max-w-[490px] text-[12px] leading-5 text-blue-100/80">Transform an API specification into a secure, validated integration with the help of AI.</p></div>
      <button onClick={onCreate} className="mt-5 flex shrink-0 items-center gap-2 rounded-lg bg-white px-4 py-2.5 text-[12px] font-semibold text-[#303d9f] hover:bg-blue-50 md:mt-0">Start building <ArrowRight size={15} /></button>
      <div className="pointer-events-none absolute" />
    </section>
    <div className="grid gap-5 xl:grid-cols-[1.4fr_1fr]">
      <section className="rounded-2xl border border-[#e9edf4] bg-white p-5 md:p-6">
        <div className="mb-5 flex items-center justify-between"><div><h3 className="text-[14px] font-semibold">Your integrations</h3><p className="mt-1 text-[11px] text-slate-500">Manage your connected applications</p></div><button onClick={onBrowse} className="text-[11px] font-semibold text-[#4c59c5] hover:text-[#313d9d]">View all <ArrowRight size={13} className="ml-1 inline" /></button></div>
        <IntegrationRows integrations={integrations.slice(0, 4)} />
      </section>
      <ActivityList activity={activity.slice(0, 4)} />
    </div>
    <div className="grid gap-4 md:grid-cols-3">
      <Feature icon={FileJson2} title="Bring your API spec" description="Upload an OpenAPI file or paste a spec to get started." />
      <Feature icon={Sparkles} title="Generate with AI" description="Build a tailored Python client using Groq AI." />
      <Feature icon={ShieldCheck} title="Validate before review" description="Check syntax, review the security checklist, then approve." />
    </div>
  </div>
}

function Metric({ title, value, caption, icon: Icon, tint, trend, dot }: any) {
  const colors: Record<string, string> = { blue: 'bg-blue-50 text-blue-600', green: 'bg-emerald-50 text-emerald-600', amber: 'bg-amber-50 text-amber-600', violet: 'bg-violet-50 text-violet-600' }
  return <div className="rounded-2xl border border-[#e9edf4] bg-white p-5">
    <div className="flex items-start justify-between"><p className="text-[11px] font-medium text-slate-500">{title}</p><div className={`grid h-9 w-9 place-items-center rounded-xl ${colors[tint]}`}><Icon size={17} /></div></div>
    <div className="mt-4 flex items-end gap-2"><p className="text-[25px] font-semibold leading-none tracking-tight">{value}</p>{dot && <span className="mb-1 h-2 w-2 rounded-full bg-emerald-500" />}</div>
    <p className="mt-2 flex items-center gap-1 text-[10px] text-slate-400">{trend && <ArrowUpRight size={12} className="text-emerald-500" />}{caption}</p>
  </div>
}

function IntegrationRows({ integrations }: { integrations: Integration[] }) {
  if (!integrations.length) return <EmptyState title="No integrations yet" text="Create your first integration to see it here." />
  return <div className="divide-y divide-slate-100">{integrations.map((item, i) => <div key={item.name} className="flex items-center gap-3 py-3.5 first:pt-0 last:pb-0">
    <div className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${['bg-blue-50 text-blue-600', 'bg-violet-50 text-violet-600', 'bg-orange-50 text-orange-600'][i % 3]}`}><Braces size={16} /></div>
    <div className="min-w-0 flex-1"><p className="truncate text-[12px] font-semibold">{item.name}</p><p className="mt-1 truncate text-[10px] text-slate-400">{item.title}</p></div>
    <Status status={item.status} /><span className="hidden w-20 text-right text-[10px] text-slate-400 sm:block">{item.date}</span>
  </div>)}</div>
}

function ActivityList({ activity }: { activity: ActivityItem[] }) {
  const icons: Record<string, any> = { approved: CheckCircle2, analyzed: FileJson2, code: Code2 }
  return <section className="rounded-2xl border border-[#e9edf4] bg-white p-5 md:p-6">
    <div className="mb-5 flex items-center justify-between"><div><h3 className="text-[14px] font-semibold">Recent activity</h3><p className="mt-1 text-[11px] text-slate-500">Latest updates across your workspace</p></div><Activity size={17} className="text-slate-400" /></div>
    {activity.length ? <div className="space-y-4">{activity.map((item, i) => { const Icon = icons[item.kind] || Activity; return <div key={`${item.label}-${i}`} className="flex gap-3"><div className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[#f4f6fb] text-[#6170be]"><Icon size={15} /></div><div className="min-w-0 flex-1"><p className="text-[11px] font-medium">{item.label}</p><p className="mt-1 truncate text-[10px] text-slate-500">{item.detail}</p></div><span className="shrink-0 text-[9px] text-slate-400">{item.time}</span></div> })}</div> : <EmptyState title="No activity yet" text="Your recent actions will show here." />}
  </section>
}

function Feature({ icon: Icon, title, description }: any) {
  return <div className="flex gap-3 rounded-xl border border-[#e9edf4] bg-white p-4"><div className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[#f0f2ff] text-[#5362c1]"><Icon size={16} /></div><div><h4 className="text-[11px] font-semibold">{title}</h4><p className="mt-1 text-[10px] leading-4 text-slate-500">{description}</p></div></div>
}

function Status({ status }: { status: string }) {
  const good = status === 'Approved'
  return <span className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-[9px] font-medium ${good ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}><span className={`h-1.5 w-1.5 rounded-full ${good ? 'bg-emerald-500' : 'bg-amber-500'}`} />{status}</span>
}

function CreateFlow(props: {
  name: string; setName: (v: string) => void; specText: string; setSpecText: (v: string) => void
  analysis: Analysis | null; code: string; setCode: (v: string) => void; validation: any; loading: string
  step: number; fileName: string; loadFile: (f?: File) => void; loadSample: () => void
  analyze: () => void; generate: () => void; validate: () => void; approve: () => void; setStep: (n: number) => void
}) {
  const steps = ['API analysis', 'Generate code', 'Test & validate', 'Approval']
  return <div className="mx-auto max-w-[1100px]">
    <div className="mb-7 flex flex-wrap items-end justify-between gap-4"><div>{props.step > 0 && <button onClick={() => props.setStep(0)} className="mb-3 inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-slate-800"><ArrowLeft size={13} />Back to details</button>}<h2 className="text-[25px] font-semibold tracking-tight">Create an integration</h2><p className="mt-1.5 text-[12px] text-slate-500">Connect an API to your workspace in just a few steps.</p></div><span className="rounded-full bg-blue-50 px-3 py-1.5 text-[10px] font-medium text-blue-700">Local demo workflow</span></div>
    <div className="mb-7 flex items-center overflow-x-auto rounded-xl border border-[#e9edf4] bg-white px-3 py-4 md:px-6">
      {steps.map((label, index) => <div key={label} className="flex min-w-[145px] flex-1 items-center last:flex-none">
        <div className="flex shrink-0 items-center gap-2"><span className={`grid h-7 w-7 place-items-center rounded-full text-[10px] font-semibold ${props.step > index ? 'bg-emerald-100 text-emerald-700' : props.step === index ? 'bg-[#4858d6] text-white' : 'bg-slate-100 text-slate-400'}`}>{props.step > index ? <Check size={14} /> : index + 1}</span><span className={`whitespace-nowrap text-[10px] ${props.step === index ? 'font-semibold text-slate-800' : 'text-slate-400'}`}>{label}</span></div>
        {index < steps.length - 1 && <div className={`mx-3 h-px flex-1 ${props.step > index ? 'bg-emerald-200' : 'bg-slate-200'}`} />}
      </div>)}
    </div>
    {props.step === 0 && <div className="grid gap-5 lg:grid-cols-[.8fr_1.2fr]">
      <section className="rounded-2xl border border-[#e9edf4] bg-white p-5 md:p-6">
        <SectionHeading icon={Braces} title="Integration details" subtitle="Give your new integration a name." />
        <label className="mt-6 block text-[11px] font-medium text-slate-700">Integration name <span className="text-rose-500">*</span></label>
        <input value={props.name} onChange={e => props.setName(e.target.value)} placeholder="e.g. Northstar Commerce" className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-[12px] outline-none transition placeholder:text-slate-400 focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100" />
        <div className="mt-7 rounded-xl border border-blue-100 bg-[#f5f7ff] p-4">
          <div className="flex gap-3"><div className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-white text-[#5262c4] shadow-sm"><Sparkles size={16} /></div><div><p className="text-[11px] font-semibold">AI-powered setup</p><p className="mt-1 text-[10px] leading-4 text-slate-500">We’ll inspect your API spec and prepare integration code for review.</p></div></div>
        </div>
        <div className="mt-6 rounded-xl border border-slate-100 p-4"><div className="flex items-center gap-2 text-[11px] font-semibold"><ShieldCheck size={15} className="text-emerald-600" />Safe by design</div><ul className="mt-3 space-y-2 text-[10px] text-slate-500"><li className="flex gap-2"><Check size={13} className="text-emerald-500" />Generated code is never executed</li><li className="flex gap-2"><Check size={13} className="text-emerald-500" />Secrets stay on the backend</li></ul></div>
      </section>
      <section className="rounded-2xl border border-[#e9edf4] bg-white p-5 md:p-6">
        <div className="flex flex-wrap items-start justify-between gap-2"><SectionHeading icon={FileJson2} title="API specification" subtitle="Upload an OpenAPI spec or paste it below." /><button onClick={props.loadSample} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-[10px] font-medium text-slate-600 hover:bg-slate-50"><FileText size={13} />Load sample</button></div>
        <label className="mt-5 flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-dashed border-slate-300 bg-[#fafbfe] p-4 transition hover:border-indigo-300 hover:bg-indigo-50/30">
          <div className="flex items-center gap-3"><div className="grid h-9 w-9 place-items-center rounded-lg bg-white text-indigo-600 shadow-sm"><Upload size={16} /></div><div><p className="text-[11px] font-medium">{props.fileName || 'Choose a specification file'}</p><p className="mt-1 text-[9px] text-slate-400">JSON or YAML · OpenAPI 3.x / Swagger 2.0</p></div></div>
          <span className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-[10px] font-medium text-slate-600">Browse</span>
          <input type="file" accept=".json,.yaml,.yml,application/json,text/yaml" className="hidden" onChange={e => props.loadFile(e.target.files?.[0])} />
        </label>
        <div className="my-4 flex items-center gap-3 text-[9px] uppercase tracking-wider text-slate-400"><span className="h-px flex-1 bg-slate-100" />OR PASTE SPECIFICATION<span className="h-px flex-1 bg-slate-100" /></div>
        <textarea value={props.specText} onChange={e => props.setSpecText(e.target.value)} spellCheck={false} placeholder={'openapi: 3.0.3\ninfo:\n  title: My API\n  version: 1.0.0\npaths: {}'} className="h-[210px] w-full resize-y rounded-xl border border-slate-200 bg-[#fbfcfe] p-3 font-mono text-[10px] leading-5 text-slate-700 outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100" />
        <div className="mt-4 flex items-center justify-between gap-3"><span className="text-[9px] text-slate-400">Your specification is sent to the local API for analysis.</span><button disabled={props.loading === 'analyze'} onClick={props.analyze} className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-[#4355d8] px-4 py-2.5 text-[11px] font-semibold text-white hover:bg-[#3547c7] disabled:cursor-wait disabled:opacity-70">{props.loading === 'analyze' ? <Spinner /> : <Sparkles size={14} />}{props.loading === 'analyze' ? 'Analyzing…' : 'Analyze API'}</button></div>
      </section>
    </div>}
    {props.step === 1 && props.analysis && <AnalysisPanel analysis={props.analysis} generate={props.generate} loading={props.loading} />}
    {props.step === 2 && <CodePanel code={props.code} setCode={props.setCode} validate={props.validate} loading={props.loading} />}
    {props.step === 3 && <ValidationPanel validation={props.validation} code={props.code} approve={() => props.setStep(4)} loading={props.loading} validate={props.validate} />}
    {props.step === 4 && props.analysis && <ApprovalPanel analysis={props.analysis} name={props.name} code={props.code} validation={props.validation} approve={props.approve} />}
  </div>
}

function SectionHeading({ icon: Icon, title, subtitle }: any) {
  return <div className="flex items-start gap-3"><div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#f0f2ff] text-[#5262c4]"><Icon size={17} /></div><div><h3 className="text-[13px] font-semibold">{title}</h3><p className="mt-1 text-[10px] text-slate-500">{subtitle}</p></div></div>
}
function Spinner() { return <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/40 border-t-white" /> }

function AnalysisPanel({ analysis, generate, loading }: { analysis: Analysis; generate: () => void; loading: string }) {
  return <div className="space-y-5">
    <section className="rounded-2xl border border-[#e9edf4] bg-white p-5 md:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4"><SectionHeading icon={BadgeCheck} title="API analysis complete" subtitle="Review the API details extracted from your specification." /><span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-medium text-emerald-700"><CheckCircle2 size={12} className="mr-1 inline" />Analysis complete</span></div>
      <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <InfoTile label="API title" value={analysis.title} icon={Braces} /><InfoTile label="Version" value={analysis.version} icon={FileText} /><InfoTile label="Base URL" value={analysis.base_url || 'Not specified'} icon={Cloud} /><InfoTile label="Endpoints" value={String(analysis.endpoints.length)} icon={ArrowRight} />
      </div>
      <div className="mt-6 grid gap-5 lg:grid-cols-[1.25fr_.75fr]">
        <div><h4 className="mb-3 text-[11px] font-semibold">Endpoints <span className="ml-1 rounded-full bg-slate-100 px-2 py-0.5 text-[9px] text-slate-500">{analysis.endpoints.length}</span></h4>
          {analysis.endpoints.length ? <div className="overflow-hidden rounded-xl border border-slate-100"><div className="grid grid-cols-[65px_1fr] gap-3 bg-[#f8f9fc] px-3 py-2 text-[9px] font-medium uppercase tracking-wide text-slate-400 sm:grid-cols-[72px_1fr_1fr]"><span>Method</span><span>Path</span><span className="hidden sm:block">Operation</span></div>{analysis.endpoints.map((endpoint, i) => <div key={`${endpoint.method}-${endpoint.path}-${i}`} className="border-t border-slate-100"><div className="grid grid-cols-[65px_1fr] items-center gap-3 px-3 py-3 text-[10px] sm:grid-cols-[72px_1fr_1fr]"><Method method={endpoint.method} /><code className="truncate font-mono text-slate-700">{endpoint.path}</code><span className="hidden truncate text-slate-500 sm:block">{endpoint.summary || endpoint.operation_id || '—'}</span><div className="col-span-full flex flex-wrap gap-1 pl-[77px] text-[9px] text-slate-400 sm:hidden">{endpoint.parameters?.length > 0 && <span>{endpoint.parameters.length} parameter(s)</span>}{endpoint.request_body && <span>· Request body</span>}</div></div><EndpointDetails endpoint={endpoint} /></div>)}</div> : <p className="rounded-xl bg-slate-50 p-4 text-xs text-slate-500">No operations were found in this API definition.</p>}
        </div>
        <div className="space-y-5">
          <div><h4 className="mb-3 text-[11px] font-semibold">Authentication</h4>{analysis.authentication.length ? <div className="space-y-2">{analysis.authentication.map((auth, i) => <div key={i} className="flex items-center gap-2 rounded-lg border border-slate-100 p-3"><KeyRound size={14} className="text-violet-500" /><div><p className="text-[10px] font-medium">{auth.name}</p><p className="mt-0.5 text-[9px] text-slate-400">{auth.type}{auth.scheme ? ` · ${auth.scheme}` : ''}{auth.in ? ` · ${auth.in}` : ''}</p></div></div>)}</div> : <p className="rounded-lg bg-slate-50 p-3 text-[10px] text-slate-500">No authentication schemes declared.</p>}</div>
          <div><h4 className="mb-3 text-[11px] font-semibold">Request & response details</h4><div className="rounded-xl bg-[#f8f9fc] p-3 text-[10px] text-slate-500"><p><span className="font-semibold text-slate-700">{analysis.endpoints.reduce((n, e) => n + (e.parameters?.length || 0), 0)}</span> parameters across operations</p><p className="mt-2"><span className="font-semibold text-slate-700">{Object.keys(analysis.schemas || {}).length}</span> reusable schemas</p><p className="mt-2"><span className="font-semibold text-slate-700">{analysis.endpoints.filter(e => e.request_body).length}</span> operations with request bodies</p></div></div>
        </div>
      </div>
      {Object.keys(analysis.schemas || {}).length > 0 && <div className="mt-6"><h4 className="mb-2 text-[11px] font-semibold">Schemas</h4><div className="flex flex-wrap gap-2">{Object.keys(analysis.schemas).map(schema => <span key={schema} className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-mono text-[9px] text-slate-600">{schema}</span>)}</div></div>}
    </section>
    <div className="flex justify-end"><button disabled={loading === 'generate'} onClick={generate} className="inline-flex items-center gap-2 rounded-lg bg-[#4355d8] px-4 py-2.5 text-[11px] font-semibold text-white hover:bg-[#3547c7] disabled:opacity-70">{loading === 'generate' ? <Spinner /> : <Sparkles size={14} />}{loading === 'generate' ? 'Generating code…' : 'Generate Python code'}<ArrowRight size={13} /></button></div>
  </div>
}

function InfoTile({ label, value, icon: Icon }: any) {
  return <div className="rounded-xl border border-slate-100 p-3"><div className="mb-2 flex items-center gap-1.5 text-[9px] text-slate-400"><Icon size={12} />{label}</div><p className="truncate text-[11px] font-semibold text-slate-700" title={value}>{value}</p></div>
}
function EndpointDetails({ endpoint }: { endpoint: Endpoint }) {
  const mediaSchema = (container: any) => {
    const media: Record<string, { schema?: any }> = container?.content || {}
    const schema = media['application/json']?.schema || Object.values(media).find(item => item.schema)?.schema || container?.schema
    return schema?.$ref?.split('/').pop() || schema?.type || (schema ? 'object' : 'Not specified')
  }
  const requestSchema = endpoint.request_body?.schema
    ? endpoint.request_body.schema.$ref?.split('/').pop() || endpoint.request_body.schema.type || 'object'
    : mediaSchema(endpoint.request_body)
  const responses = Object.entries(endpoint.responses || {})
  return <div className="space-y-2 bg-[#fbfcfe] px-3 pb-3 pl-3 pt-1.5 text-[9px] sm:pl-[88px]">
    {endpoint.parameters?.length > 0 && <div className="flex flex-wrap gap-1.5"><span className="mr-1 text-slate-400">Parameters</span>{endpoint.parameters.map((parameter, i) => <span key={`${parameter.name}-${i}`} className="rounded bg-white px-1.5 py-1 text-slate-600 ring-1 ring-slate-100">{parameter.name || 'parameter'} <span className="text-slate-400">({parameter.in || 'unknown'}{parameter.required ? ', required' : ''})</span></span>)}</div>}
    {endpoint.request_body && <p className="text-slate-500"><span className="text-slate-400">Request body schema</span> <code className="ml-1 text-slate-700">{requestSchema}</code></p>}
    {responses.length > 0 && <div className="flex flex-wrap gap-1.5"><span className="mr-1 text-slate-400">Responses</span>{responses.map(([status, response]) => <span key={status} className="rounded bg-white px-1.5 py-1 text-slate-600 ring-1 ring-slate-100">{status} · {mediaSchema(response) === 'Not specified' ? response.description || 'No schema' : mediaSchema(response)}</span>)}</div>}
  </div>
}
function Method({ method }: { method: string }) {
  const styles: Record<string, string> = { GET: 'bg-emerald-50 text-emerald-700', POST: 'bg-blue-50 text-blue-700', PUT: 'bg-amber-50 text-amber-700', PATCH: 'bg-violet-50 text-violet-700', DELETE: 'bg-rose-50 text-rose-700' }
  return <span className={`w-fit rounded px-1.5 py-1 text-[8px] font-bold ${styles[method] || 'bg-slate-100 text-slate-600'}`}>{method}</span>
}

function CodePanel({ code, setCode, validate, loading }: any) {
  return <section className="overflow-hidden rounded-2xl border border-[#e9edf4] bg-white">
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-5"><SectionHeading icon={Code2} title="Generated Python client" subtitle="Review or edit the generated code before validating." /><span className="inline-flex items-center gap-1 rounded-full bg-violet-50 px-2.5 py-1 text-[9px] font-medium text-violet-700"><Sparkles size={11} />Groq AI generated</span></div>
    <div className="flex items-center justify-between border-b border-white/10 bg-[#151d31] px-4 py-2.5 text-[10px] text-slate-300"><span className="inline-flex items-center gap-2"><FileCode2 size={13} className="text-blue-300" />client.py</span><span>Python 3 · {code.split('\n').length} lines</span></div>
    <div className="editor max-h-[560px] overflow-auto bg-[#111827] text-[11px] leading-[1.65] text-[#d3d9e5]">
      <Editor value={code} onValueChange={setCode} highlight={value => Prism.highlight(value, Prism.languages.python, 'python')} padding={18} textareaClassName="focus:outline-none" style={{ fontFamily: '"SFMono-Regular", Consolas, "Liberation Mono", monospace', fontSize: 11, minHeight: 310, background: '#111827' }} />
    </div>
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 p-4"><p className="text-[10px] text-slate-400"><LockKeyhole size={12} className="mr-1 inline" />Code is validated, never executed by this app.</p><button disabled={!code.trim() || loading === 'validate'} onClick={validate} className="inline-flex items-center gap-2 rounded-lg bg-[#4355d8] px-4 py-2.5 text-[11px] font-semibold text-white hover:bg-[#3547c7] disabled:opacity-60">{loading === 'validate' ? <Spinner /> : <FlaskConical size={14} />}{loading === 'validate' ? 'Validating…' : 'Validate code'}<ArrowRight size={13} /></button></div>
  </section>
}

function ValidationPanel({ validation, code, approve, loading, validate }: any) {
  const valid = validation?.valid
  return <div className="space-y-5">
    <section className="rounded-2xl border border-[#e9edf4] bg-white p-5 md:p-6">
      <SectionHeading icon={FlaskConical} title="Test & validate" subtitle="Python AST syntax validation. No generated code is executed." />
      <div className={`mt-6 flex items-start gap-3 rounded-xl border p-4 ${valid ? 'border-emerald-200 bg-emerald-50/70' : 'border-rose-200 bg-rose-50/70'}`}>
        {valid ? <CheckCircle2 size={19} className="text-emerald-600" /> : <CircleHelp size={19} className="text-rose-600" />}
        <div><p className={`text-[12px] font-semibold ${valid ? 'text-emerald-800' : 'text-rose-800'}`}>{validation?.status || 'Validation failed'}</p><p className={`mt-1 text-[10px] ${valid ? 'text-emerald-700' : 'text-rose-700'}`}>{validation?.message}</p></div>
      </div>
      <div className="mt-5 grid gap-3 sm:grid-cols-3"><InfoTile label="Syntax validation" value={valid ? 'Passed' : 'Failed'} icon={CheckCircle2} /><InfoTile label="Generated files" value="1 file · client.py" icon={FileCode2} /><InfoTile label="Connectivity test" value="Not performed" icon={Cloud} /></div>
      <div className="mt-5 rounded-xl border border-slate-100"><div className="border-b border-slate-100 px-4 py-3 text-[10px] font-semibold">Test logs</div><div className="space-y-2 p-4 font-mono text-[9px] text-slate-500"><p><span className="text-slate-400">[local]</span> Received {code.split('\n').length} lines from client.py</p>{(validation?.logs || ['Validation has not run yet.']).map((line: string, i: number) => <p key={i}><span className={valid ? 'text-emerald-600' : 'text-rose-500'}>[{valid ? 'pass' : 'fail'}]</span> {line}</p>)}<p className="text-amber-600">[info] No network calls or sandbox execution were performed.</p></div></div>
    </section>
    <div className="flex justify-end gap-2"><button onClick={validate} disabled={loading === 'validate'} className="rounded-lg border border-slate-200 px-4 py-2.5 text-[11px] font-medium text-slate-600 hover:bg-white">Run validation again</button><button disabled={!valid} onClick={approve} className="inline-flex items-center gap-2 rounded-lg bg-[#4355d8] px-4 py-2.5 text-[11px] font-semibold text-white hover:bg-[#3547c7] disabled:cursor-not-allowed disabled:opacity-50">Continue to approval <ArrowRight size={13} /></button></div>
  </div>
}

function ApprovalPanel({ analysis, name, code, validation, approve }: any) {
  const items = ['Python syntax validated successfully', 'Generator was instructed not to include real credentials', 'Generated code has not been executed', 'Deployment is simulated for this local demo']
  return <div className="grid gap-5 lg:grid-cols-[1fr_.85fr]">
    <section className="rounded-2xl border border-[#e9edf4] bg-white p-5 md:p-6"><SectionHeading icon={ShieldCheck} title="Deployment approval" subtitle="Review the integration before recording approval." />
      <div className="mt-6 rounded-xl bg-[#f8f9fc] p-4"><p className="text-[9px] font-semibold uppercase tracking-wider text-slate-400">Integration summary</p><div className="mt-3 flex items-center gap-3"><div className="grid h-10 w-10 place-items-center rounded-xl bg-white text-indigo-600 shadow-sm"><Braces size={19} /></div><div><p className="text-[12px] font-semibold">{name}</p><p className="mt-1 text-[10px] text-slate-500">{analysis.title} · v{analysis.version}</p></div></div><div className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-200/70 pt-3"><div><p className="text-[9px] text-slate-400">API endpoints</p><p className="mt-1 text-[11px] font-medium">{analysis.endpoints.length}</p></div><div><p className="text-[9px] text-slate-400">Generated files</p><p className="mt-1 text-[11px] font-medium">1 · client.py</p></div><div className="col-span-2"><p className="text-[9px] text-slate-400">Validation status</p><p className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700"><CheckCircle2 size={13} />{validation?.status || 'Passed'}</p></div></div></div>
      <div className="mt-5"><h4 className="mb-3 text-[11px] font-semibold">Security checklist</h4><div className="space-y-2">{items.map(item => <div key={item} className="flex items-center gap-2 text-[10px] text-slate-600"><CheckCircle2 size={14} className="shrink-0 text-emerald-500" />{item}</div>)}</div></div>
      <button onClick={approve} className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#4355d8] px-4 py-3 text-[11px] font-semibold text-white hover:bg-[#3547c7]"><ShieldCheck size={15} />Approve deployment</button>
      <p className="mt-3 text-center text-[9px] text-slate-400">This records a simulated approval only. Nothing is deployed.</p>
    </section>
    <section className="overflow-hidden rounded-2xl border border-[#e9edf4] bg-[#111827]"><div className="flex items-center justify-between border-b border-white/10 px-4 py-3 text-[10px] text-slate-300"><span className="flex items-center gap-2"><FileCode2 size={13} />client.py</span><span>{code.split('\n').length} lines</span></div><pre className="max-h-[520px] overflow-auto p-4 font-mono text-[9px] leading-5 text-slate-300">{code}</pre></section>
  </div>
}

function Integrations({ integrations, search, setSearch, onCreate }: any) {
  const filtered = useMemo(() => integrations.filter((item: Integration) => `${item.name} ${item.title} ${item.status}`.toLowerCase().includes(search.toLowerCase())), [integrations, search])
  return <div className="space-y-6"><div className="flex flex-wrap items-end justify-between gap-4"><div><p className="mb-2 text-[11px] font-semibold uppercase tracking-[.12em] text-[#737e96]">Workspace</p><h2 className="text-[26px] font-semibold tracking-tight">Integrations</h2><p className="mt-1 text-[12px] text-slate-500">Manage API connections across your workspace.</p></div><button onClick={onCreate} className="inline-flex items-center gap-2 rounded-lg bg-[#4355d8] px-4 py-2.5 text-[11px] font-semibold text-white"><Plus size={15} />Create integration</button></div>
    <div className="rounded-2xl border border-[#e9edf4] bg-white p-5"><div className="mb-5 flex flex-wrap items-center justify-between gap-3"><p className="text-[12px] font-semibold">All integrations <span className="ml-1 rounded-full bg-slate-100 px-2 py-0.5 text-[9px] text-slate-500">{integrations.length}</span></p><label className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2"><Search size={14} className="text-slate-400" /><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search integrations" className="w-40 text-[10px] outline-none" /></label></div>
      {filtered.length ? <IntegrationRows integrations={filtered} /> : <EmptyState title="No integrations found" text={integrations.length ? 'Try another search.' : 'Create an integration to get started.'} />}
    </div>
  </div>
}

function ActivityPage({ activity }: { activity: ActivityItem[] }) {
  return <div className="space-y-6"><div><p className="mb-2 text-[11px] font-semibold uppercase tracking-[.12em] text-[#737e96]">Workspace</p><h2 className="text-[26px] font-semibold tracking-tight">Activity logs</h2><p className="mt-1 text-[12px] text-slate-500">A timeline of recent integration workflow events.</p></div><div className="max-w-3xl"><ActivityList activity={activity} /></div></div>
}

function SettingsPage({ apiOnline }: { apiOnline: boolean }) {
  return <div className="space-y-6"><div><p className="mb-2 text-[11px] font-semibold uppercase tracking-[.12em] text-[#737e96]">Workspace</p><h2 className="text-[26px] font-semibold tracking-tight">Settings</h2><p className="mt-1 text-[12px] text-slate-500">Local demo configuration and service status.</p></div>
    <section className="max-w-3xl rounded-2xl border border-[#e9edf4] bg-white p-5 md:p-6"><SectionHeading icon={Settings} title="AI generation" subtitle="Generation requests are sent from the backend to Groq." /><div className="mt-5 flex items-center justify-between rounded-xl border border-slate-100 p-4"><div className="flex items-center gap-3"><div className="grid h-9 w-9 place-items-center rounded-lg bg-violet-50 text-violet-600"><Sparkles size={17} /></div><div><p className="text-[11px] font-medium">Groq API connection</p><p className="mt-1 text-[10px] text-slate-400">GROQ_API_KEY and GROQ_MODEL are read from backend environment variables</p></div></div><span className={`rounded-full px-2.5 py-1 text-[9px] font-medium ${apiOnline ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>{apiOnline ? 'Backend online' : 'Backend offline'}</span></div><div className="mt-4 rounded-xl bg-amber-50 p-4 text-[10px] leading-5 text-amber-800"><LockKeyhole size={14} className="mr-1 inline" />Never put the Groq key in frontend files. Configure it only in backend environment variables. Health status confirms the API server is reachable; it does not confirm Groq credentials or connectivity.</div><div className="mt-5 flex items-start gap-3 rounded-xl border border-slate-100 p-4"><ShieldCheck size={16} className="mt-0.5 text-emerald-600" /><div><p className="text-[11px] font-medium">Safe validation</p><p className="mt-1 text-[10px] leading-4 text-slate-500">Python AST checks syntax only. Generated code is not executed and target API connectivity is not tested.</p></div></div></section>
  </div>
}

function EmptyState({ title, text }: { title: string; text: string }) {
  return <div className="grid min-h-[130px] place-items-center rounded-xl border border-dashed border-slate-200 text-center"><div><div className="mx-auto mb-2 grid h-8 w-8 place-items-center rounded-lg bg-slate-50 text-slate-400"><Braces size={16} /></div><p className="text-[11px] font-medium text-slate-600">{title}</p><p className="mt-1 text-[10px] text-slate-400">{text}</p></div></div>
}

export default App
