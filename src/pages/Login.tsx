import { useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { useAuth } from '../auth'
import { callFunction, db } from '../lib'
import { Loading, Logo, msg } from '../ui'

export function Login() {
  const { me, loading, noAccess } = useAuth()
  const [email, setEmail] = useState(''), [pw, setPw] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false)
  if (loading) return <Loading />
  if (me) return <Navigate to="/app" replace />
  async function go(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setErr('')
    const { error } = await db.auth.signInWithPassword({ email: email.trim(), password: pw })
    if (error) setErr(/invalid/i.test(error.message) ? 'Wrong email or password.' : 'Could not log in. ' + error.message)
    setBusy(false)
  }
  return (
    <main className="narrow auth"><Logo /><h1>Staff and owner login</h1>
      {noAccess ? <><p className="error">This login has been switched off. Please ask the owner.</p><button className="btn wide solo" onClick={() => db.auth.signOut()}>Use another login</button></> :
        <form onSubmit={go} className="card">
          <label>Email<input type="email" required autoComplete="username" value={email} onChange={e => setEmail(e.target.value)} /></label>
          <label>Password<input type="password" required autoComplete="current-password" value={pw} onChange={e => setPw(e.target.value)} /></label>
          {err && <p className="error" role="alert">{err}</p>}
          <button className="btn wide solo" disabled={busy}>{busy ? 'Logging in…' : 'Log in'}</button>
        </form>}
      <p className="foot"><Link to="/">Back to the salon page</Link></p>
    </main>
  )
}

/** Used once: turns the one-time setup code into the owner's own login. */
export function Setup() {
  const { me } = useAuth()
  const [f, setF] = useState({ code: '', name: '', email: '', password: '' }), [err, setErr] = useState(''), [busy, setBusy] = useState(false)
  if (me) return <Navigate to="/app/staff" replace />
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value })
  async function go(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setErr('')
    try {
      const body = { code: f.code.trim(), name: f.name.trim(), email: f.email.trim(), password: f.password }
      await callFunction('claim-owner', body)
      const { error } = await db.auth.signInWithPassword(body)
      if (error) throw error
    } catch (e) { setErr(msg(e)); setBusy(false) }
  }
  return (
    <main className="narrow auth"><Logo /><h1>Create the owner login</h1><p>This works once. After that, use the normal login page.</p>
      <form onSubmit={go} className="card">
        <label>Setup code<input required autoComplete="off" value={f.code} onChange={set('code')} /></label>
        <label>Your name<input required maxLength={60} autoComplete="name" value={f.name} onChange={set('name')} /></label>
        <label>Your email<input type="email" required autoComplete="username" value={f.email} onChange={set('email')} /></label>
        <label>Choose a password (8 or more characters)<input type="password" required minLength={8} autoComplete="new-password" value={f.password} onChange={set('password')} /></label>
        {err && <p className="error" role="alert">{err}</p>}
        <button className="btn wide solo" disabled={busy}>{busy ? 'Creating…' : 'Create owner login'}</button>
      </form>
    </main>
  )
}
