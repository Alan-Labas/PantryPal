import { useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  BookOpen,
  CheckCheck,
  CheckCircle2,
  Clock,
  Package,
  Radio,
  RefreshCw,
  Send,
  ShieldAlert,
  Trash2,
} from 'lucide-react'
import { useDogodki } from '../context/DogodkiContext.tsx'
import type { DogodekSporocilo } from '../domain/dogodki.ts'
import {
  badgeDanger,
  badgeNeutral,
  badgePrimary,
  badgeSecondary,
  badgeWarning,
  buttonClass,
  cardClass,
  dangerGhostButtonClass,
  ghostButtonClass,
  inputClass,
  labelClass,
  secondaryButtonClass,
  selectClass,
} from '../components/ui.ts'

type FilterTip = 'vsi' | 'zaloga' | 'opozorilo' | 'recept'

const filterMožnosti: { id: FilterTip; label: string }[] = [
  { id: 'vsi', label: 'Vsa' },
  { id: 'zaloga', label: 'Domača zaloga' },
  { id: 'opozorilo', label: 'Opozorila o rokih' },
  { id: 'recept', label: 'Recepti' },
]

function oblikujCas(iso: string | null): string {
  if (!iso) return 'pravkar'
  const datum = new Date(iso)
  if (Number.isNaN(datum.getTime())) return ''
  return datum.toLocaleTimeString('sl-SI', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
}

function slogDogodka(dogodek: DogodekSporocilo) {
  if (dogodek.resnost === 'nevarnost') {
    return {
      iconBox: 'bg-danger-soft text-danger',
      badge: badgeDanger,
      badgeLabel: 'Potekel rok',
      Icon: ShieldAlert,
    }
  }
  if (dogodek.resnost === 'opozorilo') {
    return {
      iconBox: 'bg-warning-soft text-warning',
      badge: badgeWarning,
      badgeLabel: 'Opozorilo',
      Icon: AlertTriangle,
    }
  }
  if (dogodek.kategorija === 'recept') {
    return {
      iconBox: 'bg-secondary-soft text-secondary',
      badge: badgeSecondary,
      badgeLabel: 'Recepti',
      Icon: BookOpen,
    }
  }
  if (dogodek.resnost === 'uspeh') {
    return {
      iconBox: 'bg-primary-soft text-primary',
      badge: badgePrimary,
      badgeLabel: 'Shramba',
      Icon: CheckCircle2,
    }
  }
  return {
    iconBox: 'bg-secondary-soft text-secondary',
    badge: badgeNeutral,
    badgeLabel: 'Zaloga',
    Icon: Package,
  }
}

export function ObvestilaPage() {
  const {
    dogodki,
    status,
    ssePovezano,
    neprebrana,
    nalaganje,
    napaka,
    oznaciVsaPrebrana,
    osveziZgodovino,
    preveriRoke,
    posljiOpomnik,
    pocistiZgodovino,
  } = useDogodki()

  const [filter, setFilter] = useState<FilterTip>('vsi')
  const [pragDni, setPragDni] = useState<number>(3)
  const [preverjam, setPreverjam] = useState(false)
  const [pregledPovratna, setPregledPovratna] = useState<string | null>(null)

  const [naslov, setNaslov] = useState('')
  const [opis, setOpis] = useState('')
  const [kategorijaOpomnika, setKategorijaOpomnika] = useState<'zaloga' | 'opozorilo'>('zaloga')
  const [posiljam, setPosiljam] = useState(false)
  const [opomnikPovratna, setOpomnikPovratna] = useState<string | null>(null)

  const filtriraniDogodki = useMemo(() => {
    if (filter === 'vsi') return dogodki
    return dogodki.filter((d) => d.kategorija === filter)
  }, [dogodki, filter])

  const steviloPoKategoriji = useMemo(() => {
    return {
      vsi: dogodki.length,
      zaloga: dogodki.filter((d) => d.kategorija === 'zaloga').length,
      opozorilo: dogodki.filter((d) => d.kategorija === 'opozorilo').length,
      recept: dogodki.filter((d) => d.kategorija === 'recept').length,
    }
  }, [dogodki])

  const obPreveriRoke = async () => {
    setPreverjam(true)
    setPregledPovratna(null)
    const res = await preveriRoke(pragDni)
    if (res) {
      setPregledPovratna(
        res.objavljenihOpozoril > 0
          ? `Pregledanih ${res.pregledanihZivil} živil – najdenih ${res.objavljenihOpozoril} opozoril.`
          : `Pregledanih ${res.pregledanihZivil} živil – vsa živila imajo varen rok.`
      )
    }
    setPreverjam(false)
  }

  const obPosljiOpomnik = async (e: FormEvent) => {
    e.preventDefault()
    if (!naslov.trim() || !opis.trim()) return
    setPosiljam(true)
    setOpomnikPovratna(null)
    const ok = await posljiOpomnik(naslov.trim(), opis.trim(), kategorijaOpomnika)
    if (ok) {
      setNaslov('')
      setOpis('')
      setOpomnikPovratna('Obvestilo je bilo poslano vsem odprtim oknom.')
    }
    setPosiljam(false)
  }

  const brokerOk = status?.brokerDosegljiv ?? false

  return (
    <div className="flex flex-col gap-6">
      {/* Glava strani */}
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-semibold tracking-tight text-fg">Obvestila</h1>
            <span className={ssePovezano && brokerOk ? badgePrimary : badgeWarning}>
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  ssePovezano && brokerOk ? 'bg-primary' : 'bg-warning'
                }`}
              />
              {ssePovezano && brokerOk
                ? 'Povezano v živo'
                : ssePovezano
                  ? 'Čakam na posrednik sporočil'
                  : 'Vzpostavljanje povezave…'}
            </span>
          </div>
          <p className="mt-1 text-sm text-muted">
            Sprotna obvestila o spremembah v shrambi, shranjenih receptih in rokih uporabe brez
            osveževanja strani.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void osveziZgodovino()}
            className={secondaryButtonClass}
          >
            <RefreshCw size={15} />
            Osveži stanje
          </button>
          <button
            type="button"
            disabled={preverjam}
            onClick={() => void obPreveriRoke()}
            className={`${buttonClass} !w-auto`}
          >
            <Clock size={15} />
            {preverjam ? 'Preverjam…' : 'Preveri roke uporabe'}
          </button>
        </div>
      </header>

      {/* Opozorilo, če RabbitMQ kontejner ne teče */}
      {status && !status.brokerDosegljiv && (
        <div className="flex flex-col gap-2 rounded-xl border border-warning/35 bg-warning-soft p-4 text-sm text-fg sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <AlertTriangle size={18} className="mt-0.5 shrink-0 text-warning" />
            <div>
              <p className="font-semibold text-fg">Posrednik obvestil trenutno ni dosegljiv</p>
              <p className="mt-0.5 text-xs text-muted">
                Za sprotno pošiljanje in sprejemanje dogodkov zaženi lokalne storitve z ukazom{' '}
                <code className="rounded bg-surface px-1.5 py-0.5 text-fg">
                  docker compose up -d
                </code>
                , nato osveži stanje.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void osveziZgodovino()}
            className={`${secondaryButtonClass} shrink-0`}
          >
            Preveri znova
          </button>
        </div>
      )}

      {napaka && (
        <div className="rounded-xl border border-danger/35 bg-danger-soft px-4 py-3 text-sm text-danger">
          {napaka}
        </div>
      )}

      {/* 3 pregledne metrične kartice */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className={cardClass}>
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted">Dogodki shrambe in receptov</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary-soft text-primary">
              <Package size={16} />
            </span>
          </div>
          <div className="mt-2.5 text-2xl font-semibold tracking-tight text-fg">
            {status?.steviloZaloga ?? 0}
          </div>
          <p className="mt-1 truncate text-xs text-muted">
            Vrsta: <span className="text-fg/80">pantrypal.zaloga.dogodki</span>
          </p>
        </div>

        <div className={cardClass}>
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted">Opozorila o rokih uporabe</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-warning-soft text-warning">
              <AlertTriangle size={16} />
            </span>
          </div>
          <div className="mt-2.5 text-2xl font-semibold tracking-tight text-fg">
            {status?.steviloOpozoril ?? 0}
          </div>
          <p className="mt-1 truncate text-xs text-muted">
            Vrsta: <span className="text-fg/80">pantrypal.opozorila.roki</span>
          </p>
        </div>

        <div className={cardClass}>
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted">Aktivni pogledi v živo</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-secondary-soft text-secondary">
              <Radio size={16} />
            </span>
          </div>
          <div className="mt-2.5 text-2xl font-semibold tracking-tight text-fg">
            {status?.aktivniOdjemalci ?? (ssePovezano ? 1 : 0)}
          </div>
          <p className="mt-1 text-xs text-muted">Samodejna sinhronizacija med zavihki</p>
        </div>
      </section>

      {/* Glavni dvodelni prikaz: levo dnevnik v živo, desno sprožanje dogodkov */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Levo: Dnevnik obvestil v živo */}
        <section className={`${cardClass} flex flex-col gap-4 lg:col-span-8`}>
          <div className="flex flex-col gap-3 border-b border-border/70 pb-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-1.5">
              {filterMožnosti.map(({ id, label }) => {
                const aktiven = filter === id
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setFilter(id)}
                    className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg px-3 text-xs font-medium transition-colors ${
                      aktiven
                        ? 'bg-primary-soft text-primary'
                        : 'text-muted hover:bg-surface-hover hover:text-fg'
                    }`}
                  >
                    <span>{label}</span>
                    <span className="rounded-full bg-bg/70 px-1.5 py-0.5 text-[11px] text-muted">
                      {steviloPoKategoriji[id]}
                    </span>
                  </button>
                )
              })}
            </div>

            <div className="flex items-center gap-1.5">
              {neprebrana > 0 && (
                <button
                  type="button"
                  onClick={oznaciVsaPrebrana}
                  className={ghostButtonClass}
                >
                  <CheckCheck size={14} />
                  Označi prebrano
                </button>
              )}
              {dogodki.length > 0 && (
                <button
                  type="button"
                  onClick={() => void pocistiZgodovino()}
                  className={dangerGhostButtonClass}
                >
                  <Trash2 size={14} />
                  Počisti
                </button>
              )}
            </div>
          </div>

          {nalaganje ? (
            <div className="py-12 text-center text-sm text-muted">Nalagam obvestila…</div>
          ) : filtriraniDogodki.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-bg/40 px-6 py-12 text-center">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-surface-elevated text-muted">
                <Bell size={20} />
              </span>
              <h2 className="mt-3.5 text-sm font-semibold text-fg">
                Trenutno ni nobenega obvestila
              </h2>
              <p className="mt-1 max-w-md text-xs leading-relaxed text-muted">
                Dodaj, uredi ali izbriši živilo v Domači zalogi, shrani priljubljen recept, klikni
                »Preveri roke uporabe« ali pošlji hiter opomnik na desni. Nova sporočila se bodo
                prikazala samodejno.
              </p>
              <Link
                to="/zaloga"
                className={`${secondaryButtonClass} mt-4 no-underline hover:no-underline`}
              >
                Odpri Domačo zalogo
                <ArrowRight size={14} />
              </Link>
            </div>
          ) : (
            <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
              {filtriraniDogodki.map((d) => {
                const { iconBox, badge, badgeLabel, Icon } = slogDogodka(d)
                return (
                  <li
                    key={d.id}
                    className="animate-fade-slide-up flex items-start gap-3.5 rounded-xl border border-border/80 bg-bg/55 p-3.5 transition-colors hover:border-border hover:bg-surface-elevated/60"
                  >
                    <span
                      className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${iconBox}`}
                    >
                      <Icon size={17} />
                    </span>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-sm font-semibold text-fg">{d.naslov}</h3>
                          <span className={badge}>{badgeLabel}</span>
                        </div>
                        <time className="text-xs tabular-nums text-muted">
                          {oblikujCas(d.casObdelave ?? d.casNastanka)}
                        </time>
                      </div>

                      <p className="mt-1 text-[13.5px] leading-relaxed text-fg/90">{d.opis}</p>

                      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px] text-muted">
                        <span>Vir: {d.virKomponenta}</span>
                        <span>·</span>
                        <span>Vrsta: {d.vrsta}</span>
                        {d.usmerjevalniKljuc && (
                          <>
                            <span>·</span>
                            <span>Ključ: {d.usmerjevalniKljuc}</span>
                          </>
                        )}
                      </div>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </section>

        {/* Desno: Sprožanje pregleda rokov + ročni opomnik */}
        <aside className="flex flex-col gap-5 lg:col-span-4">
          {/* Kartica 1: Pregled rokov uporabe */}
          <div className={cardClass}>
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-warning-soft text-warning">
                <Clock size={16} />
              </span>
              <div>
                <h2 className="text-sm font-semibold text-fg">Nadzor rokov uporabe</h2>
                <p className="text-xs text-muted">Pošlje opozorila za ogrožena živila</p>
              </div>
            </div>

            <div className="mt-4 flex flex-col gap-3">
              <label className="flex flex-col gap-1.5">
                <span className={labelClass}>Opozori za živila, ki potečejo v</span>
                <select
                  value={pragDni}
                  onChange={(e) => setPragDni(Number(e.target.value))}
                  className={selectClass}
                >
                  <option value={3}>Naslednjih 3 dneh</option>
                  <option value={7}>Naslednjih 7 dneh</option>
                  <option value={14}>Naslednjih 14 dneh</option>
                  <option value={30}>Naslednjih 30 dneh</option>
                </select>
              </label>

              <button
                type="button"
                disabled={preverjam}
                onClick={() => void obPreveriRoke()}
                className={buttonClass}
              >
                <AlertTriangle size={15} />
                {preverjam ? 'Pošiljam v pregled…' : 'Preveri shrambo zdaj'}
              </button>

              {pregledPovratna && (
                <p className="rounded-lg bg-surface-elevated px-3 py-2 text-xs text-muted">
                  {pregledPovratna}
                </p>
              )}
            </div>
          </div>

          {/* Kartica 2: Pošlji hiter opomnik v živo */}
          <form onSubmit={obPosljiOpomnik} className={cardClass}>
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-secondary-soft text-secondary">
                <Send size={15} />
              </span>
              <div>
                <h2 className="text-sm font-semibold text-fg">Pošlji opomnik v živo</h2>
                <p className="text-xs text-muted">Takoj se prikaže v vseh odprtih zavihkih</p>
              </div>
            </div>

            <div className="mt-4 flex flex-col gap-3">
              <label className="flex flex-col gap-1.5">
                <span className={labelClass}>Naslov opomnika</span>
                <input
                  type="text"
                  value={naslov}
                  onChange={(e) => setNaslov(e.target.value)}
                  placeholder="npr. Nakup za večerjo"
                  required
                  className={inputClass}
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className={labelClass}>Sporočilo</span>
                <textarea
                  rows={3}
                  value={opis}
                  onChange={(e) => setOpis(e.target.value)}
                  placeholder="npr. Kupi svež kruh in mleko na poti domov."
                  required
                  className="w-full min-w-0 resize-none rounded-lg border border-border bg-bg px-3.5 py-2.5 text-sm text-fg placeholder:text-muted/65 transition-colors hover:border-muted/50 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary-soft"
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className={labelClass}>Vrsta obvestila</span>
                <select
                  value={kategorijaOpomnika}
                  onChange={(e) =>
                    setKategorijaOpomnika(e.target.value as 'zaloga' | 'opozorilo')
                  }
                  className={selectClass}
                >
                  <option value="zaloga">Splošni opomnik shrambe</option>
                  <option value="opozorilo">Nujno opozorilo</option>
                </select>
              </label>

              <button
                type="submit"
                disabled={posiljam || !naslov.trim() || !opis.trim()}
                className={secondaryButtonClass}
              >
                <Send size={14} />
                {posiljam ? 'Pošiljam…' : 'Pošlji obvestilo'}
              </button>

              {opomnikPovratna && (
                <p className="rounded-lg bg-primary-soft px-3 py-2 text-xs text-primary">
                  {opomnikPovratna}
                </p>
              )}
            </div>
          </form>
        </aside>
      </div>
    </div>
  )
}
