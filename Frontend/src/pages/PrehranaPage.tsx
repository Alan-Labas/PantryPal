import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { isAxiosError } from 'axios'
import {
  AlertCircle,
  Apple,
  Barcode,
  Check,
  Plus,
  RefreshCw,
  Search,
} from 'lucide-react'
import {
  badgeDanger,
  badgeNeutral,
  badgePrimary,
  badgeSecondary,
  badgeWarning,
  buttonClass,
  cardClass,
  inputClass,
  labelClass,
  secondaryButtonClass,
} from '../components/ui.ts'
import type { PrehranskiIzdelek, RezultatPrehrane } from '../domain/naloga6And7.ts'
import { prehranaService } from '../services/naloga6And7Service.ts'

const KATEGORIJE = [
  { kljuc: 'mleko', naziv: 'Mleko' },
  { kljuc: 'jogurt', naziv: 'Jogurt' },
  { kljuc: 'testenine', naziv: 'Testenine' },
  { kljuc: 'sir', naziv: 'Sir' },
  { kljuc: 'oljcno-olje', naziv: 'Oljčno olje' },
  { kljuc: 'kosmici', naziv: 'Ovseni kosmiči' },
  { kljuc: 'tuna', naziv: 'Tuna' },
  { kljuc: 'kruh', naziv: 'Kruh' },
  { kljuc: 'riz', naziv: 'Riž' },
]

function nutriOznaka(grade: string | null) {
  switch ((grade || '').toUpperCase()) {
    case 'A':
    case 'B':
      return badgePrimary
    case 'C':
      return badgeWarning
    case 'D':
    case 'E':
      return badgeDanger
    default:
      return badgeNeutral
  }
}

