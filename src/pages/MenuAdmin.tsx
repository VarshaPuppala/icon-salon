import { useCallback, useEffect, useState } from 'react'
import { db, priceLabel, run, type Category, type Service } from '../lib'
import { Loading, Modal, msg, useUI } from '../ui'

type Draft = Partial<Service> & { category_id: number }

export default function MenuAdmin() {
  const { toast, ask } = useUI()
  const [cats, setCats] = useState<Category[]>([])
  const [list, setList] = useState<Service[] | null>(null)
  const [find, setFind] = useState(''), [cat, setCat] = useState(0)
  const [edit, setEdit] = useState<Draft | null>(null)
  const load = useCallback(() => Promise.all([run(db.from('categories').select('*').order('sort')), run(db.from('menu_items').select('*').order('sort').order('id'))])
    .then(([c, s]) => { setCats(c); setList(s) }).catch(e => toast(msg(e), true)),
  // eslint-disable-next-line react-hooks/exhaustive-deps
  [])
  useEffect(() => { load() }, [load])
  if (!list) return <Loading />
  const q = find.trim().toLowerCase()
  const shown = list.filter(s => (!cat || s.category_id === cat) && (!q || (s.name + ' ' + s.group_name).toLowerCase().includes(q)))
  const toggle = async (s: Service) => { const { error } = await db.from('menu_items').update({ is_active: !s.is_active }).eq('id', s.id); if (error) toast(error.message, true); load() }
  return (
    <>
      <div className="head"><h1>Menu</h1><button className="btn small" onClick={() => setEdit({ category_id: cat || cats[0].id })}>Add service</button></div>
      <div className="filters">
        <label className="grow">Search<input type="search" value={find} placeholder="Service name" onChange={e => setFind(e.target.value)} /></label>
        <label>Section<select value={cat} onChange={e => setCat(Number(e.target.value))}><option value={0}>All sections</option>{cats.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
      </div>
      {cats.filter(c => !cat || c.id === cat).map(c => {
        const items = shown.filter(s => s.category_id === c.id)
        if (!items.length && (q || (!cat && c.name !== 'Tattoos'))) return null
        return <section key={c.id} className="admin-cat"><h2>{c.name}</h2>
          {!items.length && <p className="empty">Nothing here yet, so customers don't see this section. <button className="link" onClick={() => setEdit({ category_id: c.id })}>Add the first one</button></p>}
          <ul className="rows">{items.map(s => <li key={s.id} className={s.is_active ? '' : 'off'}><div className="r">
            {s.image_url && <img src={s.image_url} alt="" className="thumb" />}
            <span className="main"><b>{s.name}</b><small>{s.group_name}{s.note && ' · ' + s.note}</small></span>
            <span className="side"><b>{priceLabel(s)}</b><span className="row tight">
              <button className="link" onClick={() => toggle(s)}>{s.is_active ? 'Hide' : 'Show'}</button>
              <button className="link" onClick={() => setEdit(s)}>Edit</button>
              <button className="link danger" onClick={() => ask({ title: `Delete ${s.name}?`, text: 'It will be removed from the menu for good. Old bills keep it. To take it off for a while, use Hide.', action: 'Delete', danger: true, onYes: async () => { const { error } = await db.from('menu_items').delete().eq('id', s.id); if (error) throw new Error(error.message); toast('Service deleted.'); load() } })}>Delete</button>
            </span></span></div></li>)}</ul></section>
      })}
      {q && !shown.length && <p className="empty">No service matches “{find}”.</p>}
      {edit && <Edit d={edit} cats={cats} groups={[...new Set(list.map(s => s.group_name))]} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); toast('Menu saved.'); load() }} />}
    </>
  )
}

/** Shrinks a phone photo before upload so the menu stays fast. */
async function shrink(file: File): Promise<Blob> {
  const img = await createImageBitmap(file), k = Math.min(1, 800 / Math.max(img.width, img.height))
  const c = Object.assign(document.createElement('canvas'), { width: Math.round(img.width * k), height: Math.round(img.height * k) })
  c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
  return new Promise((ok, no) => c.toBlob(b => (b ? ok(b) : no(new Error('Could not read this photo.'))), 'image/jpeg', 0.82))
}

