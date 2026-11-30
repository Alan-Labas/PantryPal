import { useCallback, useEffect, useState, type FormEvent } from 'react'
import {
  AlertCircle,
  BookOpen,
  Check,
  Clock,
  Download,
  ExternalLink,
  Heart,
  Pencil,
  Search,
  Star,
  Trash2,
  Users,
  X,
} from 'lucide-react'
import {
  badgeNeutral,
  badgePrimary,
  badgeSecondary,
  buttonClass,
  cardClass,
  dangerGhostButtonClass,
  ghostButtonClass,
  inputClass,
  labelClass,
  secondaryButtonClass,
} from '../components/ui.ts'
import type { PriljubljenRecept } from '../domain/naloga6And7.ts'
import type { Recept } from '../domain/recept.ts'
import { useRecepti } from '../hooks/useRecepti.ts'
import { priljubljeniService } from '../services/naloga6And7Service.ts'

const fieldClass = 'flex min-w-0 flex-col gap-1.5'

function prijaznaOznakaVira(virTip: string): string {
  if (virTip === 'AI_GEMINI') return 'Pametni kuhar'
  if (virTip === 'KULINARIKA_SCRAPER' || virTip === 'KULINARIKA') return 'Zbirka receptov'
  return 'Osebni recept'
}

export function ReceptiPage() {
  const { recepti, porocilo, loading, scraping, error, zazeniParser } = useRecepti()
  const [zavihek, setZavihek] = useState<'zbirka' | 'priljubljeni'>('zbirka')
  const [prikaziZajem, setPrikaziZajem] = useState(false)
  const [stevilo, setStevilo] = useState('5')
  const [iskanje, setIskanje] = useState('')

  // Priljubljeni recepti
  const [priljubljeni, setPriljubljeni] = useState<PriljubljenRecept[]>([])
  const [shranjeniNaslovi, setShranjeniNaslovi] = useState<Record<string, boolean>>({})
  const [potrdiBrisanjeId, setPotrdiBrisanjeId] = useState<number | null>(null)
  const [urejaniRecept, setUrejaniRecept] = useState<PriljubljenRecept | null>(null)
  const [editOpomba, setEditOpomba] = useState('')
  const [editOcena, setEditOcena] = useState(5)
  const [obvestilo, setObvestilo] = useState<string | null>(null)

  const naloziPriljubljene = useCallback(async () => {
    try {
      const seznam = await priljubljeniService.list()
      setPriljubljeni(seznam)
    } catch {
      // tiho
    }
  }, [])

  useEffect(() => {
    void naloziPriljubljene()
  }, [naloziPriljubljene])

  useEffect(() => {
    if (!obvestilo) return
    const timer = window.setTimeout(() => setObvestilo(null), 3500)
    return () => window.clearTimeout(timer)
  }, [obvestilo])

  useEffect(() => {
    if (!urejaniRecept) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setUrejaniRecept(null)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [urejaniRecept])

  const onScrape = async (e: FormEvent) => {
    e.preventDefault()
    const n = Number(stevilo)
    if (n >= 1 && n <= 500) {
      await zazeniParser(n)
      setPrikaziZajem(false)
      setObvestilo(`Zbirka receptov je bila uspešno osvežena.`)
    }
  }

  const shraniMedPriljubljene = async (r: Recept) => {
    try {
      await priljubljeniService.create({
        naslov: r.naslov,
        kategorija: r.kategorija,
        virTip: 'KULINARIKA_SCRAPER',
        virUrl: r.virUrl,
        porcije: r.porcije,
        skupniCas: r.skupniCas,
        sestavineTekst: (r.sestavine ?? []).join(', '),
        opombaUporabnika: '',
        ocena: 5,
      })
      setShranjeniNaslovi((prev) => ({ ...prev, [r.naslov]: true }))
      setObvestilo(`Recept »${r.naslov}« je bil shranjen med priljubljene.`)
      await naloziPriljubljene()
    } catch {
      setObvestilo('Shranjevanje recepta ni uspelo.')
    }
  }

  const odpriUrejanje = (pr: PriljubljenRecept) => {
    setUrejaniRecept(pr)
    setEditOpomba(pr.opombaUporabnika ?? '')
    setEditOcena(pr.ocena ?? 5)
  }

  const shraniUrejanjePriljubljenega = async (e: FormEvent) => {
    e.preventDefault()
    if (!urejaniRecept) return
    try {
      await priljubljeniService.update(urejaniRecept.id, {
        opombaUporabnika: editOpomba,
        ocena: editOcena,
      })
      setUrejaniRecept(null)
      setObvestilo('Ocena in opomba sta bili posodobljeni.')
      await naloziPriljubljene()
    } catch {
      setObvestilo('Posodobitev recepta ni uspela.')
    }
  }

  const izbrisiPriljubljenega = async (pr: PriljubljenRecept) => {
    if (potrdiBrisanjeId !== pr.id) {
      setPotrdiBrisanjeId(pr.id)
      return
    }
    try {
      await priljubljeniService.remove(pr.id)
      setPotrdiBrisanjeId(null)
      setObvestilo(`Recept »${pr.naslov}« je bil odstranjen iz priljubljenih.`)
      await naloziPriljubljene()
    } catch {
      setObvestilo('Brisanje recepta ni uspelo.')
    }
  }

  const filtriraniRecepti = recepti.filter((r) => {
    if (!iskanje.trim()) return true
    const q = iskanje.toLowerCase()
    return (
      r.naslov?.toLowerCase().includes(q) ||
      r.kategorija?.toLowerCase().includes(q) ||
      r.sestavine?.some((s) => s.toLowerCase().includes(q))
    )
  })

  const filtriraniPriljubljeni = priljubljeni.filter((pr) => {
    if (!iskanje.trim()) return true
    const q = iskanje.toLowerCase()
    return (
      pr.naslov?.toLowerCase().includes(q) ||
      pr.kategorija?.toLowerCase().includes(q) ||
      pr.sestavineTekst?.toLowerCase().includes(q) ||
      pr.opombaUporabnika?.toLowerCase().includes(q)
    )
  })

  return (
    <div className="space-y-6">
      {/* Glava strani */}
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-[26px] font-semibold tracking-tight text-fg">Recepti</h1>
          <p className="mt-1 text-sm text-muted">
            Odkrivaj nove jedi, dopolni zbirko receptov in si shrani priljubljene z lastnimi opombami.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setPrikaziZajem((v) => !v)}
          className={prikaziZajem ? secondaryButtonClass : `${buttonClass} !w-auto`}
        >
          <Download size={15} />
          {prikaziZajem ? 'Zapri osveževanje' : 'Dodaj nove recepte'}
        </button>
      </header>

      {error && (
        <div
          className="flex items-center gap-2.5 rounded-xl border border-danger/30 bg-danger-soft px-4 py-3 text-sm text-danger"
          role="alert"
        >
          <AlertCircle size={17} className="shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Razširljiv panel za pridobivanje novih receptov */}
      {prikaziZajem && (
        <div className={`${cardClass} animate-fade-slide-up grid grid-cols-1 gap-5 lg:grid-cols-2`}>
          <form onSubmit={onScrape} className="space-y-3.5">
            <div>
              <h2 className="text-sm font-semibold text-fg">Pridobi nove recepte s spleta</h2>
              <p className="mt-0.5 text-xs text-muted">
                Izberi število receptov, ki naj jih aplikacija prenese s portala Kulinarika.net.
              </p>
            </div>
            <div className="flex items-end gap-2.5">
              <div className={`${fieldClass} flex-1`}>
                <label htmlFor="stevilo-receptov" className={labelClass}>
                  Število receptov (1–500)
                </label>
                <input
                  id="stevilo-receptov"
                  type="number"
                  min="1"
                  max="500"
                  required
                  className={inputClass}
                  value={stevilo}
                  onChange={(e) => setStevilo(e.target.value)}
                />
              </div>
              <button type="submit" disabled={scraping} className={`${buttonClass} !w-auto`}>
                <Download size={15} />
                {scraping ? 'Prenašam…' : 'Zaženi prenos'}
              </button>
            </div>
          </form>

          <div className="rounded-lg border border-border-subtle bg-bg/70 p-4 text-xs">
            <h3 className="font-semibold text-fg">Zadnje posodabljanje zbirke</h3>
            {porocilo.vir ? (
              <dl className="mt-2.5 space-y-1.5 text-muted">
                <div className="flex justify-between gap-2">
                  <dt>Vir receptov</dt>
                  <dd className="font-medium text-fg">{porocilo.vir}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt>Shranjenih receptov</dt>
                  <dd className="font-medium tabular-nums text-fg">
                    {porocilo.shranjeno ?? recepti.length}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt>Pregledanih strani</dt>
                  <dd className="font-medium tabular-nums text-fg">
                    {porocilo.prebraneStrani ?? '—'}
                  </dd>
                </div>
              </dl>
            ) : (
              <p className="mt-2 text-muted">
                Zbirka še ni bila osvežena. Izberi število receptov na levi in zaženi prenos.
              </p>
            )}
          </div>
        </div>
      )}

      {/* Orodna vrstica: zavihki + iskanje */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div
          role="tablist"
          aria-label="Pogledi receptov"
          className="inline-flex h-10 items-center rounded-lg border border-border bg-surface p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={zavihek === 'zbirka'}
            onClick={() => setZavihek('zbirka')}
            className={`inline-flex h-8 items-center gap-2 rounded-md px-3 text-xs font-medium transition-colors cursor-pointer ${
              zavihek === 'zbirka' ? 'bg-primary-soft text-primary' : 'text-muted hover:text-fg'
            }`}
          >
            <BookOpen size={14} />
            Zbirka receptov
            <span className="tabular-nums opacity-80">({recepti.length})</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={zavihek === 'priljubljeni'}
            onClick={() => setZavihek('priljubljeni')}
            className={`inline-flex h-8 items-center gap-2 rounded-md px-3 text-xs font-medium transition-colors cursor-pointer ${
              zavihek === 'priljubljeni'
                ? 'bg-primary-soft text-primary'
                : 'text-muted hover:text-fg'
            }`}
          >
            <Heart size={14} />
            Moji priljubljeni
            <span className="tabular-nums opacity-80">({priljubljeni.length})</span>
          </button>
        </div>

        <div className="relative w-full sm:w-80">
          <Search
            size={15}
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted"
          />
          <input
            type="text"
            placeholder="Išči po naslovu, kategoriji ali sestavini…"
            className={`${inputClass} pl-10 pr-8`}
            value={iskanje}
            onChange={(e) => setIskanje(e.target.value)}
          />
          {iskanje && (
            <button
              type="button"
              onClick={() => setIskanje('')}
              aria-label="Počisti iskanje"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted hover:text-fg"
            >
              <X size={14} />
            </button>
          )}
        </div>
      </div>

      {/* ZAVIHEK 1: Zbirka receptov */}
      {zavihek === 'zbirka' ? (
        loading ? (
          <div className="rounded-xl border border-border bg-surface p-10 text-center">
            <p className="text-sm text-muted">Nalaganje zbirke receptov…</p>
          </div>
        ) : filtriraniRecepti.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-surface/60 px-6 py-14 text-center">
            <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-surface-elevated text-muted">
              <BookOpen size={22} />
            </span>
            <h2 className="text-base font-semibold text-fg">Ni najdenih receptov</h2>
            <p className="mt-1 max-w-sm text-sm text-muted">
              {iskanje
                ? 'Poskusi z drugim iskalnim izrazom ali počisti iskanje.'
                : 'Klikni »Dodaj nove recepte«, da napolniš zbirko z idejami za kuhanje.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filtriraniRecepti.map((r) => {
              const jeShranjen = Boolean(shranjeniNaslovi[r.naslov])
              return (
                <article
                  key={r.id}
                  className={`${cardClass} flex flex-col justify-between gap-4 hover:border-muted/45`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2.5">
                      <h3 className="text-[15px] font-semibold leading-snug text-fg">{r.naslov}</h3>
                      {r.kategorija && <span className={badgeSecondary}>{r.kategorija}</span>}
                    </div>

                    <div className="mt-2.5 flex flex-wrap items-center gap-3 text-xs text-muted">
                      <span className="inline-flex items-center gap-1">
                        <Users size={13} />
                        {r.porcije || 'Ni podatka'}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock size={13} />
                        {r.skupniCas || 'Ni podatka'}
                      </span>
                    </div>

                    <div className="mt-3.5 rounded-lg border border-border-subtle bg-bg/70 p-3">
                      <p className="mb-1.5 text-[11px] font-medium uppercase tracking-wider text-muted">
                        Sestavine ({r.sestavine?.length ?? 0})
                      </p>
                      <ul className="max-h-32 space-y-1 overflow-y-auto pr-1 text-xs text-fg/90">
                        {(r.sestavine ?? []).map((s, idx) => (
                          <li key={idx} className="flex items-start gap-2">
                            <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-primary/70" />
                            <span>{s}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 border-t border-border-subtle pt-3">
                    {r.virUrl ? (
                      <a
                        href={r.virUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-medium text-secondary hover:underline"
                      >
                        Odpri recept
                        <ExternalLink size={12} />
                      </a>
                    ) : (
                      <span />
                    )}
                    <button
                      type="button"
                      onClick={() => void shraniMedPriljubljene(r)}
                      className={ghostButtonClass}
                    >
                      <Heart
                        size={13.5}
                        className={jeShranjen ? 'fill-danger text-danger' : 'text-danger'}
                      />
                      {jeShranjen ? 'Shranjeno' : 'Shrani'}
                    </button>
                  </div>
                </article>
              )
            })}
          </div>
        )
      ) : /* ZAVIHEK 2: Moji priljubljeni */
      filtriraniPriljubljeni.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-surface/60 px-6 py-14 text-center">
          <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-surface-elevated text-muted">
            <Heart size={22} />
          </span>
          <h2 className="text-base font-semibold text-fg">
            {iskanje ? 'Ni ujemajočih priljubljenih receptov' : 'Še nimaš shranjenih receptov'}
          </h2>
          <p className="mt-1 max-w-sm text-sm text-muted">
            {iskanje
              ? 'Poskusi z drugim iskalnim izrazom.'
              : 'Klikni »Shrani« na katerem koli receptu v zbirki ali pri Pametnem kuharju.'}
          </p>
          {!iskanje && (
            <button
              type="button"
              onClick={() => setZavihek('zbirka')}
              className={`${secondaryButtonClass} mt-4`}
            >
              Prebrskaj zbirko receptov
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtriraniPriljubljeni.map((pr) => {
            const cakaPotrditev = potrdiBrisanjeId === pr.id
            return (
              <article
                key={pr.id}
                className={`${cardClass} flex flex-col justify-between gap-4 hover:border-muted/45`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2.5">
                    <h3 className="text-[15px] font-semibold leading-snug text-fg">{pr.naslov}</h3>
                    <span className={pr.virTip === 'AI_GEMINI' ? badgePrimary : badgeNeutral}>
                      {prijaznaOznakaVira(pr.virTip)}
                    </span>
                  </div>

                  <div className="mt-2 flex items-center gap-1 text-warning">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star
                        key={i}
                        size={13.5}
                        fill={i < (pr.ocena ?? 5) ? 'currentColor' : 'none'}
                        className={i < (pr.ocena ?? 5) ? 'text-warning' : 'text-border'}
                      />
                    ))}
                    <span className="ml-1.5 text-xs tabular-nums text-muted">
                      {pr.ocena ?? 5} / 5
                    </span>
                  </div>

                  {pr.sestavineTekst && (
                    <p className="mt-3 line-clamp-3 text-xs leading-relaxed text-muted">
                      {pr.sestavineTekst}
                    </p>
                  )}

                  {pr.opombaUporabnika && (
                    <p className="mt-3 rounded-lg border border-border-subtle bg-bg/70 px-3 py-2 text-xs text-fg/90">
                      {pr.opombaUporabnika}
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-border-subtle pt-3">
                  <button
                    type="button"
                    onClick={() => {
                      setPotrdiBrisanjeId(null)
                      odpriUrejanje(pr)
                    }}
                    className={ghostButtonClass}
                  >
                    <Pencil size={13.5} />
                    Uredi opombo
                  </button>

                  {cakaPotrditev ? (
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => void izbrisiPriljubljenega(pr)}
                        className="inline-flex h-8 items-center rounded-md bg-danger-soft px-2.5 text-xs font-semibold text-danger transition-colors hover:bg-danger hover:text-bg cursor-pointer"
                      >
                        Potrdi?
                      </button>
                      <button
                        type="button"
                        onClick={() => setPotrdiBrisanjeId(null)}
                        className={ghostButtonClass}
                      >
                        <X size={13} />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void izbrisiPriljubljenega(pr)}
                      className={dangerGhostButtonClass}
                      title="Odstrani iz priljubljenih"
                    >
                      <Trash2 size={13.5} />
                    </button>
                  )}
                </div>
              </article>
            )
          })}
        </div>
      )}

      {/* Modalno okno za urejanje ocene in opombe priljubljenega recepta */}
      {urejaniRecept && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]"
          onClick={(e) => {
            if (e.target === e.currentTarget) setUrejaniRecept(null)
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            className="animate-fade-slide-up w-full max-w-md rounded-2xl border border-border bg-surface p-6 shadow-modal"
          >
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-fg">Uredi priljubljen recept</h2>
                <p className="mt-0.5 text-xs text-muted">{urejaniRecept.naslov}</p>
              </div>
              <button
                type="button"
                onClick={() => setUrejaniRecept(null)}
                aria-label="Zapri okno"
                className="rounded-lg p-1.5 text-muted hover:bg-surface-hover hover:text-fg cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={shraniUrejanjePriljubljenega} className="space-y-4">
              <div className={fieldClass}>
                <span className={labelClass}>Tvoja ocena</span>
                <div className="flex items-center gap-1.5 pt-1">
                  {[1, 2, 3, 4, 5].map((zvezda) => (
                    <button
                      key={zvezda}
                      type="button"
                      onClick={() => setEditOcena(zvezda)}
                      aria-label={`Ocena ${zvezda}`}
                      className="rounded-md p-1 transition-transform hover:scale-110 cursor-pointer"
                    >
                      <Star
                        size={22}
                        fill={zvezda <= editOcena ? 'currentColor' : 'none'}
                        className={zvezda <= editOcena ? 'text-warning' : 'text-border'}
                      />
                    </button>
                  ))}
                  <span className="ml-2 text-xs font-medium tabular-nums text-muted">
                    {editOcena} / 5
                  </span>
                </div>
              </div>

              <div className={fieldClass}>
                <label htmlFor="modal-recept-opomba" className={labelClass}>
                  Osebna opomba
                </label>
                <textarea
                  id="modal-recept-opomba"
                  rows={3}
                  placeholder="npr. Odlično z dodatkom sveže bazilike…"
                  className={`${inputClass} !h-auto py-2.5`}
                  value={editOpomba}
                  onChange={(e) => setEditOpomba(e.target.value)}
                />
              </div>

              <div className="flex justify-end gap-2.5 border-t border-border-subtle pt-4">
                <button
                  type="button"
                  onClick={() => setUrejaniRecept(null)}
                  className={secondaryButtonClass}
                >
                  Prekliči
                </button>
                <button type="submit" className={`${buttonClass} !w-auto`}>
                  Shrani spremembe
                </button>
              </div>
            </form>
          </div>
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
