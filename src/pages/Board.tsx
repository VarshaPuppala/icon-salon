import { useCallback, useEffect, useRef, useState } from 'react'
import { useAuth } from '../auth'
import { db, rupees, run, sum, time, type Item, type Order, type Staff, type Status } from '../lib'
import { Loading, Modal, msg, useUI } from '../ui'
import AddWork from './AddWork'

function chime() {
  try {
    const c = new AudioContext()
    ;[880, 1175].forEach((f, i) => {
      const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + i * 0.18
      o.frequency.value = f; g.gain.setValueAtTime(0.25, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.5)
      o.connect(g).connect(c.destination); o.start(t); o.stop(t + 0.5)
    })
    setTimeout(() => c.close(), 1500)
  } catch { /* sound is optional */ }
}

const COLS: [Status, string, string][] = [['waiting', 'Waiting', 'No one is waiting.'], ['in_service', 'In service', 'No one is in the chair.'], ['done', 'Done, to be paid', 'No bills to collect.']]

export default function Board() {
  const { me } = useAuth()
  const { toast, ask } = useUI()
  const owner = me!.role === 'owner'
  const [orders, setOrders] = useState<Order[] | null>(null)
  const [staff, setStaff] = useState<Staff[]>([])
  const [who, setWho] = useState('')
  const [live, setLive] = useState(false)
  const [pay, setPay] = useState<Order | null>(null)
  const [price, setPrice] = useState<{ o: Order; i: Item } | null>(null)
  const [adding, setAdding] = useState(false)
  const seen = useRef<Set<string> | null>(null)

  const load = useCallback(async () => {
    try {
      const list = await run(db.from('orders').select('*, order_items(*)').is('paid_at', null).neq('status', 'cancelled').order('created_at')) as Order[]
      const waiting = list.filter(o => o.status === 'waiting').map(o => o.id)
      if (seen.current && waiting.some(id => !seen.current!.has(id))) chime()
      seen.current = new Set([...(seen.current ?? []), ...list.map(o => o.id)])
      list.forEach(o => o.order_items.sort((a, b) => a.id - b.id))
      setOrders(list)
    } catch (e) { toast(msg(e), true) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    load()
    run(db.from('staff').select('*').order('sort')).then(setStaff).catch(() => {})
    // Supabase Realtime pushes every order change to this screen: no refresh needed.
    const ch = db.channel('orders-live').on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, load)
      .subscribe(s => { setLive(s === 'SUBSCRIBED'); if (s === 'SUBSCRIBED') load() })
    const t = setInterval(load, 15000) // safety net if the live connection drops
    return () => { db.removeChannel(ch); clearInterval(t) }
  }, [load])

  async function act(fn: string, args: object, ok?: string) {
    const { error } = await db.rpc(fn, args)
    if (error) throw new Error(error.message)
    if (ok) toast(ok)
    await load()
  }
  const go = (o: Order, s: Status) => act('set_order_status', { p_order: o.id, p_status: s }).catch(e => toast(msg(e), true))
  if (!orders) return <Loading />
  const nameOf = (id: string) => staff.find(s => s.id === id)?.name ?? ''
  const list = orders.filter(o => !who || o.staff_id === who)

  return (
    <>
      <div className="head"><h1>{owner ? 'Live requests' : nameOf(me!.staff_id!) || 'My requests'}</h1>
        <span className={'live' + (live ? ' on' : '')}>{live ? 'Live' : 'Updates every 15 seconds'}</span>
        <button className="btn small" onClick={() => setAdding(true)}>Add work done</button>
        {owner && <select aria-label="Show staff member" value={who} onChange={e => setWho(e.target.value)}><option value="">All staff</option>{staff.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select>}</div>
      <div className="board">{COLS.map(([k, title, none]) => {
        const col = list.filter(o => o.status === k)
        return <section key={k} className={'col ' + k}><h2>{title} <span>{col.length}</span></h2>
          {!col.length && <p className="empty">{none}</p>}
          {col.map(o => (
            <article key={o.id} className="ticket">
              <header><b>{o.customer_name}</b><span>#{o.bill_no} · {time(o.created_at)}</span></header>
              {(owner || o.phone) && <p className="sub">{owner && 'With ' + nameOf(o.staff_id)}{owner && o.phone && ' · '}{o.phone && <a href={'tel:' + o.phone}>{o.phone}</a>}</p>}
              <ul>{o.order_items.map(i => (
                <li key={i.id}><span>{i.name}{i.qty > 1 && ` × ${i.qty}`}</span><span className="amt">{rupees(i.line_total)}</span>
                  <span className="acts">
                    {i.is_flexible && <button className="link" onClick={() => setPrice({ o, i })}>Set price</button>}
                    {o.order_items.length > 1 && <button className="link danger" aria-label={'Remove ' + i.name} onClick={() => ask({ title: 'Remove this service?', text: `${i.name} will be taken off ${o.customer_name}'s bill.`, action: 'Remove', danger: true, onYes: () => act('remove_item', { p_item: i.id }) })}>Remove</button>}
                  </span></li>))}</ul>
              <p className="total"><span>Total</span><b>{rupees(sum(o.order_items))}</b></p>
              <div className="row">
                {k === 'waiting' && <button className="btn" onClick={() => go(o, 'in_service')}>Start service</button>}
                {k === 'in_service' && <button className="btn" onClick={() => go(o, 'done')}>Mark done</button>}
                {k === 'done' && <button className="btn" onClick={() => setPay(o)}>Take payment</button>}
                {k === 'waiting' ? <button className="link danger" onClick={() => ask({ title: 'Cancel this request?', text: `${o.customer_name}'s request will be closed without a bill.`, action: 'Cancel request', danger: true, onYes: () => act('set_order_status', { p_order: o.id, p_status: 'cancelled' }, 'Request cancelled.') })}>Cancel</button>
                  : <button className="link" onClick={() => go(o, k === 'done' ? 'in_service' : 'waiting')}>Move back</button>}
                <a className="link" href={`/s/${staff.find(s => s.id === o.staff_id)?.slug}?add=${o.token}`} target="_blank" rel="noreferrer">Add service</a>
              </div>
            </article>))}
        </section>
      })}</div>
      {adding && <AddWork staff={staff.filter(s => s.is_active)} mine={me!.staff_id} onClose={() => setAdding(false)} onSaved={m => { setAdding(false); toast(m); load() }} />}
      {pay && <Pay o={pay} owner={owner} onClose={() => setPay(null)} onPay={async (m, d) => { await act('settle_bill', { p_order: pay.id, p_method: m, p_discount: d }, `Bill #${pay.bill_no} paid.`); setPay(null) }} />}
      {price && <SetPrice i={price.i} onClose={() => setPrice(null)} onSave={async p => { await act('set_item_price', { p_item: price.i.id, p_price: p }, 'Price updated.'); setPrice(null) }} />}
    </>
  )
}

function Pay({ o, owner, onClose, onPay }: { o: Order; owner: boolean; onClose: () => void; onPay: (m: string, d: number) => Promise<void> }) {
  const [m, setM] = useState('upi'), [d, setD] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false)
  const sub = sum(o.order_items), disc = Number(d) || 0
  return (
    <Modal title={`Bill #${o.bill_no}, ${o.customer_name}`} onClose={onClose}>
      <form onSubmit={async e => { e.preventDefault(); setBusy(true); setErr(''); try { await onPay(m, disc) } catch (e) { setErr(msg(e)); setBusy(false) } }}>
        <ul className="lines">{o.order_items.map(i => <li key={i.id}><span>{i.name}{i.qty > 1 && ` × ${i.qty}`}</span><span>{rupees(i.line_total)}</span></li>)}</ul>
        {owner && <label>Discount in rupees (optional)<input type="number" min={0} max={sub} step={1} inputMode="numeric" value={d} onChange={e => setD(e.target.value)} /></label>}
        <p className="total"><span>To collect</span><b>{rupees(Math.max(0, sub - disc))}</b></p>
        <fieldset className="seg"><legend>Paid by</legend>{[['upi', 'UPI'], ['cash', 'Cash'], ['card', 'Card']].map(([v, l]) => <label key={v}><input type="radio" name="m" checked={m === v} onChange={() => setM(v)} />{l}</label>)}</fieldset>
        {err && <p className="error" role="alert">{err}</p>}
        <button className="btn wide solo" disabled={busy}>Payment received</button>
        <a className="btn ghost wide solo" href={'/visit/' + o.token} target="_blank" rel="noreferrer">Open bill to print</a>
      </form>
    </Modal>
  )
}

function SetPrice({ i, onClose, onSave }: { i: Item; onClose: () => void; onSave: (p: number) => Promise<void> }) {
  const [p, setP] = useState(String(i.price)), [err, setErr] = useState('')
  return (
    <Modal title={'Price for ' + i.name} onClose={onClose}>
      <form onSubmit={async e => { e.preventDefault(); try { await onSave(Number(p)) } catch (e) { setErr(msg(e)) } }}>
        <label>Price in rupees ({i.max_price ? `${i.min_price} to ${i.max_price}` : `${i.min_price} or more`})<input type="number" required step={1} min={i.min_price} max={i.max_price ?? undefined} inputMode="numeric" value={p} onChange={e => setP(e.target.value)} /></label>
        {err && <p className="error">{err}</p>}<button className="btn wide solo">Save price</button>
      </form>
    </Modal>
  )
}
