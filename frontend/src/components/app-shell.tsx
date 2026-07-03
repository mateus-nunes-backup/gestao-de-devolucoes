'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '@/components/auth-provider';
import type { Permission } from '@/lib/api';

const STORAGE_KEY = 'retorna-sidebar-collapsed';

const navItems = [
  { href: '/', label: 'Painel', icon: HomeIcon, permission: 'dashboard.view' as Permission },
  { href: '/records', label: 'Devoluções', icon: ReturnsIcon, permission: 'records.view' as Permission },
  { href: '/import', label: 'Importar', icon: UploadIcon, permission: 'import.manage' as Permission },
  { href: '/settings', label: 'Configurações', icon: DatabaseIcon, permission: 'settings.view' as Permission },
] as const;

const routePermissions: Array<{ match: (pathname: string) => boolean; permission: Permission }> = [
  { match: (pathname) => pathname === '/', permission: 'dashboard.view' },
  { match: (pathname) => pathname.startsWith('/records'), permission: 'records.view' },
  { match: (pathname) => pathname.startsWith('/import'), permission: 'import.manage' },
  { match: (pathname) => pathname.startsWith('/settings'), permission: 'settings.view' },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, loading, logout, hasPermission } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  const visibleNavItems = useMemo(() => navItems.filter((item) => hasPermission(item.permission)), [hasPermission]);

  useEffect(() => {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === '1') setCollapsed(true);
  }, []);

  useEffect(() => {
    window.localStorage.setItem(STORAGE_KEY, collapsed ? '1' : '0');
  }, [collapsed]);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (loading) return;
    if (!user && pathname !== '/login') {
      router.replace('/login');
      return;
    }
    if (user && pathname === '/login') {
      router.replace('/');
      return;
    }

    if (!user) return;
    const rule = routePermissions.find((item) => item.match(pathname));
    if (!rule || hasPermission(rule.permission)) return;

    const fallback = navItems.find((item) => hasPermission(item.permission))?.href || '/login';
    router.replace(fallback);
  }, [hasPermission, loading, pathname, router, user]);

  if (pathname === '/login') {
    return <>{children}</>;
  }

  if (loading || !user) {
    return (
      <div className="grid min-h-screen place-items-center bg-[#f5f7fb]">
        <div className="rounded-2xl border border-[#e5eaf2] bg-white px-6 py-5 text-sm text-[#667085] shadow">Validando sessão...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen lg:flex">
      <div
        className={`fixed inset-0 z-30 bg-[#081022]/45 transition-opacity lg:hidden ${mobileOpen ? 'opacity-100' : 'pointer-events-none opacity-0'}`}
        onClick={() => setMobileOpen(false)}
      />

      <aside
        className={[
          'fixed inset-y-0 left-0 z-40 flex w-[280px] flex-col border-r border-white/8 bg-[var(--color-sidebar)] text-white',
          'transition-transform duration-300 ease-out lg:translate-x-0',
          mobileOpen ? 'translate-x-0' : '-translate-x-full',
          collapsed ? 'lg:w-[88px]' : 'lg:w-64',
        ].join(' ')}
      >
        <div className={`flex items-center border-b border-white/8 px-4 py-4 ${collapsed ? 'lg:justify-center' : 'justify-between'}`}>
          <div className="flex min-w-0 items-center gap-3">
            <div className="grid h-11 w-11 place-items-center rounded-2xl bg-gradient-to-br from-[#ffd06f] via-[#ea8f4d] to-[#c35633] text-lg font-black text-[#0c152c] shadow-[0_12px_30px_rgba(234,143,77,0.28)]">
              GD
            </div>
            <div className={`${collapsed ? 'lg:hidden' : ''}`}>
              <strong className="block text-sm tracking-[0.02em]">Gestão Danny</strong>
              <span className="block text-[11px] text-[#aeb9da]">Gestão de devoluções</span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="grid h-9 w-9 place-items-center rounded-xl border border-white/10 text-[#c7d1ef] hover:bg-white/5 lg:hidden"
            aria-label="Fechar menu"
          >
            <CloseIcon />
          </button>
        </div>

        <div className="flex items-center justify-between px-4 py-3">
          <span className={`text-[10px] font-extrabold uppercase tracking-[0.28em] text-[#7f90c8] ${collapsed ? 'lg:hidden' : ''}`}>Navegação</span>
          <button
            type="button"
            onClick={() => setCollapsed((value) => !value)}
            className="hidden h-9 w-9 place-items-center rounded-xl border border-white/10 text-[#c7d1ef] hover:bg-white/5 lg:grid"
            aria-label={collapsed ? 'Expandir sidebar' : 'Recolher sidebar'}
          >
            <ChevronIcon collapsed={collapsed} />
          </button>
        </div>

        <nav className="flex flex-1 flex-col gap-1 px-3" aria-label="Navegação principal">
          {visibleNavItems.map((item) => {
            const active = item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
            const Icon = item.icon;

            return (
              <Link
                key={item.href}
                href={item.href}
                className={[
                  'group flex items-center rounded-2xl px-3 py-3 text-sm transition-all',
                  collapsed ? 'lg:justify-center lg:px-0' : '',
                  active
                    ? 'bg-[linear-gradient(135deg,rgba(82,102,230,0.28),rgba(52,72,189,0.16))] text-white shadow-[inset_0_0_0_1px_rgba(135,153,255,0.22)]'
                    : 'text-[#bfc8e5] hover:bg-[#182448] hover:text-white',
                ].join(' ')}
                title={collapsed ? item.label : undefined}
              >
                <span
                  className={[
                    'grid h-10 w-10 place-items-center rounded-xl transition-colors',
                    active ? 'bg-white/10 text-[#dfe6ff]' : 'text-[#8ea0e8] group-hover:text-[#dfe6ff]',
                  ].join(' ')}
                >
                  <Icon />
                </span>
                <span className={`min-w-0 ${collapsed ? 'lg:hidden' : 'ml-3'}`}>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className={`mx-3 mb-3 rounded-2xl border border-white/8 bg-white/5 p-4 ${collapsed ? 'lg:px-0 lg:text-center' : ''}`}>
          <div className="mb-2 flex items-center gap-2 justify-center lg:justify-start">
            <div className="h-2.5 w-2.5 rounded-full bg-[#4bdda1] shadow-[0_0_0_5px_rgba(75,221,161,0.14)]" />
            <strong className={`text-xs ${collapsed ? 'lg:hidden' : ''}`}>{user.name}</strong>
          </div>
          <span className={`block text-[11px] text-[#aeb9da] ${collapsed ? 'lg:hidden' : ''}`}>
            {user.role === 'admin' ? 'Administrador com acesso total.' : 'Usuário padrão com acesso restrito.'}
          </span>
          <button
            type="button"
            onClick={() => {
              logout();
              router.replace('/login');
            }}
            className={`mt-3 w-full rounded-xl border border-white/10 px-3 py-2 text-xs font-bold text-[#dfe6ff] hover:bg-white/8 ${collapsed ? 'lg:hidden' : ''}`}
          >
            Sair
          </button>
        </div>
      </aside>

      <div className={`min-h-screen flex-1 transition-[padding] duration-300 ${collapsed ? 'lg:pl-[88px]' : 'lg:pl-64'}`}>
        <header className="sticky top-0 z-20 border-b border-[#e6ebf5] bg-[#f5f7fb]/90 backdrop-blur">
          <div className="flex items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="grid h-11 w-11 place-items-center rounded-2xl border border-[#d9e0f0] bg-white text-[#314163] shadow-sm lg:hidden"
                aria-label="Abrir menu"
              >
                <MenuIcon />
              </button>
              <div>
                <p className="text-[10px] font-extrabold uppercase tracking-[0.28em] text-[#ea8f4d]">Gestão Danny</p>
                <p className="text-sm text-[#5f6c86]">Operação de pós-venda</p>
              </div>
            </div>
            <div className="hidden items-center gap-3 lg:flex">
              <div className="text-right">
                <strong className="block text-sm text-[#1f2937]">{user.name}</strong>
                <span className="block text-[11px] text-[#667085]">@{user.username}</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  logout();
                  router.replace('/login');
                }}
                className="rounded-xl border border-[#d9dfeb] bg-white px-3 py-2 text-xs font-bold text-[#49526a] hover:bg-[#f9faff]"
              >
                Sair
              </button>
            </div>
          </div>
        </header>

        <main className="min-w-0 px-4 py-5 sm:px-6 lg:px-8 lg:py-8">{children}</main>
      </div>
    </div>
  );
}

function HomeIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 10.5 12 3l9 7.5" />
      <path d="M5.5 9.5V20h13V9.5" />
      <path d="M9.5 20v-5.5h5V20" />
    </svg>
  );
}

function ReturnsIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M7 7h8a5 5 0 1 1 0 10H6" />
      <path d="m9 11-4 4 4 4" />
    </svg>
  );
}

function UploadIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 16V5" />
      <path d="m7.5 9.5 4.5-4.5 4.5 4.5" />
      <path d="M4 19.5h16" />
    </svg>
  );
}

function DatabaseIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <ellipse cx="12" cy="5.5" rx="7" ry="3.5" />
      <path d="M5 5.5v6c0 1.93 3.13 3.5 7 3.5s7-1.57 7-3.5v-6" />
      <path d="M5 11.5v6c0 1.93 3.13 3.5 7 3.5s7-1.57 7-3.5v-6" />
    </svg>
  );
}

function MenuIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden="true">
      <path d="M4 7h16M4 12h16M4 17h16" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden="true">
      <path d="M6 6l12 12M18 6 6 18" />
    </svg>
  );
}

function ChevronIcon({ collapsed }: { collapsed: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className={`h-5 w-5 transition-transform ${collapsed ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m15 5-7 7 7 7" />
    </svg>
  );
}
