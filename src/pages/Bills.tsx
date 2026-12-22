import { useEffect, useState } from 'react'
import { useAuth } from '../auth'
import { dateTime, day, db, downloadCsv, rupees, run, sum, type Order, type Staff } from '../lib'
import { Loading, msg, Pill, useUI } from '../ui'

export default function Bills() {
  const { me } = useAuth()
  const { toast } = useUI()
  const owner = me!.role === 'owner'
  const [from, setFrom] = useState(day()), [to, setTo] = useState(day())
  const [find, setFind] = useState(''), [who, setWho] = useState(''), [state, setState] = useState('')
  const [orders, setOrders] = useState<Order[] | null>(null)
  const [staff, setStaff] = useState<Staff[]>([])
  useEffect(() => { run(db.from('staff').select('*').order('sort')).then(setStaff).catch(() => {}) }, [])
  useEffect(() => {
    if (!from || !to) return
    let live = true
    setOrders(null)
    const page = 1000
    ;(async () => {
      let all: Order[] = []
      for (let i = 0; ; i += page) {
        const part = await run(db.from('orders').select('*, order_items(*)').gte('created_at', from + 'T00:00:00+05:30').lte('created_at', to + 'T23:59:59.999+05:30').order('bill_no', { ascending: false }).range(i, i + page - 1)) as Order[]
        all = all.concat(part)
        if (part.length < page) break
      }
      if (live) setOrders(all)
    })().catch(e => { if (live) { toast(msg(e), true); setOrders([]) } })
    return () => { live = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [from, to])
  const nameOf = (id: string) => staff.find(s => s.id === id)?.name ?? ''
  const amount = (o: Order) => o.paid_total ?? sum(o.order_items)
  const q = find.trim().toLowerCase()
  const list = (orders ?? []).filter(o => (!who || o.staff_id === who)
    && (!state || (state === 'paid' ? !!o.paid_at : state === 'cancelled' ? o.status === 'cancelled' : !o.paid_at && o.status !== 'cancelled'))
    && (!q || `${o.customer_name} ${o.phone ?? ''} #${o.bill_no} ${o.order_items.map(i => i.name).join(' ')}`.toLowerCase().includes(q)))
  const csv = () => downloadCsv(`icon-bills-${from}-to-${to}.csv`, [['Bill', 'Date', 'Customer', 'Phone', 'Staff', 'Services', 'Discount', 'Amount', 'Status', 'Paid by'],
    ...list.map(o => [o.bill_no, dateTime(o.created_at), o.customer_name, o.phone, nameOf(o.staff_id), o.order_items.map(i => `${i.name} x${i.qty}`).join('; '), o.discount, amount(o), o.paid_at ? 'Paid' : o.status, o.payment_method])])
  return (
    <>
      <div className="head"><h1>Bills</h1>{owner && <button className="btn small ghost" disabled={!list.length} onClick={csv}>Download for Excel (CSV)</button>}</div>
      <div className="filters">
        <label>From<input type="date" value={from} max={to} onChange={e => setFrom(e.target.value)} /></label>
        <label>To<input type="date" value={to} min={from} onChange={e => setTo(e.target.value)} /></label>
        <label className="grow">Search<input type="search" placeholder="Name, phone, bill number or service" value={find} onChange={e => setFind(e.target.value)} /></label>
        <label>Status<select value={state} onChange={e => setState(e.target.value)}><option value="">All</option><option value="paid">Paid</option><option value="open">Not paid</option><option value="cancelled">Cancelled</option></select></label>
        {owner && <label>Staff<select value={who} onChange={e => setWho(e.target.value)}><option value="">All</option>{staff.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>}
      </div>
      {!orders ? <Loading /> : !list.length ? <p className="empty">No bills match.</p> :
        <ul className="rows">{list.map(o => <li key={o.id}><a href={'/visit/' + o.token} target="_blank" rel="noreferrer">
          <span className="main"><b>#{o.bill_no} {o.customer_name}</b><small>{dateTime(o.created_at)}{owner && ' · ' + nameOf(o.staff_id)}</small><small>{o.order_items.map(i => i.name).join(', ')}</small></span>
          <span className="side"><b>{rupees(amount(o))}</b><Pill s={o.status} paid={!!o.paid_at} /></span></a></li>)}</ul>}
    </>
  )
}