function Edit({ d, cats, groups, onClose, onSaved }: { d: Draft; cats: Category[]; groups: string[]; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState({ name: d.name ?? '', category_id: d.category_id, group_name: d.group_name ?? '', price: String(d.price ?? ''), price_max: String(d.price_max ?? ''), is_flexible: d.is_flexible ?? false, note: d.note ?? '' })
  const [photo, setPhoto] = useState<File | null>(null), [drop, setDrop] = useState(false)
  const [err, setErr] = useState(''), [busy, setBusy] = useState(false)
  async function save(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setErr('')
    try {
      const max = f.is_flexible && f.price_max ? Number(f.price_max) : null
      if (max !== null && max <= Number(f.price)) throw new Error('The highest price must be more than the starting price.')
      let image_url = drop ? null : d.image_url ?? null
      if (photo) {
        const blob = await shrink(photo).catch(() => { throw new Error('Could not read this photo. Try a JPG or PNG.') })
        const path = crypto.randomUUID() + '.jpg'
        const up = await db.storage.from('menu').upload(path, blob, { contentType: 'image/jpeg' })
        if (up.error) throw new Error('Photo upload failed. ' + up.error.message)
        image_url = db.storage.from('menu').getPublicUrl(path).data.publicUrl
      }
      const row = { name: f.name.trim(), category_id: f.category_id, group_name: f.group_name.trim(), price: Number(f.price), price_max: max, is_flexible: f.is_flexible, note: f.note.trim(), image_url }
      const { error } = d.id ? await db.from('menu_items').update(row).eq('id', d.id) : await db.from('menu_items').insert({ ...row, sort: 1000 })
      if (error) throw new Error(error.message)
      onSaved()
    } catch (e) { setErr(msg(e)); setBusy(false) }
  }
  return (
    <Modal title={d.id ? 'Edit service' : 'Add service'} onClose={onClose}>
      <form onSubmit={save}>
        <label>Name<input required maxLength={80} value={f.name} onChange={e => setF({ ...f, name: e.target.value })} /></label>
        <div className="two"><label>Section<select value={f.category_id} onChange={e => setF({ ...f, category_id: Number(e.target.value) })}>{cats.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
          <label>Heading<input list="groups" maxLength={60} value={f.group_name} onChange={e => setF({ ...f, group_name: e.target.value })} /></label><datalist id="groups">{groups.map(g => <option key={g} value={g} />)}</datalist></div>
        <label className="check"><input type="checkbox" checked={f.is_flexible} onChange={e => setF({ ...f, is_flexible: e.target.checked })} />Starting price. Staff set the final price.</label>
        <div className="two"><label>{f.is_flexible ? 'Starts at (₹)' : 'Price (₹)'}<input type="number" required min={0} max={1000000} step={1} inputMode="numeric" value={f.price} onChange={e => setF({ ...f, price: e.target.value })} /></label>
          {f.is_flexible && <label>Highest (₹, optional)<input type="number" min={1} max={1000000} step={1} inputMode="numeric" value={f.price_max} onChange={e => setF({ ...f, price_max: e.target.value })} /></label>}</div>
        <label>Small note (optional)<input maxLength={80} placeholder="Per streak" value={f.note} onChange={e => setF({ ...f, note: e.target.value })} /></label>
        <label>Photo (optional)<input type="file" accept="image/*" onChange={e => setPhoto(e.target.files?.[0] ?? null)} /></label>
        {d.image_url && !photo && <label className="check"><input type="checkbox" checked={drop} onChange={e => setDrop(e.target.checked)} />Remove the current photo</label>}
        {err && <p className="error" role="alert">{err}</p>}
        <div className="row end"><button type="button" className="btn ghost" onClick={onClose}>Go back</button><button className="btn" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button></div>
      </form>
    </Modal>
  )
}
