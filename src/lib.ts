import { createClient } from '@supabase/supabase-js'

// These two values are public by design: the database rules decide what they can do.
const URL_ = import.meta.env.VITE_SUPABASE_URL || 'https://uovswskggtmegvjwimgz.supabase.co'
const KEY = import.meta.env.VITE_SUPABASE_KEY || 'sb_publishable_rWr4g-pzzwkbkx8SBNqLQQ_bN-rATZv'
export const db = createClient(URL_, KEY)

export type Status = 'waiting' | 'in_service' | 'done' | 'cancelled'
export type Staff = { id: string; name: string; title: string; slug: string; is_active: boolean; sort: number }
export type Category = { id: number; name: string; tagline: string; image_url: string | null; sort: number }
export type Service = {
  id: number; category_id: number; group_name: string; name: string; price: number; price_max: number | null
  is_flexible: boolean; note: string; image_url: string | null; is_active: boolean; sort: number
}
export type Item = {
  id: number; name: string; group_name: string; price: number; qty: number; line_total: number
  is_flexible: boolean; min_price?: number; max_price?: number | null
}
export type Order = {
  id: string; bill_no: number; token: string; staff_id: string; customer_name: string; phone: string | null
  status: Status; discount: number; payment_method: string | null; paid_total: number | null; paid_at: string | null
  created_at: string; order_items: Item[]
}
export type Visit = Omit<Order, 'id' | 'staff_id' | 'phone' | 'order_items'> & {
  staff_name: string; staff_title: string; staff_slug: string; ahead: number; items: Item[]
}

export const STATUS: Record<Status, string> = { waiting: 'Waiting', in_service: 'In service', done: 'Done', cancelled: 'Cancelled' }
export const rupees = (n: number) => '₹' + n.toLocaleString('en-IN')
export const priceLabel = (s: { price: number; price_max?: number | null; is_flexible: boolean }) =>
  s.price_max ? `${rupees(s.price)} – ${s.price_max.toLocaleString('en-IN')}` : (s.is_flexible ? 'from ' : '') + rupees(s.price)
export const sum = (items: Item[]) => items.reduce((t, i) => t + i.line_total, 0)

const TZ = 'Asia/Kolkata'
export const time = (iso: string) => new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', timeZone: TZ })
export const dateTime = (iso: string) => new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: TZ })
/** Calendar date in India as YYYY-MM-DD, `back` days ago. */
export const day = (back = 0) => new Date(Date.now() - back * 864e5).toLocaleDateString('en-CA', { timeZone: TZ })
export const shortDay = (d: string) => new Date(d + 'T12:00:00Z').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' })

/** Turns Supabase's { data, error } into a value or a thrown Error. */
export async function run<T>(q: PromiseLike<{ data: T; error: { message: string; code?: string } | null }>): Promise<NonNullable<T>> {
  const { data, error } = await q
  if (error) throw new Error(/fetch|network/i.test(error.message) ? 'No connection. Check your internet and try again.' : error.message)
  return data as NonNullable<T>
}

export async function callFunction(name: string, body: object) {
  const { data, error } = await db.functions.invoke(name, { body })
  if (error) {
    let message = 'Something went wrong. Please try again.'
    try { message = (await (error as { context: Response }).context.json()).error || message } catch { /* keep default */ }
    throw new Error(message)
  }
  return data
}

export function downloadCsv(name: string, rows: (string | number | null)[][]) {
  const cell = (v: string | number | null) => {
    let s = String(v ?? '')
    if (typeof v === 'string' && /^[=+\-@\t]/.test(s)) s = "'" + s // stop Excel running text as a formula
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  const url = URL.createObjectURL(new Blob(['\ufeff' + rows.map(r => r.map(cell).join(',')).join('\n')], { type: 'text/csv' }))
  const a = Object.assign(document.createElement('a'), { href: url, download: name })
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
