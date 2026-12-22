import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { db, priceLabel, rupees, run, type Category, type Service, type Staff } from '../lib'
import { Loading, Logo, Modal, msg, useUI } from '../ui'

export default function ServiceMenu() {
  const { slug } = useParams()
  const [params] = useSearchParams()
  const addTo = params.get('add') // adding to a bill that is already open
  const nav = useNavigate()
  const { toast } = useUI()
  const [staff, setStaff] = useState<Staff | null | undefined>()
  const [cats, setCats] = useState<Category[]>([])
  const [services, setServices] = useState<Service[]>([])
  const [cart, setCart] = useState<Record<number, number>>({})
  const [find, setFind] = useState('')
  const [review, setReview] = useState(false)
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  useEffect(() => {
    Promise.all([
      db.from('staff').select('*').eq('slug', slug!).eq('is_active', true).maybeSingle().then(r => { if (r.error) throw new Error('Could not load the menu. Check your internet and refresh.'); return r.data }),
      run(db.from('categories').select('*').order('sort')),
      run(db.from('menu_items').select('*').eq('is_active', true).order('sort').order('id')),
    ]).then(([s, c, v]) => { setStaff(s); setCats(c); setServices(v) }).catch(e => setErr(msg(e)))
  }, [slug])

  const shown = useMemo(() => {
    const q = find.trim().toLowerCase()
    return q ? services.filter(s => (s.name + ' ' + s.group_name).toLowerCase().includes(q)) : services
  }, [services, find])
  const picked = services.filter(s => cart[s.id])
  const total = picked.reduce((t, s) => t + s.price * cart[s.id], 0)
  const count = picked.reduce((t, s) => t + cart[s.id], 0)
  const flexible = picked.some(s => s.is_flexible)
  const step = (id: number, by: number) => setCart(c => {
    const n = Math.min(50, (c[id] ?? 0) + by), next = { ...c }
    if (n > 0) next[id] = n; else delete next[id]
    return next
  })

  async function send(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    const items = picked.map(s => ({ service_id: s.id, qty: cart[s.id] }))
    try {
      if (addTo) { const { error } = await db.rpc('add_items', { p_token: addTo, p_items: items }); if (error) throw new Error(error.message); nav('/visit/' + addTo, { replace: true }) }
      else nav('/visit/' + await run(db.rpc('place_order', { p_slug: slug, p_name: name, p_phone: phone, p_items: items })), { replace: true })
    } catch (e) { toast(msg(e), true); setBusy(false) }
  }

  if (err) return <main className="narrow center"><p className="error">{err}</p></main>
  if (staff === undefined) return <Loading />
  if (!staff) return <main className="narrow center"><Logo /><h1>This link is not active</h1><p>Please choose your staff member again.</p><Link className="btn" to="/">See all staff</Link></main>

  const Stepper = ({ s }: { s: Service }) => cart[s.id]
    ? <span className="stepper"><button aria-label={'Remove one ' + s.name} onClick={() => step(s.id, -1)}>−</button><b>{cart[s.id]}</b><button aria-label={'Add one more ' + s.name} onClick={() => step(s.id, 1)}>+</button></span>
    : <button className="add" aria-label={'Add ' + s.name} onClick={() => step(s.id, 1)}>Add</button>

  return (
    <div className="menu-page">
      <header className="menu-top"><Logo w={84} /><div><small>{addTo ? 'Adding to your bill with' : 'Your service with'}</small><h1>{staff.name}</h1><small>{staff.title}</small></div></header>
      <div className="menu-tools">
        <input type="search" placeholder="Search services" aria-label="Search services" value={find} onChange={e => setFind(e.target.value)} />
        <nav className="chips" aria-label="Menu sections">
          {cats.filter(c => shown.some(s => s.category_id === c.id)).map(c => <button key={c.id} onClick={() => document.getElementById('c' + c.id)?.scrollIntoView({ behavior: 'smooth' })}>{c.name}</button>)}
        </nav>
      </div>
      <main className="narrow">
        {shown.length === 0 && <p className="empty">No service matches “{find}”.</p>}
        {cats.map(c => {
          const list = shown.filter(s => s.category_id === c.id)
          if (!list.length) return null
          return (
            <section key={c.id} id={'c' + c.id} className="cat">
              {c.image_url && !find && <img src={c.image_url} alt="" loading="lazy" className="cat-photo" onError={e => e.currentTarget.remove()} />}
              <h2>{c.name}</h2>{c.tagline && <p className="tagline">{c.tagline}</p>}
              {[...new Set(list.map(s => s.group_name))].map(g => (
                <div key={g} className="group">
                  {g && <h3>{g}</h3>}
                  <ul>{list.filter(s => s.group_name === g).map(s => (
                    <li key={s.id} className={cart[s.id] ? 'on' : ''}>
                      {s.image_url && <img src={s.image_url} alt="" loading="lazy" className="thumb" />}
                      <span className="svc"><b>{s.name}</b><span className="price">{priceLabel(s)}</span>{s.note && !/starting/i.test(s.note) && <small> {s.note}</small>}</span>
                      <Stepper s={s} />
                    </li>))}
                  </ul>
                </div>
              ))}
            </section>
          )
        })}
      </main>
      {count > 0 && <div className="cartbar"><button className="btn wide" onClick={() => setReview(true)}><span>{count} {count === 1 ? 'service' : 'services'}</span><span>Review · {rupees(total)}{flexible && '+'}</span></button></div>}
      {review && count > 0 && (
        <Modal title="Your services" onClose={() => setReview(false)}>
          <form onSubmit={send}>
            <ul className="lines">{picked.map(s => <li key={s.id}><span>{s.name}<small>{priceLabel(s)}</small></span><StepperInline s={s} /></li>)}</ul>
            <p className="total"><span>Total</span><b>{rupees(total)}{flexible && '+'}</b></p>
            {flexible && <p className="hint">The final price of “from” services is set after the staff see what you need.</p>}
            {!addTo && <>
              <label>Your name<input required maxLength={60} autoComplete="name" value={name} onChange={e => setName(e.target.value)} /></label>
              <label>Phone number (optional)<input type="tel" inputMode="tel" autoComplete="tel" value={phone} onChange={e => setPhone(e.target.value)} /></label>
            </>}
            <button className="btn wide solo" disabled={busy}>{busy ? 'Sending…' : `Send to ${staff.name}`}</button>
            <button type="button" className="btn ghost wide solo" onClick={() => setReview(false)}>Add more services</button>
          </form>
        </Modal>
      )}
    </div>
  )
  function StepperInline({ s }: { s: Service }) {
    return <span className="stepper"><button type="button" aria-label={'Remove one ' + s.name} onClick={() => step(s.id, -1)}>−</button><b>{cart[s.id]}</b><button type="button" aria-label={'Add one more ' + s.name} onClick={() => step(s.id, 1)}>+</button></span>
  }
}
