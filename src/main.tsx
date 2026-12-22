import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Link, Navigate, Route, Routes } from 'react-router-dom'
import '@fontsource/cardo/400.css'
import '@fontsource/cardo/700.css'
import '@fontsource/cardo/400-italic.css'
import '@fontsource/poppins/latin-400.css'
import '@fontsource/poppins/latin-500.css'
import '@fontsource/poppins/latin-600.css'
import './style.css'
import { AuthProvider } from './auth'
import { UIProvider } from './ui'
import Home from './pages/Home'
import ServiceMenu from './pages/ServiceMenu'
import VisitPage from './pages/Visit'
import { Login, Setup } from './pages/Login'
import Shell from './pages/Shell'
import Board from './pages/Board'
import Work from './pages/Work'
import Bills from './pages/Bills'
import MenuAdmin from './pages/MenuAdmin'
import StaffAdmin from './pages/StaffAdmin'
import Reports from './pages/Reports'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <UIProvider>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/s/:slug" element={<ServiceMenu />} />
            <Route path="/visit/:token" element={<VisitPage />} />
            <Route path="/login" element={<Login />} />
            <Route path="/setup" element={<Setup />} />
            <Route path="/app" element={<Shell />}>
              <Route index element={<Board />} />
              <Route path="work" element={<Work />} />
              <Route path="bills" element={<Bills />} />
              <Route path="menu" element={<MenuAdmin />} />
              <Route path="staff" element={<StaffAdmin />} />
              <Route path="reports" element={<Reports />} />
              <Route path="*" element={<Navigate to="/app" replace />} />
            </Route>
            <Route path="*" element={<main className="narrow center"><h1>Page not found</h1><Link className="btn" to="/">Go to the salon page</Link></main>} />
          </Routes>
        </UIProvider>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
)
