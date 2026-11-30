import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Activity,
  Apple,
  ArrowRight,
  BarChart3,
  BookOpen,
  ChefHat,
  Check,
  Clock,
  Package,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react'
import {
  badgeDanger,
  badgeNeutral,
  badgePrimary,
  badgeSecondary,
  cardClass,
  secondaryButtonClass,
} from '../components/ui.ts'
import type { ZunanjiVirStatus } from '../domain/naloga6And7.ts'
import { viriService } from '../services/naloga6And7Service.ts'

const kitchenSections = [
  {
    icon: Package,
    title: 'Domača zaloga',
    text: 'Pregled vseh živil v shrambi, sledenje rokom uporabe ter hitro dodajanje in urejanje.',
    to: '/zaloga',
    accent: 'primary' as const,
  },
  {
    icon: Apple,
    title: 'Hranilna tabela',
    text: 'Preveri energijsko vrednost, makrohranila in oceno Nutri-Score ter dodaj izdelek v zalogo.',
    to: '/prehrana',
    accent: 'secondary' as const,
  },
  {
    icon: BookOpen,
    title: 'Recepti',
    text: 'Odkrij nove ideje za kuhanje ter si shrani in oceni svoje najljubše jedi na enem mestu.',
    to: '/recepti',
    accent: 'primary' as const,
  },
  {
    icon: ChefHat,
    title: 'Pametni kuhar',
    text: 'Predlogi obrokov glede na tvoja trenutna živila v shrambi, čas priprave in želje.',
    to: '/ai-asistent',
    accent: 'secondary' as const,
  },
]

const insightSections = [
  {
    icon: BarChart3,
    title: 'Odpadna hrana',
    text: 'Pregled trendov in deležev zavržene hrane v Sloveniji po posameznih letih in izvorih.',
    to: '/odprti-podatki',
  },
  {
    icon: Activity,
    title: 'Spremljanje v živo',
    text: 'Hitro filtriranje kategorij, statistika rokov uporabe in sprotno opozarjanje na kritična živila.',
    to: '/grpc',
  },
  {
    icon: ShieldCheck,
    title: 'Analiza tveganja',
    text: 'Ocena tveganja zavrženja hrane, prioritetni načrt porabe in predlog nakupovalnega seznama.',
    to: '/cevi',
  },
]

const PRIJAZNA_IMENA_VIROV: Record<string, { naziv: string; opis: string }> = {
  kulinarika_scraper: {
    naziv: 'Zbirka receptov',
    opis: 'Osveževanje sezonskih in domačih receptov',
  },
  surs_pcaxis: {
    naziv: 'Statistika odpadne hrane',
    opis: 'Uradni letni podatki za Slovenijo',
  },
  open_food_facts_rest: {
    naziv: 'Katalog hranilnih vrednosti',
    opis: 'Podatki o živilih, makrohranilih in črtnih kodah',
  },
  google_gemini_llm: {
    naziv: 'Pametni kuhar',
    opis: 'Priprava prilagojenih predlogov obrokov',
  },
  pantrypal_grpc: {
    naziv: 'Spremljanje zaloge v živo',
    opis: 'Sprotni izračuni in opozorila o rokih uporabe',
  },
  pantrypal_named_pipe: {
    naziv: 'Analizator tveganja',
    opis: 'Ocena porabe in pametni nakupovalni seznam',
  },
}

function statusOznaka(status: string): { razred: string; besedilo: string } {
  const s = (status || '').toUpperCase()
  if (s === 'AŽURNO' || s === 'AKTIVNO') {
    return { razred: badgePrimary, besedilo: 'Osveženo' }
  }
  if (s === 'PREDPOMNJENO' || s === 'PRIPRAVLJENO') {
    return { razred: badgeSecondary, besedilo: 'Pripravljeno' }
  }
  if (s === 'USTAVLJENO' || s === 'NEDOSTOPNO' || s === 'MANJKA_KLJUC') {
    return { razred: badgeNeutral, besedilo: 'V pripravljenosti' }
  }
  return { razred: badgeDanger, besedilo: 'Potrebuje osvežitev' }
}

