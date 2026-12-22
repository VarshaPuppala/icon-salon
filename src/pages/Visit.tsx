import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { dateTime, db, rupees, sum, type Visit } from '../lib'
import { Loading, Logo, msg, useUI } from '../ui'

const STEPS = [['waiting', 'Waiting'], ['in_service', 'In service'], ['done', 'Done']] as const

export default function VisitPage() {
  const { token } = useParams()
  const { ask } = useUI()
  const [v, setV] = useState<Visit | null | undefined>()
  const [offline, setOffline] = useState(false)
  const load = useCallback(async () => {
    const { data, error } = await db.rpc('track_order', { p_token: token })
    if (error) { if (error.code === '22P02') setV(null); else setOffline(true); return }
    setOffline(false); setV(data as Visit | null)
  }, [token])
  const closed = !!v?.paid_at || v?.status === 'cancelled'
  useEffect(() => {
    load()
    if (closed) return
    const t = setInterval(() => { if (!document.hidden) load() }, 5000)
    document.addEventListener('visibilitychange', load)
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', load) }
  }, [load, closed])

  if (v === undefined) return offline ? <main className="narrow center"><p className="error">No connection. Trying again…</p></main> : <Loading />
  if (!v) return <main className="narrow center"><Logo /><h1>Bill not found</h1><Link className="btn" to="/">Start again</Link></main>
  const at = STEPS.findIndex(s => s[0] === v.status)
  const line = v.paid_at ? 'Thank you. We look forward to pampering you again!'
    : v.status === 'cancelled' ? 'This request was cancelled.'
    : v.status === 'waiting' ? (v.ahead ? `${v.ahead} ${v.ahead === 1 ? 'person is' : 'people are'} ahead of you. Please take a seat.` : `You are next. ${v.staff_name} will call you.`)
    : v.status === 'in_service' ? `${v.staff_name} is with you now.` : 'All done. Please pay at the counter.'
  const sub = sum(v.items)
  return (
    <main className="narrow visit">
      {!closed && <section className="status-card no-print" aria-live="polite">
        <ol className="steps">{STEPS.map(([k, l], i) => <li key={k} className={i < at ? 'past' : i === at ? 'now' : ''} aria-current={i === at ? 'step' : undefined}>{l}</li>)}</ol>
        <p>{line}</p>{offline && <p className="hint">Reconnecting…</p>}
      </section>}
      <article className="bill">
        <header><Logo w={130} /><h1>Bill #{v.bill_no}</h1><p>{v.customer_name} · with {v.staff_name}<br />{dateTime(v.paid_at ?? v.created_at)}</p></header>
        <table><thead><tr><th>Service</th><th>Qty</th><th>Amount</th></tr></thead>
          <tbody>{v.items.map(i => <tr key={i.id}><td>{i.name}<small>{i.group_name} · {rupees(i.price)}{i.is_flexible && !v.paid_at ? ' (may change)' : ''}</small></td><td>{i.qty}</td><td>{rupees(i.line_total)}</td></tr>)}</tbody>
          <tfoot>
            {v.discount > 0 && <><tr><td colSpan={2}>Subtotal</td><td>{rupees(sub)}</td></tr><tr><td colSpan={2}>Discount</td><td>−{rupees(v.discount)}</td></tr></>}
            <tr className="grand"><td colSpan={2}>Total</td><td>{rupees(v.paid_total ?? sub)}</td></tr>
          </tfoot></table>
        <p className="stamp">{v.paid_at ? `Paid by ${v.payment_method === 'upi' ? 'UPI' : v.payment_method}` : v.status === 'cancelled' ? 'Cancelled' : 'Not paid yet'}</p>
        {closed && <p className="tagline">{line}</p>}
      </article>
      <div className="stack no-print">
        {!closed && <Link className="btn wide solo" to={`/s/${v.staff_slug}?add=${v.token}`}>Add more services</Link>}
        <button className="btn ghost wide solo" onClick={() => print()}>Print or save as PDF</button>
        {v.status === 'waiting' && !v.paid_at && <button className="link danger" onClick={() => ask({
          title: 'Cancel this request?', text: `${v.staff_name} will no longer see it. You can send a new one any time.`, action: 'Cancel request', danger: true,
          onYes: async () => { const { error } = await db.rpc('cancel_my_order', { p_token: v.token }); if (error) throw new Error(msg(new Error(error.message))); await load() },
        })}>Cancel request</button>}
      </div>
    </main>
  )
}
