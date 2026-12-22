import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { STATUS, type Status } from './lib'

type Ask = { title: string; text: string; action: string; danger?: boolean; onYes: () => Promise<unknown> | unknown }
const Ctx = createContext<{ toast: (m: string, bad?: boolean) => void; ask: (a: Ask) => void }>(null!)
export const useUI = () => useContext(Ctx)
export const msg = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong.')

export function UIProvider({ children }: { children: ReactNode }) {
  const [t, setT] = useState<{ m: string; bad?: boolean } | null>(null)
  const [a, setA] = useState<Ask | null>(null)
  const [busy, setBusy] = useState(false)
  const timer = useRef(0)
  const toast = (m: string, bad?: boolean) => { setT({ m, bad }); clearTimeout(timer.current); timer.current = window.setTimeout(() => setT(null), 4000) }
  const yes = async () => {
    setBusy(true)
    try { await a!.onYes(); setA(null) } catch (e) { toast(msg(e), true) } finally { setBusy(false) }
  }
  return (
    <Ctx.Provider value={{ toast, ask: setA }}>
      {children}
      {a && (
        <Modal title={a.title} onClose={() => setA(null)}>
          <p>{a.text}</p>
          <div className="row end">
            <button className="btn ghost" onClick={() => setA(null)}>Go back</button>
            <button className={'btn ' + (a.danger ? 'danger' : '')} disabled={busy} onClick={yes}>{a.action}</button>
          </div>
        </Modal>
      )}
      <div className="toast-wrap" role="status">{t && <div className={'toast' + (t.bad ? ' bad' : '')}>{t.m}</div>}</div>
    </Ctx.Provider>
  )
}

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { ref.current?.showModal() }, [])
  return (
    <dialog ref={ref} className="modal" aria-label={title} onCancel={e => { e.preventDefault(); onClose() }}
      onMouseDown={e => { if (e.target === ref.current) onClose() }}>
      <div className="modal-in"><h2>{title}</h2>{children}</div>
    </dialog>
  )
}

export const Pill = ({ s, paid }: { s: Status; paid?: boolean }) => <span className={'pill ' + (paid ? 'paid' : s)}>{paid ? 'Paid' : STATUS[s]}</span>
export const Loading = () => <p className="empty">Loading…</p>
export const Logo = ({ w = 150 }: { w?: number }) => <img src="/Bold-removebg-preview.png" width={w} alt="ICON Salon and Tattoos" className="logo" />
