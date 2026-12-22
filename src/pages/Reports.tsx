import { useEffect, useState } from 'react'
import { day, db, downloadCsv, rupees, run, shortDay } from '../lib'
import { Loading, msg } from '../ui'

type Row = { name: string; sales: number; bills: number }
type Report = { sales: number; bills: number; discount: number; cancelled: number; unpaid: number; by_day: { day: string; sales: number; bills: number }[]; by_staff: Row[]; by_method: Row[]; top_services: { name: string; group_name: string; qty: number; sales: number }[] }
const PRESETS: [string, () => [string, string]][] = [['Today', () => [day(), day()]], ['Last 7 days', () => [day(6), day()]], ['This month', () => [day().slice(0, 8) + '01', day()]]]

export default function Reports() {
  const [preset, setPreset] = useState('Today')
  const [[from, to], setRange] = useState<[string, string]>([day(), day()])
  const [r, setR] = useState<Report | null>(null), [err, setErr] = useState('')
  useEffect(() => {
    if (!from || !to) return
    let live = true
    setErr('')
    run(db.rpc('sales_report', { p_from: from, p_to: to })).then(d => { if (live) setR(d as Report) }).catch(e => { if (live) setErr(msg(e)) })
    return () => { live = false }
  }, [from, to])
  const custom = (a: string, b: string) => { setPreset(''); setRange([a, b]) }
  const csv = () => r && downloadCsv(`icon-sales-${from}-to-${to}.csv`, [['Day', 'Sales', 'Bills'], ...r.by_day.map(d => [d.day, d.sales, d.bills]), [], ['Staff', 'Sales', 'Bills'], ...r.by_staff.map(d => [d.name, d.sales, d.bills]), [], ['Top services', 'Sales', 'Quantity'], ...r.top_services.map(d => [d.name, d.sales, d.qty])])
  return (
    <>
      <div className="head"><h1>Sales</h1><button className="btn small ghost" disabled={!r} onClick={csv}>Download for Excel (CSV)</button></div>
      <div className="filters">
        <div className="chips static">{PRESETS.map(([l, f]) => <button key={l} className={preset === l ? 'on' : ''} aria-pressed={preset === l} onClick={() => { setPreset(l); setRange(f()) }}>{l}</button>)}</div>
        <label>From<input type="date" value={from} max={to} onChange={e => custom(e.target.value, to)} /></label><label>To<input type="date" value={to} min={from} onChange={e => custom(from, e.target.value)} /></label>
      </div>
      {err && <p className="error">{err}</p>}
      {!r ? !err && <Loading /> : <>
        <dl className="tiles"><div className="lead"><dt>Sales</dt><dd>{rupees(r.sales)}</dd></div><div><dt>Paid bills</dt><dd>{r.bills}</dd></div><div><dt>Average bill</dt><dd>{rupees(r.bills ? Math.round(r.sales / r.bills) : 0)}</dd></div><div><dt>Discounts given</dt><dd>{rupees(r.discount)}</dd></div><div><dt>Still to collect now</dt><dd>{rupees(r.unpaid)}</dd></div><div><dt>Cancelled</dt><dd>{r.cancelled}</dd></div></dl>
        {r.by_day.length > 1 && <Chart data={r.by_day} />}
        {!r.bills ? <p className="empty">No paid bills in this period yet.</p> : <div className="cols">
          <Table title="By staff member" head={['Staff', 'Bills', 'Sales']} rows={r.by_staff.map(s => [s.name, s.bills, rupees(s.sales)])} />
          <Table title="Top 5 services" note="Before discount" head={['Service', 'Qty', 'Sales']} rows={r.top_services.map(s => [s.name, s.qty, rupees(s.sales)])} />
          <Table title="How they paid" head={['Method', 'Bills', 'Sales']} rows={r.by_method.map(s => [s.name === 'upi' ? 'UPI' : s.name[0].toUpperCase() + s.name.slice(1), s.bills, rupees(s.sales)])} />
          {r.by_day.length > 1 && <Table title="Day by day" head={['Day', 'Bills', 'Sales']} rows={[...r.by_day].reverse().filter(d => d.bills).map(d => [shortDay(d.day), d.bills, rupees(d.sales)])} />}
        </div>}
      </>}
    </>
  )
}

const Table = ({ title, note, head, rows }: { title: string; note?: string; head: string[]; rows: (string | number)[][] }) => (
  <section className="card"><h2>{title}</h2>{note && <p className="hint">{note}</p>}<table className="data"><thead><tr>{head.map(h => <th key={h}>{h}</th>)}</tr></thead><tbody>{rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}>{c}</td>)}</tr>)}</tbody></table></section>
)

/** One bar per day. Hover, tap or focus a bar to read it. */
function Chart({ data }: { data: Report['by_day'] }) {
  const [on, setOn] = useState<number | null>(null)
  const top = Math.max(...data.map(d => d.sales), 1)
  const unit = 10 ** Math.floor(Math.log10(top)), max = [1, 2, 5, 10].map(k => k * unit).find(v => v >= top)!
  const every = Math.ceil(data.length / 7), d = on === null ? null : data[on]
  return (
    <section className="card chart"><h2>Sales per day</h2>
      <p className="readout" aria-live="polite">{d ? <><b>{rupees(d.sales)}</b> on {shortDay(d.day)}, {d.bills} {d.bills === 1 ? 'bill' : 'bills'}</> : 'Tap a bar to see the day.'}</p>
      <div className="plot"><div className="grid"><span>{rupees(max)}</span><span>{rupees(max / 2)}</span><span>₹0</span></div>
        <div className="bars" onMouseLeave={() => setOn(null)}>{data.map((x, i) => (
          <button key={x.day} aria-label={`${shortDay(x.day)}: ${rupees(x.sales)}`} className={on === i ? 'on' : ''} onMouseEnter={() => setOn(i)} onFocus={() => setOn(i)} onClick={() => setOn(i)}>
            <i style={{ height: (x.sales / max) * 100 + '%' }} /><em>{i % every === 0 ? shortDay(x.day) : ''}</em></button>))}</div></div>
    </section>
  )
}