export function PrehranaPage() {
  const [aktivnaKat, setAktivnaKat] = useState('mleko')
  const [eanVnos, setEanVnos] = useState('')
  const [rezultat, setRezultat] = useState<RezultatPrehrane | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [dodaniKodi, setDodaniKodi] = useState<Record<string, boolean>>({})
  const [obvestilo, setObvestilo] = useState<string | null>(null)

  const naloziKategorijo = useCallback(async (kat: string, prisili = false) => {
    setAktivnaKat(kat)
    setLoading(true)
    setError(null)
    try {
      const res = await prehranaService.getKategorija(kat, prisili)
      setRezultat(res)
    } catch (err) {
      const msg =
        isAxiosError(err) && typeof err.response?.data?.napaka === 'string'
          ? err.response.data.napaka
          : 'Podatkov o hranilnih vrednostih trenutno ni bilo mogoče pridobiti.'
      setError(msg)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void naloziKategorijo('mleko', false)
  }, [naloziKategorijo])

  useEffect(() => {
    if (!obvestilo) return
    const timer = window.setTimeout(() => setObvestilo(null), 3500)
    return () => window.clearTimeout(timer)
  }, [obvestilo])

  const poisciEan = async (e: FormEvent, kodaOverride?: string) => {
    e.preventDefault()
    const koda = (kodaOverride ?? eanVnos).trim()
    if (!koda) return
    setEanVnos(koda)
    setLoading(true)
    setError(null)
    try {
      const res = await prehranaService.getPoKodi(koda)
      setRezultat(res)
    } catch (err) {
      const msg =
        isAxiosError(err) && typeof err.response?.data?.napaka === 'string'
          ? err.response.data.napaka
          : 'Izdelka s to črtno kodo nismo našli.'
      setError(msg)
    } finally {
      setLoading(false)
    }
  }

  const dodajVZalogo = async (izdelek: PrehranskiIzdelek) => {
    try {
      await prehranaService.dodajVZalogo({
        koda: izdelek.koda,
        ime: izdelek.ime,
        znamka: izdelek.znamka,
        kategorija: izdelek.kategorija || 'Ostalo',
        kcalNa100g: izdelek.kcalNa100g,
        nutriScore: izdelek.nutriScore,
        kolicina: 1,
        enota: 'kos',
      })
      setDodaniKodi((prev) => ({ ...prev, [izdelek.koda]: true }))
      setObvestilo(`Izdelek »${izdelek.ime}« je bil dodan v tvojo domačo zalogo.`)
    } catch {
      setError('Dodajanje izdelka v domačo zalogo ni uspelo.')
    }
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-[26px] font-semibold tracking-tight text-fg">Hranilna tabela</h1>
          <p className="mt-1 text-sm text-muted">
            Preveri hranilne vrednosti živil po kategorijah ali črtni kodi in jih dodaj v svojo
            shrambo.
          </p>
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={() => void naloziKategorijo(aktivnaKat, true)}
          className={secondaryButtonClass}
        >
          <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
          Osveži seznam
        </button>
      </header>

      {error && (
        <div
          role="alert"
          className="flex items-center gap-2.5 rounded-xl border border-danger/30 bg-danger-soft px-4 py-3 text-sm text-danger"
        >
          <AlertCircle size={17} className="shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Iskanje in kategorije */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className={`${cardClass} lg:col-span-7`}>
          <h2 className="mb-3 text-sm font-semibold text-fg">Brskaj po kategoriji</h2>
          <div className="flex flex-wrap gap-2">
            {KATEGORIJE.map((k) => {
              const aktiven = aktivnaKat === k.kljuc
              return (
                <button
                  key={k.kljuc}
                  type="button"
                  onClick={() => void naloziKategorijo(k.kljuc, false)}
                  className={`h-8 rounded-lg border px-3 text-xs font-medium transition-colors cursor-pointer ${
                    aktiven
                      ? 'border-primary/50 bg-primary-soft text-primary'
                      : 'border-border bg-bg text-muted hover:border-muted/50 hover:text-fg'
                  }`}
                >
                  {k.naziv}
                </button>
              )
            })}
          </div>
        </div>

        <form onSubmit={(e) => void poisciEan(e)} className={`${cardClass} lg:col-span-5`}>
          <label htmlFor="ean-input" className={`${labelClass} mb-2 block text-fg`}>
            Iskanje po črtni kodi
          </label>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Barcode
                size={15}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
              />
              <input
                id="ean-input"
                type="text"
                placeholder="Vnesi črtno kodo izdelka…"
                className={`${inputClass} pl-9`}
                value={eanVnos}
                onChange={(e) => setEanVnos(e.target.value)}
              />
            </div>
            <button type="submit" disabled={loading} className={`${buttonClass} !w-auto shrink-0`}>
              <Search size={15} />
              Poišči
            </button>
          </div>
          <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs text-muted">
            <span>Hitri primeri:</span>
            <button
              type="button"
              onClick={(e) => void poisciEan(e, '3017620422003')}
              className="text-secondary transition-colors hover:underline cursor-pointer"
            >
              Nutella
            </button>
            <span>·</span>
            <button
              type="button"
              onClick={(e) => void poisciEan(e, '8076800195057')}
              className="text-secondary transition-colors hover:underline cursor-pointer"
            >
              Barilla testenine
            </button>
          </div>
        </form>
      </div>

      {/* Informacija o zadnji osvežitvi */}
      {rezultat && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-muted">
          <span>
            Prikazanih <strong className="text-fg">{rezultat.izdelki.length}</strong> izdelkov za{' '}
            <strong className="text-fg">{rezultat.poizvedba}</strong>
          </span>
          <span className="inline-flex items-center gap-2">
            <span className={rezultat.izPredpomnilnika ? badgeSecondary : badgePrimary}>
              {rezultat.izPredpomnilnika ? 'Shranjen izbor' : 'Sveže osveženo'}
            </span>
            <span className="tabular-nums">
              {new Date(rezultat.casOsvezitve).toLocaleString('sl-SI', {
                day: '2-digit',
                month: '2-digit',
                hour: '2-digit',
                minute: '2-digit',
              })}
            </span>
          </span>
        </div>
      )}

      {/* Mreža izdelkov */}
      {loading ? (
        <div className="rounded-xl border border-border bg-surface p-10 text-center">
          <p className="text-sm text-muted">Pridobivanje hranilnih vrednosti…</p>
        </div>
      ) : (rezultat?.izdelki ?? []).length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-surface/60 px-6 py-14 text-center">
          <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-surface-elevated text-muted">
            <Apple size={22} />
          </span>
          <h2 className="text-base font-semibold text-fg">Ni najdenih izdelkov</h2>
          <p className="mt-1 max-w-sm text-sm text-muted">
            Poskusi izbrati drugo kategorijo ali vnesi drugo črtno kodo izdelka.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {(rezultat?.izdelki ?? []).map((p) => {
            const jeDodan = Boolean(dodaniKodi[p.koda])
            return (
              <article
                key={p.koda}
                className={`${cardClass} flex flex-col justify-between gap-4 hover:border-muted/45`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="min-w-0">
                      <h3 className="truncate text-[15px] font-semibold text-fg" title={p.ime}>
                        {p.ime}
                      </h3>
                      <p className="mt-0.5 truncate text-xs text-muted">
                        {p.znamka || 'Brez navedene znamke'}
                      </p>
                    </div>
                    <span className={nutriOznaka(p.nutriScore)}>
                      Nutri-Score {p.nutriScore || '—'}
                    </span>
                  </div>

                  {p.slikaUrl && (
                    <div className="mt-3.5 flex h-28 items-center justify-center rounded-lg border border-border-subtle bg-bg/80 p-2.5">
                      <img
                        src={p.slikaUrl}
                        alt={p.ime}
                        loading="lazy"
                        className="max-h-24 max-w-full rounded object-contain"
                      />
                    </div>
                  )}

                  <div className="mt-3.5 grid grid-cols-2 gap-2 rounded-lg border border-border-subtle bg-bg/70 p-3 text-xs">
                    <div>
                      <span className="block text-[11px] text-muted">Energija / 100 g</span>
                      <span className="font-semibold tabular-nums text-fg">
                        {p.kcalNa100g != null ? `${p.kcalNa100g} kcal` : '—'}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[11px] text-muted">Beljakovine</span>
                      <span className="font-semibold tabular-nums text-fg">
                        {p.beljakovineG != null ? `${p.beljakovineG} g` : '—'}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[11px] text-muted">Ogljikovi hidrati</span>
                      <span className="font-semibold tabular-nums text-fg">
                        {p.ogljikoviHidratiG != null ? `${p.ogljikoviHidratiG} g` : '—'}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[11px] text-muted">Maščobe</span>
                      <span className="font-semibold tabular-nums text-fg">
                        {p.mascobeG != null ? `${p.mascobeG} g` : '—'}
                      </span>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => void dodajVZalogo(p)}
                  className={jeDodan ? `${secondaryButtonClass} w-full` : buttonClass}
                >
                  {jeDodan ? <Check size={15} className="text-primary" /> : <Plus size={15} />}
                  {jeDodan ? 'Dodano v zalogo' : 'Dodaj v zalogo'}
                </button>
              </article>
            )
          })}
        </div>
      )}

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
