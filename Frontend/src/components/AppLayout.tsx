import { NavLink, Outlet } from 'react-router-dom'
import {
  Activity,
  Apple,
  BarChart3,
  Bell,
  BookOpen,
  ChefHat,
  LayoutDashboard,
  Leaf,
  Package,
  ShieldCheck,
} from 'lucide-react'
import { ThemeToggle } from './ThemeToggle.tsx'
import { LiveToastStack } from './LiveToastStack.tsx'
import { useDogodki } from '../context/DogodkiContext.tsx'
import { navLinkActive, navLinkClass, navLinkIdle } from './ui.ts'

const mainNavItems = [
  { to: '/', label: 'Pregled', icon: LayoutDashboard, end: true },
  { to: '/zaloga', label: 'Domača zaloga', icon: Package, end: false },
  { to: '/prehrana', label: 'Hranilna tabela', icon: Apple, end: false },
  { to: '/recepti', label: 'Recepti', icon: BookOpen, end: false },
  { to: '/ai-asistent', label: 'Pametni kuhar', icon: ChefHat, end: false },
]

const insightsNavItems = [
  { to: '/obvestila', label: 'Obvestila', icon: Bell, end: false },
  { to: '/odprti-podatki', label: 'Odpadna hrana', icon: BarChart3, end: false },
  { to: '/grpc', label: 'Spremljanje v živo', icon: Activity, end: false },
  { to: '/cevi', label: 'Analiza tveganja', icon: ShieldCheck, end: false },
]

const mobileNavItems = [
  { to: '/', label: 'Pregled', icon: LayoutDashboard, end: true },
  { to: '/zaloga', label: 'Zaloga', icon: Package, end: false },
  { to: '/recepti', label: 'Recepti', icon: BookOpen, end: false },
  { to: '/obvestila', label: 'Obvestila', icon: Bell, end: false },
  { to: '/ai-asistent', label: 'Kuhar', icon: ChefHat, end: false },
]

export function AppLayout() {
  const { neprebrana, ssePovezano, status } = useDogodki()
  const vZivoAktivno = ssePovezano && (status?.brokerDosegljiv ?? false)

  const renderLink = ({
    to,
    label,
    icon: Icon,
    end,
  }: {
    to: string
    label: string
    icon: typeof Package
    end: boolean
  }) => (
    <NavLink
      key={to}
      to={to}
      end={end}
      className={({ isActive }) => `${navLinkClass} ${isActive ? navLinkActive : navLinkIdle}`}
    >
      {({ isActive }) => (
        <>
          {isActive && (
            <span
              aria-hidden="true"
              className="absolute left-0 top-1/2 h-4 w-[3px] -translate-y-1/2 rounded-r-full bg-primary"
            />
          )}
          <Icon
            size={17}
            strokeWidth={isActive ? 2.1 : 1.8}
            className={`shrink-0 transition-colors ${isActive ? 'text-primary' : 'text-muted group-hover:text-fg'}`}
          />
          <span className="flex-1 truncate">{label}</span>
          {to === '/obvestila' && neprebrana > 0 && (
            <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-primary px-1.5 py-0.5 text-[11px] font-semibold leading-none text-primary-fg">
              {neprebrana > 99 ? '99+' : neprebrana}
            </span>
          )}
          {to === '/obvestila' && neprebrana === 0 && vZivoAktivno && (
            <span
              title="Obvestila v živo aktivna"
              className="h-2 w-2 shrink-0 rounded-full bg-primary/80"
            />
          )}
        </>
      )}
    </NavLink>
  )

  return (
    <div className="flex min-h-screen bg-bg text-fg">
      {/* Leva stranska navigacija */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-border/80 bg-sidebar px-3.5 py-5 md:flex">
        <div className="mb-6 flex items-center gap-2.5 px-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary-soft text-primary">
            <Leaf size={17} strokeWidth={2.2} />
          </span>
          <div className="leading-tight">
            <div className="text-[15px] font-semibold tracking-tight text-fg">PantryPal</div>
            <div className="text-[11px] text-muted">Pametna shramba</div>
          </div>
        </div>

        <nav aria-label="Glavna navigacija" className="flex flex-1 flex-col gap-5 overflow-y-auto">
          <div>
            <p className="mb-1.5 px-3 text-[11px] font-medium uppercase tracking-wider text-muted/70">
              Kuhinja
            </p>
            <div className="flex flex-col gap-0.5">{mainNavItems.map(renderLink)}</div>
          </div>

          <div>
            <p className="mb-1.5 px-3 text-[11px] font-medium uppercase tracking-wider text-muted/70">
              Vpogledi in analiza
            </p>
            <div className="flex flex-col gap-0.5">{insightsNavItems.map(renderLink)}</div>
          </div>
        </nav>

        <div className="mt-4 flex items-center justify-between border-t border-border/70 px-2 pt-3.5">
          <ThemeToggle />
        </div>
      </aside>

      {/* Glavna vsebina */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-5 pb-24 pt-7 md:px-10 md:py-9">
        <Outlet />
      </main>

      {/* Globalna obvestila v živo (toast) */}
      <LiveToastStack />

      {/* Mobilna spodnja navigacija */}
      <nav
        className="fixed bottom-0 left-0 right-0 z-50 flex justify-around overflow-x-auto border-t border-border bg-sidebar/95 px-1.5 pt-1.5 pb-[calc(6px+env(safe-area-inset-bottom))] backdrop-blur-md md:hidden"
        aria-label="Mobilna navigacija"
      >
        {mobileNavItems.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `relative flex min-w-14 flex-col items-center gap-0.5 rounded-lg px-2 py-1.5 text-[10.5px] font-medium no-underline transition-colors ${
                isActive ? 'text-primary' : 'text-muted'
              }`
            }
          >
            <Icon size={18} />
            {to === '/obvestila' && neprebrana > 0 && (
              <span className="absolute right-2 top-1 h-2 w-2 rounded-full bg-primary" />
            )}
            <span className="truncate">{label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
