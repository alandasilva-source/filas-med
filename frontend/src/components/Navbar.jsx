import React, { useEffect, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  ClipboardList,
  History,
  LogIn,
  LogOut,
  Monitor,
  ShieldCheck,
  Users,
  Wifi,
  WifiOff,
  FileSearch,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import socket from '../services/socket';

export default function Navbar({ onOpenPrivacy }) {
  const { user, isAuthenticated, isAdmin, isStaff, logout } = useAuth();
  const navigate = useNavigate();
  const [connected, setConnected] = useState(socket.connected);

  useEffect(() => {
    const onConnect = () => setConnected(true);
    const onDisconnect = () => setConnected(false);
    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
    };
  }, []);

  const handleLogout = () => {
    logout();
    navigate('/painel');
  };

  const navLinkClass = ({ isActive }) =>
    `inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
      isActive
        ? 'bg-sky-50 text-sky-700'
        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
    }`;

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="flex items-center gap-4">
          <Link to="/painel" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-600 text-white shadow-sm">
              <Activity className="h-5 w-5" />
            </div>
            <div>
              <span className="block text-base font-extrabold leading-tight tracking-tight text-slate-900">
                FilaMed
              </span>
              <span className="block text-[11px] font-medium text-slate-500">
                Gestão de Filas Hospitalares
              </span>
            </div>
          </Link>

          <span
            className={`hidden items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold sm:inline-flex ${
              connected
                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                : 'border-amber-200 bg-amber-50 text-amber-700'
            }`}
            title="Status da conexão em tempo real (WebSocket)"
          >
            {connected ? <Wifi className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />}
            {connected ? 'Tempo Real Ativo' : 'Reconectando...'}
          </span>
        </div>

        <nav className="flex flex-wrap items-center gap-1">
          <NavLink to="/painel" className={navLinkClass}>
            <Monitor className="h-4 w-4" />
            Painel Público
          </NavLink>

          {isStaff && (
            <NavLink to="/operacao" className={navLinkClass}>
              <ClipboardList className="h-4 w-4" />
              Gestão de Fila
            </NavLink>
          )}

          {isAdmin && (
            <>
              <NavLink to="/dashboard" className={navLinkClass}>
                <BarChart3 className="h-4 w-4" />
                Dashboard
              </NavLink>
              <NavLink to="/historico" className={navLinkClass}>
                <History className="h-4 w-4" />
                Histórico
              </NavLink>
              <NavLink to="/auditoria" className={navLinkClass}>
                <FileSearch className="h-4 w-4" />
                Auditoria
              </NavLink>
              <NavLink to="/usuarios" className={navLinkClass}>
                <Users className="h-4 w-4" />
                Usuários
              </NavLink>
            </>
          )}
        </nav>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenPrivacy}
            className="inline-flex items-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-800 hover:bg-teal-100"
          >
            <ShieldCheck className="h-4 w-4" />
            Privacidade (LGPD)
          </button>

          {isAuthenticated ? (
            <div className="flex items-center gap-2">
              <div className="hidden text-right md:block">
                <p className="text-xs font-bold text-slate-800">{user.name}</p>
                <p className="text-[11px] font-medium text-slate-500">
                  {user.role === 'ADMIN' ? 'Administrador' : 'Profissional de Saúde'}
                </p>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                <LogOut className="h-4 w-4" />
                Sair
              </button>
            </div>
          ) : (
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-sky-700"
            >
              <LogIn className="h-4 w-4" />
              Acesso Equipe
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
