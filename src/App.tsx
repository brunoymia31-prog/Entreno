import { HashRouter, NavLink, Route, Routes, useLocation } from 'react-router-dom'
import Home from './pages/Home'
import Workout from './pages/Workout'
import { RoutineEdit, RoutineList } from './pages/Routines'
import { HistoryList, WorkoutDetail } from './pages/History'
import Progress from './pages/Progress'
import Settings from './pages/Settings'
import { RestTimerBar } from './components/RestTimer'

const tabs = [
  { to: '/', label: 'Entrenar', d: 'M6 7v10M18 7v10M3 10v4M21 10v4M6 12h12' },
  { to: '/rutinas', label: 'Rutinas', d: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01' },
  { to: '/historial', label: 'Historial', d: 'M12 8v4l3 2M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5' },
  { to: '/progreso', label: 'Progreso', d: 'M3 20h18M6 16l4-5 4 3 5-7' },
]

function Nav() {
  const { pathname } = useLocation()
  if (pathname.startsWith('/entreno/')) return null
  return (
    <nav className="fixed bottom-0 inset-x-0 z-30 bg-zinc-950/95 backdrop-blur border-t border-zinc-900 pb-safe">
      <div className="grid grid-cols-4 max-w-lg mx-auto">
        {tabs.map((t) => (
          <NavLink key={t.to} to={t.to} end={t.to === '/'}
            className={({ isActive }) => `flex flex-col items-center gap-0.5 py-2 text-[11px] ${isActive ? 'text-lime-400' : 'text-zinc-500'}`}>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={t.d} /></svg>
            {t.label}
          </NavLink>
        ))}
      </div>
    </nav>
  )
}

export default function App() {
  return (
    <HashRouter>
      <main className="max-w-lg mx-auto min-h-dvh pb-24">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/entreno/:id" element={<Workout />} />
          <Route path="/rutinas" element={<RoutineList />} />
          <Route path="/rutinas/:id" element={<RoutineEdit />} />
          <Route path="/historial" element={<HistoryList />} />
          <Route path="/historial/:id" element={<WorkoutDetail />} />
          <Route path="/progreso" element={<Progress />} />
          <Route path="/ajustes" element={<Settings />} />
        </Routes>
      </main>
      <RestTimerBar />
      <Nav />
    </HashRouter>
  )
}
