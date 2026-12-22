import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { db } from './lib'

export type Me = { user_id: string; email: string; name: string; role: 'owner' | 'staff'; staff_id: string | null }
type State = { me: Me | null; loading: boolean; noAccess: boolean }
const Ctx = createContext<State>(null!)
export const useAuth = () => useContext(Ctx)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [uid, setUid] = useState<string | null | undefined>(undefined)
  const [state, setState] = useState<State>({ me: null, loading: true, noAccess: false })
  useEffect(() => {
    db.auth.getSession().then(({ data }) => setUid(data.session?.user.id ?? null))
    const { data } = db.auth.onAuthStateChange((_e, s) => setUid(s?.user.id ?? null))
    return () => data.subscription.unsubscribe()
  }, [])
  useEffect(() => {
    if (uid === undefined) return
    if (!uid) return setState({ me: null, loading: false, noAccess: false })
    setState(s => ({ ...s, loading: true }))
    let live = true
    db.from('profiles').select('user_id,email,name,role,staff_id').eq('user_id', uid).maybeSingle()
      .then(({ data }) => { if (live) setState({ me: data as Me | null, loading: false, noAccess: !data }) })
    return () => { live = false }
  }, [uid])
  return <Ctx.Provider value={state}>{children}</Ctx.Provider>
}
