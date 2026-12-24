// Browser fixture: real PlannerSheet and savePlanner; isolated localStorage stands in for sync.
import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Context, type UI } from '../app/ui'
import { PlannerSheet } from '../app/planner'
import { initial, type State } from '../lib/model'
function Fixture() {
  const [s, set] = useState<State>(() => JSON.parse(localStorage.getItem('qa-plan') || 'null') || initial())
  const noop = () => {}
  const ui: UI = {
    s, pilot: true, status: 'saved', now: '2027-01-01', d: '2027-01-01',
    update(fn) { const next = fn(s); localStorage.setItem('qa-plan', JSON.stringify(next)); set(next); return true },
    recovery: async () => '', pick: noop, open: noop, toast: noop, go: noop, name: 'Synthetic QA',
    account: 'fixture', photos: {}, savePhotos: async () => {}, exportFile: noop, change: noop,
  }
  return <Context.Provider value={ui}><PlannerSheet /></Context.Provider>
}
createRoot(document.getElementById('root')!).render(<Fixture />)
