import { HashRouter, NavLink, Route, Routes, useLocation } from 'react-router-dom'
import Today from './pages/Today'
import AddFood from './pages/AddFood'
import { FoodEdit, FoodsPage, RecipeEdit } from './pages/Foods'
import Progress from './pages/Progress'
import Goals from './pages/Goals'
import Settings from './pages/Settings'

const tabs = [
  { to: '/', label: 'Diario', d: 'M4 5h16M4 12h16M4 19h10' },
  { to: '/alimentos', label: 'Alimentos', d: 'M12 21c-4 0-7-3-7-8 0-3 2-6 5-6 1 0 1.5.5 2 .5s1-.5 2-.5c3 0 5 3 5 6 0 5-3 8-7 8zM12 7c0-2 1-4 3-4' },
  { to: '/progreso', label: 'Progreso', d: 'M3 20h18M6 16l4-5 4 3 5-7' },
  { to: '/objetivos', label: 'Objetivos', d: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 12h.01' },
]

function Nav() {
  const { pathname } = useLocation()
  if (!['/', '/alimentos', '/progreso', '/objetivos'].includes(pathname)) return null
  return (
    <nav className="fixed bottom-0 inset-x-0 z-30 bg-zinc-950/95 backdrop-blur border-t border-zinc-900 pb-safe">
      <div className="grid grid-cols-4 max-w-lg mx-auto">
        {tabs.map((t) => (
          <NavLink key={t.to} to={t.to} end={t.to === '/'}
            className={({ isActive }) => `flex flex-col items-center gap-0.5 py-2 text-[11px] ${isActive ? 'text-orange-400' : 'text-zinc-500'}`}>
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
          <Route path="/" element={<Today />} />
          <Route path="/anadir" element={<AddFood />} />
          <Route path="/alimentos" element={<FoodsPage />} />
          <Route path="/alimentos/:id" element={<FoodEdit />} />
          <Route path="/recetas/:id" element={<RecipeEdit />} />
          <Route path="/progreso" element={<Progress />} />
          <Route path="/objetivos" element={<Goals />} />
          <Route path="/ajustes" element={<Settings />} />
        </Routes>
      </main>
      <Nav />
    </HashRouter>
  )
}
