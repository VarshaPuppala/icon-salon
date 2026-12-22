// Lets the owner create a staff member's login or set a new password for it.
import { createClient } from 'npm:@supabase/supabase-js@2'

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type' }
const reply = (status: number, body: object) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  try {
    const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } })
    // Who is calling? Only the owner may continue.
    const { data: who } = await admin.auth.getUser((req.headers.get('Authorization') ?? '').replace(/^Bearer /i, ''))
    if (!who?.user) return reply(401, { error: 'Please log in again.' })
    const { data: caller } = await admin.from('profiles').select('role').eq('user_id', who.user.id).maybeSingle()
    if (caller?.role !== 'owner') return reply(403, { error: 'Only the owner can do this.' })

    const { staff_id, email, password } = await req.json()
    if (typeof staff_id !== 'string' || typeof email !== 'string' || typeof password !== 'string') return reply(400, { error: 'Fill in every field.' })
    if (password.length < 8) return reply(400, { error: 'Use a password of 8 or more characters.' })
    const { data: staff } = await admin.from('staff').select('id').eq('id', staff_id).maybeSingle()
    if (!staff) return reply(404, { error: 'Staff member not found.' })

    const { data: existing } = await admin.from('profiles').select('user_id').eq('staff_id', staff_id).maybeSingle()
    if (existing) {
      const { error } = await admin.auth.admin.updateUserById(existing.user_id, { password })
      return error ? reply(400, { error: error.message }) : reply(200, { ok: true })
    }
    const made = await admin.auth.admin.createUser({ email, password, email_confirm: true })
    if (made.error) return reply(400, { error: made.error.message })
    const saved = await admin.from('profiles').insert({ user_id: made.data.user.id, role: 'staff', staff_id, email: made.data.user.email })
    if (saved.error) { await admin.auth.admin.deleteUser(made.data.user.id); return reply(400, { error: 'Could not save this login.' }) }
    return reply(200, { ok: true })
  } catch (e) { console.error(e); return reply(500, { error: 'Something went wrong. Please try again.' }) }
})
