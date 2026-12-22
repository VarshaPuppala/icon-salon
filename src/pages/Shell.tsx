import { useState } from 'react'
import { Navigate, NavLink, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../auth'
import { db } from '../lib'
import { Loading, Logo, Modal, msg, useUI } from '../ui'

export default function Shell() {
  const { me, loading } = useAuth()
  const { pathname } = useLocation()
  const [account, setAccount] = useState(false)
  if (loading) return <Loading />
  if (!me) return <Navigate to="/login" replace />
  const owner = me.role === 'owner'
  if (!owner && /menu|staff|reports/.test(pathname)) return <Navigate to="/app" replace />
  const tabs = [['/app', 'Live'], ['/app/work', owner ? 'Work' : 'My work'], ['/app/bills', 'Bills'], ...(owner ? [['/app/reports', 'Sales'], ['/app/menu', 'Menu'], ['/app/staff', 'Staff']] : [])]
  return (
    <div className="shell">
      <header className="bar no-print"><Logo w={62} />
        <nav>{tabs.map(([to, l]) => <NavLink key={to} to={to} end={to === '/app'}>{l}</NavLink>)}</nav>
        <button className="link light" onClick={() => setAccount(true)}>{owner ? me.name || 'Owner' : 'Account'}</button></header>
      <main className="wide-main"><Outlet /></main>
      {account && <Account email={me.email} onClose={() => setAccount(false)} />}
    </div>
  )
}

function Account({ email, onClose }: { email: string; onClose: () => void }) {
  const { toast } = useUI()
  const [pw, setPw] = useState('')
  async function save(e: React.FormEvent) {
    e.preventDefault()
    const { error } = await db.auth.updateUser({ password: pw })
    if (error) toast(msg(error), true); else { toast('Password changed.'); onClose() }
  }
  return (
    <Modal title="Your account" onClose={onClose}><p>{email}</p>
      <form onSubmit={save}><label>New password<input type="password" required minLength={8} autoComplete="new-password" value={pw} onChange={e => setPw(e.target.value)} /></label><button className="btn wide solo">Change password</button></form>
      <button className="btn ghost wide solo" onClick={() => db.auth.signOut()}>Log out</button>
    </Modal>
  )
}
