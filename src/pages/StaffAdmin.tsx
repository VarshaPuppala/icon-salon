import QRCode from 'qrcode'
import { useCallback, useEffect, useState } from 'react'
import { callFunction, db, run, type Staff } from '../lib'
import { Loading, Logo, Modal, msg, useUI } from '../ui'

type Person = Staff & { login: string | null }
const linkOf = (s: Staff) => `${location.origin}/s/${s.slug}`

function QR({ url }: { url: string }) {
  const [src, setSrc] = useState('')
  useEffect(() => { QRCode.toDataURL(url, { width: 480, margin: 1, color: { dark: '#2b1f22', light: '#ffffff' } }).then(setSrc) }, [url])
  return src ? <img src={src} className="qr" alt={'QR code for ' + url} /> : null
}

export default function StaffAdmin() {
  const { toast, ask } = useUI()
  const [list, setList] = useState<Person[] | null>(null)
  const [edit, setEdit] = useState<Partial<Staff> | null>(null)
  const [login, setLogin] = useState<Person | null>(null)
  const load = useCallback(() => Promise.all([run(db.from('staff').select('*').order('sort').order('name')), run(db.from('profiles').select('staff_id,email'))])
    .then(([s, p]) => setList(s.map((x: Staff) => ({ ...x, login: p.find((y: { staff_id: string | null; email: string }) => y.staff_id === x.id)?.email ?? null })))).catch(e => toast(msg(e), true)),
  // eslint-disable-next-line react-hooks/exhaustive-deps
  [])
  useEffect(() => { load() }, [load])
  if (!list) return <Loading />
  const copy = (s: Staff) => navigator.clipboard.writeText(linkOf(s)).then(() => toast('Link copied.'), () => toast(linkOf(s)))
  return (
    <>
      <div className="head no-print"><h1>Staff and QR codes</h1><button className="btn small ghost" onClick={() => print()}>Print QR cards</button><button className="btn small" onClick={() => setEdit({})}>Add staff</button></div>
      <p className="no-print hint">Print a card for each person and keep it at their chair. Customers scan it to send services straight to them.</p>
      <ul className="qr-grid">{list.map(s => (
        <li key={s.id} className={s.is_active ? '' : 'off'}>
          <Logo w={90} /><h2>{s.name}</h2><p className="tagline">{s.title}</p><QR url={linkOf(s)} /><p className="scan">Scan to choose your services</p>
          <div className="no-print">
            <p className="sub">{!s.is_active ? 'Off duty. Link and login are switched off.' : s.login ? 'Login: ' + s.login : 'No login yet'}</p>
            <div className="row mid"><button className="link" onClick={() => copy(s)}>Copy link</button><button className="link" onClick={() => setEdit(s)}>Edit</button><button className="link" onClick={() => setLogin(s)}>{s.login ? 'Reset password' : 'Create login'}</button>
              <button className="link danger" onClick={() => ask({ title: `Remove ${s.name}?`, text: 'Their QR code and login stop working for good. If they already have bills, switch them to off duty in Edit instead.', action: 'Remove', danger: true, onYes: async () => {
                const { error } = await db.from('staff').delete().eq('id', s.id)
                if (error) throw new Error(error.code === '23503' ? `${s.name} has bills, so they can't be removed. Open Edit and switch off “On duty”.` : error.message)
                toast('Staff member removed.'); load() } })}>Remove</button></div>
          </div>
        </li>))}</ul>
      {edit && <EditStaff s={edit} next={list.length + 1} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); toast('Staff saved.'); load() }} />}
      {login && <LoginForm s={login} onClose={() => setLogin(null)} onSaved={m => { setLogin(null); toast(m); load() }} />}
    </>
  )
}

function EditStaff({ s, next, onClose, onSaved }: { s: Partial<Staff>; next: number; onClose: () => void; onSaved: () => void }) {
  const [name, setName] = useState(s.name ?? ''), [title, setTitle] = useState(s.title ?? ''), [on, setOn] = useState(s.is_active ?? true), [err, setErr] = useState('')
  async function save(e: React.FormEvent) {
    e.preventDefault()
    // The slug never changes after creation, so printed QR cards keep working after a rename.
    const slug = (name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'staff') + '-' + Math.random().toString(36).slice(2, 6).padEnd(4, 'x')
    const row = { name: name.trim(), title: title.trim(), is_active: on }
    const { error } = s.id ? await db.from('staff').update(row).eq('id', s.id) : await db.from('staff').insert({ ...row, slug, sort: next })
    if (error) setErr(error.message); else onSaved()
  }
  return (
    <Modal title={s.id ? 'Edit staff' : 'Add staff'} onClose={onClose}><form onSubmit={save}>
      <label>Name<input required maxLength={60} value={name} onChange={e => setName(e.target.value)} /></label>
      <label>Work<input maxLength={60} placeholder="Hair stylist" value={title} onChange={e => setTitle(e.target.value)} /></label>
      <label className="check"><input type="checkbox" checked={on} onChange={e => setOn(e.target.checked)} />On duty (customers can choose them)</label>
      {err && <p className="error">{err}</p>}
      <div className="row end"><button type="button" className="btn ghost" onClick={onClose}>Go back</button><button className="btn">Save</button></div>
    </form></Modal>
  )
}

function LoginForm({ s, onClose, onSaved }: { s: Person; onClose: () => void; onSaved: (m: string) => void }) {
  const [email, setEmail] = useState(s.login ?? ''), [password, setPw] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false)
  async function save(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setErr('')
    try { await callFunction('staff-login', { staff_id: s.id, email: email.trim(), password }); onSaved(s.login ? 'Password changed.' : 'Login created.') } catch (e) { setErr(msg(e)); setBusy(false) }
  }
  return (
    <Modal title={(s.login ? 'New password for ' : 'Create login for ') + s.name} onClose={onClose}><form onSubmit={save}>
      <label>Email<input type="email" required readOnly={!!s.login} autoComplete="off" value={email} onChange={e => setEmail(e.target.value)} /></label>
      <label>Password (8 or more characters)<input type="password" required minLength={8} autoComplete="new-password" value={password} onChange={e => setPw(e.target.value)} /></label>
      <p className="hint">Tell {s.name} the password yourself. They will only see their own customers.</p>
      {err && <p className="error" role="alert">{err}</p>}
      <div className="row end"><button type="button" className="btn ghost" onClick={onClose}>Go back</button><button className="btn" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button></div>
    </form></Modal>
  )
}
