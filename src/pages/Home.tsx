import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { db, run, type Staff } from '../lib'
import { Loading, Logo, msg } from '../ui'

export default function Home() {
  const [staff, setStaff] = useState<Staff[] | null>(null)
  const [err, setErr] = useState('')
  useEffect(() => { run(db.from('staff').select('*').eq('is_active', true).order('sort').order('name')).then(setStaff).catch(e => setErr(msg(e))) }, [])
  return (
    <>
      <header className="hero"><div className="hero-in"><Logo w={190} /><h1>Who is looking after you today?</h1><p>Choose your staff member, then pick your services.</p></div></header>
      <main className="narrow">
        {err && <p className="error">{err}</p>}
        {!staff && !err && <Loading />}
        {staff?.length === 0 && <p className="empty">No staff are taking requests right now. Please ask at the counter.</p>}
        <ul className="people">
          {staff?.map(s => (
            <li key={s.id}><Link to={'/s/' + s.slug}><span className="avatar">{s.name.slice(0, 1).toUpperCase()}</span><span><b>{s.name}</b>{s.title && <small>{s.title}</small>}</span><span className="go" aria-hidden>→</span></Link></li>
          ))}
        </ul>
        <p className="foot"><Link to="/login">Staff and owner login</Link></p>
      </main>
    </>
  )
}
