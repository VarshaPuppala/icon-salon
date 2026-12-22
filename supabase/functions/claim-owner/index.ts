// Creates the one and only owner login. Needs the one-time setup code, and stops
// working as soon as an owner exists.
import { createClient } from 'npm:@supabase/supabase-js@2'

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type' }
const reply = (status: number, body: object) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  try {
    const { code, name, email, password } = await req.json()
    if (typeof code !== 'string' || typeof name !== 'string' || typeof email !== 'string' || typeof password !== 'string') return reply(400, { error: 'Fill in every field.' })
    if (password.length < 8) return reply(400, { error: 'Use a password of 8 or more characters.' })
    const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } })
    const { data: ok, error } = await admin.rpc('check_setup_code', { p_code: code })
    if (error) throw error
    if (!ok) return reply(403, { error: 'This setup code is wrong or was already used.' })
    const made = await admin.auth.admin.createUser({ email, password, email_confirm: true })
    if (made.error) return reply(400, { error: made.error.message })
    const saved = await admin.from('profiles').insert({ user_id: made.data.user.id, role: 'owner', name: name.trim().slice(0, 60), email: made.data.user.email })
    if (saved.error) { await admin.auth.admin.deleteUser(made.data.user.id); return reply(409, { error: 'An owner login already exists.' }) }
    return reply(200, { ok: true })
  } catch (e) { console.error(e); return reply(500, { error: 'Something went wrong. Please try again.' }) }
})