export function DashboardPage() {
  const hour = new Date().getHours()
  const greeting = hour < 12 ? 'Dobro jutro' : hour < 18 ? 'Dober dan' : 'Dober večer'

  const [viri, setViri] = useState<ZunanjiVirStatus[]>([])
  const [osvezujem, setOsvezujem] = useState(false)
  const [obvestilo, setObvestilo] = useState<string | null>(null)

  const naloziVire = useCallback(async () => {
    try {
      const data = await viriService.getStatus()
      setViri(data)
    } catch {
      // tiho, če strežnik trenutno ni dosegljiv
    }
  }, [])

  useEffect(() => {
    void naloziVire()
  }, [naloziVire])

  useEffect(() => {
    if (!obvestilo) return
    const timer = window.setTimeout(() => setObvestilo(null), 3200)
    return () => window.clearTimeout(timer)
  }, [obvestilo])

  const osveziVseVire = async () => {
    setOsvezujem(true)
    try {
      const data = await viriService.osveziVse()
      setViri(data)
      setObvestilo('Vsi podatki so bili uspešno osveženi.')
    } finally {
      setOsvezujem(false)
    }
  }

  return (
    <div className="space-y-8">
      {/* Pozdravna glava */}
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-[26px] font-semibold tracking-tight text-fg">{greeting}</h1>
          <p className="mt-1 text-sm text-muted">
            Tvoj pregled shrambe, receptov in uporabnih vpogledov za manj zavržene hrane.
          </p>
        </div>
        <button
          type="button"
          disabled={osvezujem}
          onClick={() => void osveziVseVire()}
          className={secondaryButtonClass}
        >
          <RefreshCw size={15} className={osvezujem ? 'animate-spin' : ''} />
          {osvezujem ? 'Osvežujem podatke…' : 'Osveži podatke'}
        </button>
      </header>

      {/* Glavni sklopi – Kuhinja */}
      <section aria-labelledby="sekcija-kuhinja" className="space-y-3.5">
        <h2
          id="sekcija-kuhinja"
          className="text-xs font-semibold uppercase tracking-wider text-muted"
        >
          Kuhinja in shramba
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {kitchenSections.map(({ icon: Icon, title, text, to, accent }) => (
            <Link
              key={to}
              to={to}
              className={`${cardClass} group flex flex-col justify-between gap-4 text-fg no-underline hover:border-primary/50 hover:bg-surface-hover/40 hover:no-underline`}
            >
              <div className="flex items-start justify-between gap-3">
                <span
                  className={`inline-flex h-10 w-10 items-center justify-center rounded-xl ${
                    accent === 'primary'
                      ? 'bg-primary-soft text-primary'
                      : 'bg-secondary-soft text-secondary'
                  }`}
                >
                  <Icon size={20} strokeWidth={1.9} />
                </span>
                <ArrowRight
                  size={16}
                  className="text-muted/60 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-primary"
                />
              </div>
              <div>
                <h3 className="text-[16px] font-semibold text-fg">{title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-muted">{text}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Sekundarni sklopi – Vpogledi in analiza */}
      <section aria-labelledby="sekcija-vpogledi" className="space-y-3.5">
        <h2
          id="sekcija-vpogledi"
          className="text-xs font-semibold uppercase tracking-wider text-muted"
        >
          Vpogledi in analiza
        </h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {insightSections.map(({ icon: Icon, title, text, to }) => (
            <Link
              key={to}
              to={to}
              className={`${cardClass} group flex flex-col justify-between gap-3 text-fg no-underline hover:border-muted/55 hover:bg-surface-hover/40 hover:no-underline`}
            >
              <div className="flex items-center justify-between">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-surface-elevated text-secondary">
                  <Icon size={18} strokeWidth={1.9} />
                </span>
                <ArrowRight
                  size={15}
                  className="text-muted/50 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-fg"
                />
              </div>
              <div>
                <h3 className="text-[15px] font-semibold text-fg">{title}</h3>
                <p className="mt-1 text-xs leading-relaxed text-muted">{text}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Pregled svežine povezanih podatkov */}
      <section aria-labelledby="sekcija-svezina" className={cardClass}>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2
              id="sekcija-svezina"
              className="flex items-center gap-2 text-[15px] font-semibold text-fg"
            >
              <Clock size={16} className="text-primary" />
              Svežina povezanih podatkov
            </h2>
            <p className="mt-0.5 text-xs text-muted">
              Podatki se samodejno posodabljajo v rednih časovnih razmikih ali na tvojo zahtevo.
            </p>
          </div>
        </div>

        {viri.length === 0 ? (
          <p className="text-sm text-muted">
            Stanje povezanih virov se prikaže takoj, ko je vzpostavljena povezava s strežnikom.
          </p>
        ) : (
          <div className="divide-y divide-border-subtle">
            {viri.map((v) => {
              const prijazno = PRIJAZNA_IMENA_VIROV[v.kodaVira]
              const badge = statusOznaka(v.status)
              return (
                <div
                  key={v.kodaVira}
                  className="flex flex-col justify-between gap-2 py-3 first:pt-1 last:pb-1 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-fg">
                        {prijazno?.naziv ?? v.naziv}
                      </span>
                      <span className="hidden text-xs text-muted sm:inline">
                        · {prijazno?.opis ?? v.tehnologija}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-xs text-muted">{v.sporocilo}</p>
                  </div>

                  <div className="flex shrink-0 items-center gap-3">
                    <span className="text-xs tabular-nums text-muted">
                      {v.zadnjaOsvezitev
                        ? new Date(v.zadnjaOsvezitev).toLocaleTimeString('sl-SI', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })
                        : '—'}
                    </span>
                    <span className={badge.razred}>{badge.besedilo}</span>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </section>

      {obvestilo && (
        <div
          role="status"
          className="animate-fade-slide-up fixed bottom-6 right-6 z-50 flex items-center gap-2.5 rounded-xl border border-primary/35 bg-surface px-4 py-3 text-sm font-medium text-fg shadow-modal"
        >
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary-soft text-primary">
            <Check size={14} strokeWidth={2.5} />
          </span>
          <span>{obvestilo}</span>
        </div>
      )}
    </div>
  )
}
