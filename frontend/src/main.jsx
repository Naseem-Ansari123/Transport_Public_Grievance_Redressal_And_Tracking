import React from 'react'; import { createRoot } from 'react-dom/client';
import { BrowserRouter, Routes, Route, NavLink, Link, Navigate, Outlet } from 'react-router-dom';
import { LogOut, LayoutDashboard, PlusCircle, FileText, CheckCircle2, Copy, Layers, Clock, Map } from 'lucide-react'; import { user } from './lib.jsx'; import * as P from './pages.jsx'; import './index.css';
const NAV = { citizen: [['/app','Dashboard'],['/submit','Submit complaint'],['/complaints','My complaints'],['/verify','Verify fixes']],
  admin: [['/app','Dashboard'],['/complaints','Complaints'],['/duplicates','Duplicates'],['/incidents','Incidents'],['/sla','SLA'],['/map','Map']],
  officer: [['/app','Dashboard'],['/incidents','Assigned incidents']] };
const ICON = { '/app': LayoutDashboard, '/submit': PlusCircle, '/complaints': FileText, '/verify': CheckCircle2, '/duplicates': Copy, '/incidents': Layers, '/sla': Clock, '/map': Map };
function Shell() {
  const u = user(); if (!u) return <Navigate to="/login" />;
  return <div className="min-h-screen md:flex"><aside className="bg-slate-900 p-4 text-white md:sticky md:top-0 md:flex md:h-screen md:w-64 md:flex-col">
    <Link to="/app" className="block text-2xl font-extrabold">Jan<span className="text-red-500">Connect</span></Link>
    <p className="mb-4 text-xs capitalize text-slate-400">{u.role} panel</p>
    <nav className="flex gap-1 overflow-x-auto md:flex-col">{NAV[u.role].map(([to, t]) => { const I = ICON[to]; return <NavLink key={to} to={to} className={({ isActive }) => `flex items-center gap-3 whitespace-nowrap rounded-xl px-3 py-2.5 text-sm font-medium ${isActive ? 'bg-red-600' : 'text-slate-300 hover:bg-slate-800'}`}><I size={18} />{t}</NavLink>; })}</nav>
    <div className="mt-3 border-t border-slate-700 pt-3 md:mt-auto"><p className="text-sm font-semibold">{u.name}</p><button className="mt-1 flex cursor-pointer items-center gap-2 text-sm text-slate-400 hover:text-white" onClick={() => { sessionStorage.clear(); location.assign('/'); }}><LogOut size={16} />Log out</button></div>
  </aside><main className="min-w-0 flex-1 p-4 md:p-8"><div className="mx-auto max-w-5xl space-y-5"><Outlet /></div></main></div>;
}
const only = (el, ...roles) => roles.includes(user()?.role) ? el : <Navigate to="/app" />;
function App() {
  const R = (path, C, ...roles) => <Route path={path} element={<Guard roles={roles}><C /></Guard>} />;
  return <Routes><Route path="/" element={<P.Landing />} /><Route path="/login" element={<P.Login />} /><Route path="/admin/login" element={<P.Login key="a" role="admin" />} /><Route path="/officer/login" element={<P.Login key="o" role="officer" />} /><Route path="/register" element={<P.Login register />} />
    <Route element={<Shell />}>{R('/app', P.Dashboard, 'citizen','admin','officer')}{R('/submit', P.Submit, 'citizen')}{R('/complaints', P.Complaints, 'citizen','admin')}{R('/complaints/:id', P.Complaint, 'citizen','admin')}{R('/verify', P.Verify, 'citizen')}{R('/duplicates', P.Duplicates, 'admin')}{R('/incidents', P.Incidents, 'admin','officer')}{R('/incidents/:id', P.Incident, 'citizen','admin','officer')}{R('/sla', P.Sla, 'admin')}{R('/map', P.MapPage, 'admin')}</Route>
    <Route path="*" element={<Navigate to="/" />} /></Routes>;
}
function Guard({ roles, children }) { return only(children, ...roles); }
createRoot(document.getElementById('root')).render(<BrowserRouter><App /></BrowserRouter>);
