import { useEffect, useState } from 'react'
import { db, priceLabel, rupees, run, type Service, type Staff } from '../lib'
import { Loading, Modal, msg } from '../ui'

/** Staff write down what they just did. It is saved under their name and counted for the day. */
export default function AddWork({ staff, mine, onClose, onSaved }: { staff: Staff[]; mine: string | null; onClose: () => void; onSaved: (m: string) => void }) {
  const [menu, setMenu] = useState<Service[] | null>(null)
  const [who, setWho] = useState(mine ?? ''), [customer, setCustomer] = useState(''), [find, setFind] = useState('')
  const [cart, setCart] = useState<Record<number, number>>({}), [prices, setPrices] = useState<Record<number, string>>({})
  const [paid, setPaid] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false)
  useEffect(() => { run(db.from('menu_items').select('*').eq('is_active', true).order('sort').order('id')).then(setMenu).catch(e => setErr(msg(e))) }, [])
  const q = find.trim().toLowerCase()
  const list = (menu ?? []).filter(s => cart[s.id] || !q || (s.name + ' ' + s.group_name).toLowerCase().includes(q)).sort((a, b) => Number(!!cart[b.id]) - Number(!!cart[a.id]))
  const picked = (menu ?? []).filter(s => cart[s.id])
  const priceOf = (s: Service) => (s.is_flexible && prices[s.id] ? Number(prices[s.id]) : s.price)
  const total = picked.reduce((t, s) => t + priceOf(s) * cart[s.id], 0)
  const step = (id: number, by: number) => setCart(c => { const n = Math.min(50, (c[id] ?? 0) + by), next = { ...c }; if (n > 0) next[id] = n; else delete next[id]; return next })
  async function save(e: React.FormEvent) {
    e.preventDefault()
    if (!picked.length) return setErr('Add at least one service.')
    setBusy(true); setErr('')
    try {
      const items = picked.map(s => ({ service_id: s.id, qty: cart[s.id], ...(s.is_flexible ? { price: priceOf(s) } : {}) }))
      const bill = await run(db.rpc('add_work', { p_staff: who, p_customer: customer, p_items: items, p_method: paid || null }))
      onSaved(`Work saved as bill #${bill}.`)
    } catch (e) { setErr(msg(e)); setBusy(false) }
  }
  return (
    <Modal title="Add work done" onClose={onClose}>
      <form onSubmit={save}>
        {!mine && <label>Who did it?<select required value={who} onChange={e => setWho(e.target.value)}><option value="">Choose staff</option>{staff.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>}
        <label>What was done?<input type="search" placeholder="Search, for example hair cut" value={find} onChange={e => setFind(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') e.preventDefault() }} /></label>
        {!menu ? !err && <Loading /> : <ul className="picker">
          {!list.length && <li>No service matches “{find}”.</li>}
          {list.map(s => <li key={s.id}>
            <span className="svc"><b>{s.name}</b><small>{s.group_name} · {priceLabel(s)}</small>
              {s.is_flexible && !!cart[s.id] && <input type="number" aria-label={'Price charged for ' + s.name} min={s.price} max={s.price_max ?? undefined} step={1} inputMode="numeric" placeholder={'Price charged, from ' + s.price} value={prices[s.id] ?? ''} onChange={e => setPrices({ ...prices, [s.id]: e.target.value })} />}</span>
            {cart[s.id] ? <span className="stepper"><button type="button" aria-label={'Remove one ' + s.name} onClick={() => step(s.id, -1)}>−</button><b>{cart[s.id]}</b><button type="button" aria-label={'Add one more ' + s.name} onClick={() => step(s.id, 1)}>+</button></span>
              : <button type="button" className="add" aria-label={'Add ' + s.name} onClick={() => step(s.id, 1)}>Add</button>}</li>)}
        </ul>}
        <label>Customer name (optional)<input maxLength={60} value={customer} onChange={e => setCustomer(e.target.value)} /></label>
        <fieldset className="seg"><legend>Payment</legend>{[['', 'Not paid yet'], ['upi', 'UPI'], ['cash', 'Cash'], ['card', 'Card']].map(([v, l]) => <label key={v}><input type="radio" name="paid" checked={paid === v} onChange={() => setPaid(v)} />{l}</label>)}</fieldset>
        <p className="total"><span>Total</span><b>{rupees(total)}</b></p>
        {err && <p className="error" role="alert">{err}</p>}
        <button className="btn wide solo" disabled={busy || !menu}>{busy ? 'Saving…' : 'Save work'}</button>
      </form>
    </Modal>
  )
}
