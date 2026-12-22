import { useEffect, useState } from 'react'
import { useAuth } from '../auth'
import { day, db, downloadCsv, rupees, run, shortDay, time } from '../lib'
import { Loading, msg } from '../ui'

type Person = {
  id: string; name: string; title: string; services: number; customers: number; amount: number
  items: { name: string; group_name: string; qty: number; amount: number }[]
  days: { day: string; services: number; customers: number; amount: number }[]
  jobs: { bill_no: number; customer_name: string; done_at: string; paid: boolean; work: string; amount: number }[]
}
const PRESETS: [string, () => [string, string]][] = [['Today', () => [day(), day()]], ['Yesterday', () => [day(1), day(1)]], ['Last 7 days', () => [day(6), day()]], ['This month', () => [day().slice(0, 8) + '01', day()]]]
const n = (c: number, one: string) => `${c} ${one}${c === 1 ? '' : 's'}`

export default function Work() {
  const { me } = useAuth()
  const owner = me!.role === 'owner'
  const [preset, setPreset] = useState('Today')
  const [[from, to], setRange] = useState<[string, string]>([day(), day()])
  const [list, setList] = useState<Person[] | null>(null), [err, setErr] = useState('')
  useEffect(() => {
    if (!from || !to) return
    let live = true
    const load = () => run(db.rpc('work_report', { p_from: from, p_to: to })).then(d => { if (live) { setList(d as Person[]); setErr('') } }).catch(e => { if (live) setErr(msg(e)) })
    load()
    const t = setInterval(load, 15000)
    return () => { live = false; clearInterval(t) }
  }, [from, to])
  const custom = (a: string, b: string) => { setPreset(''); setRange([a, b]) }
  const csv = () => list && downloadCsv(`icon-staff-work-${from}-to-${to}.csv`, [['Staff', 'Service', 'Type', 'Times done', 'Amount'], ...list.flatMap(p => p.items.map(i => [p.name, i.name, i.group_name, i.qty, i.amount])), [], ['Staff', 'Day', 'Services', 'Customers', 'Amount'], ...list.flatMap(p => p.days.map(d => [p.name, d.day, d.services, d.customers, d.amount]))])
  return (
    <>
      <div className="head"><h1>{owner ? 'Staff work' : 'My work'}</h1>{owner && <button className="btn small ghost" disabled={!list} onClick={csv}>Download for Excel (CSV)</button>}</div>
      <div className="filters">
        <div className="chips static">{PRESETS.map(([l, f]) => <button key={l} className={preset === l ? 'on' : ''} aria-pressed={preset === l} onClick={() => { setPreset(l); setRange(f()) }}>{l}</button>)}</div>
        <label>From<input type="date" value={from} max={to} onChange={e => custom(e.target.value, to)} /></label><label>To<input type="date" value={to} min={from} onChange={e => custom(from, e.target.value)} /></label>
      </div>
      {err && <p className="error">{err}</p>}
      {!list ? !err && <Loading /> : <div className="work-grid">{list.map(p => (
        <section key={p.id} className="card"><h2>{p.name}</h2>
          <p className="count"><b>{p.services}</b><span>{p.services === 1 ? 'service' : 'services'} done</span></p>
          <p className="sub">{n(p.customers, 'customer')} · {rupees(p.amount)} of work</p>
          {!p.services ? <p className="hint">Nothing marked as done in this period.</p> : <>
            <table className="data"><thead><tr><th>Service</th><th>Times</th><th>Amount</th></tr></thead><tbody>{p.items.map(i => <tr key={i.name + i.group_name}><td>{i.name}<small>{i.group_name}</small></td><td>{i.qty}</td><td>{rupees(i.amount)}</td></tr>)}</tbody></table>
            {from !== to && <details><summary>Day by day</summary><table className="data"><thead><tr><th>Day</th><th>Services</th><th>Amount</th></tr></thead><tbody>{p.days.map(d => <tr key={d.day}><td>{shortDay(d.day)}</td><td>{d.services}</td><td>{rupees(d.amount)}</td></tr>)}</tbody></table></details>}
            <details><summary>Customer by customer</summary><ul className="jobs">{p.jobs.map(j => <li key={j.bill_no}><p><b>{j.customer_name}</b> · {rupees(j.amount)}{!j.paid && ' · not paid yet'}</p><p>{j.work}</p><small>#{j.bill_no} · {from !== to && shortDay(new Date(j.done_at).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' })) + ', '}{time(j.done_at)}</small></li>)}</ul></details>
          </>}
        </section>))}</div>}
    </>
  )
}
