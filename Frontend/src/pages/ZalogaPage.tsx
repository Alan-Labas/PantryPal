import { useEffect, useMemo, useState, type FormEvent } from 'react'
import {
  AlertCircle,
  Calendar,
  Check,
  Copy,
  Download,
  LayoutGrid,
  List,
  MapPin,
  Package,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react'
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
import type { ZalogaPrikaz } from '../domain/zaloga.ts'
import { useZaloga } from '../hooks/useZaloga.ts'

const fieldClass = 'flex min-w-0 flex-col gap-1.5'

function oblikujDatumSl(iso: string | null | undefined): string {
  if (!iso) return '—'
  const deli = iso.split('-')
  if (deli.length !== 3) return iso
  const [leto, mesec, dan] = deli
  return `${Number(dan)}. ${Number(mesec)}. ${leto}`
}

function oceniRok(rokUporabe: string | null): {
  tip: 'poteklo' | 'kmalu' | 'sveze' | 'trajno'
  oznaka: string
  podrobnost: string
} {
  if (!rokUporabe) {
    return { tip: 'trajno', oznaka: 'Brez roka', podrobnost: 'Trajno živilo' }
  }
  const danes = new Date()
  danes.setHours(0, 0, 0, 0)
  const rok = new Date(`${rokUporabe}T00:00:00`)
  const razlikaDni = Math.round((rok.getTime() - danes.getTime()) / (1000 * 60 * 60 * 24))

  if (razlikaDni < 0) {
    return {
      tip: 'poteklo',
      oznaka: 'Poteklo',
      podrobnost: oblikujDatumSl(rokUporabe),
    }
  }
  if (razlikaDni === 0) {
    return {
      tip: 'kmalu',
      oznaka: 'Poteče danes',
      podrobnost: oblikujDatumSl(rokUporabe),
    }
  }
  if (razlikaDni <= 7) {
    return {
      tip: 'kmalu',
      oznaka: razlikaDni === 1 ? 'Še 1 dan' : `Še ${razlikaDni} dni`,
      podrobnost: oblikujDatumSl(rokUporabe),
    }
  }
  return {
    tip: 'sveze',
    oznaka: oblikujDatumSl(rokUporabe),
    podrobnost: `Še ${razlikaDni} dni`,
  }
}

function RokBadge({ rokUporabe }: { rokUporabe: string | null }) {
  const status = oceniRok(rokUporabe)
  if (status.tip === 'poteklo') {
    return (
      <span className={badgeDanger} title={`Rok uporabe: ${status.podrobnost}`}>
        <span className="h-1.5 w-1.5 rounded-full bg-danger" />
        {status.oznaka} · {status.podrobnost}
      </span>
    )
  }
  if (status.tip === 'kmalu') {
    return (
      <span className={badgeWarning} title={`Rok uporabe: ${status.podrobnost}`}>
        <span className="h-1.5 w-1.5 rounded-full bg-warning" />
        {status.oznaka}
      </span>
    )
  }
  if (status.tip === 'sveze') {
    return (
      <span className={badgePrimary} title={status.podrobnost}>
        <span className="h-1.5 w-1.5 rounded-full bg-primary" />
        {status.oznaka}
      </span>
    )
  }
  return <span className={badgeNeutral}>{status.oznaka}</span>
}

export function ZalogaPage() {
  const {
    zivila,
    trgovine,
    postavke,
    filtriranoJson,
    filtriranoXml,
    loading,
    saving,
    error,
    refresh,
    dodaj,
    posodobi,
    izbrisi,
  } = useZaloga()

  // Pogled in filtri
  const [pogled, setPogled] = useState<'tabela' | 'kartice'>('tabela')
  const [iskanje, setIskanje] = useState('')
  const [datum, setDatum] = useState('')
  const [trgovinaId, setTrgovinaId] = useState('')
  const [ziviloId, setZiviloId] = useState('')
  const [prikaziFiltre, setPrikaziFiltre] = useState(true)

  // Izvoz
  const [prikaziIzvoz, setPrikaziIzvoz] = useState(false)
  const [formatIzvoza, setFormatIzvoza] = useState<'json' | 'xml'>('json')
  const [kopirano, setKopirano] = useState(false)

  // Varno 2-stopenjsko brisanje
  const [potrdiBrisanjeId, setPotrdiBrisanjeId] = useState<string | null>(null)

  // Modalno okno za dodajanje ali urejanje
  const [modalNacin, setModalNacin] = useState<'zaprto' | 'dodaj' | 'uredi'>('zaprto')
  const [urejaniZapis, setUrejaniZapis] = useState<ZalogaPrikaz | null>(null)

  // Polja obrazca v modalnem oknu
  const [nacinZivila, setNacinZivila] = useState<'obstojece' | 'novo'>('obstojece')
  const [formZiviloId, setFormZiviloId] = useState('')
  const [novoImeZivila, setNovoImeZivila] = useState('')
  const [novaKategorija, setNovaKategorija] = useState('Mlečni izdelek')
  const [novaEnota, setNovaEnota] = useState('kos')
  const [novOpis, setNovOpis] = useState('')
  const [formTrgovinaId, setFormTrgovinaId] = useState('')
  const [formKolicina, setFormKolicina] = useState('1')
  const [formDatumNakupa, setFormDatumNakupa] = useState(new Date().toISOString().slice(0, 10))
  const [formRokUporabe, setFormRokUporabe] = useState('')
  const [formOpomba, setFormOpomba] = useState('')

  // Vizualna povratna informacija (toast)
  const [obvestilo, setObvestilo] = useState<string | null>(null)

  const pokaziObvestilo = (sporocilo: string) => {
    setObvestilo(sporocilo)
  }

  useEffect(() => {
    if (!obvestilo) return
    const timer = window.setTimeout(() => setObvestilo(null), 3500)
    return () => window.clearTimeout(timer)
  }, [obvestilo])

  useEffect(() => {
    if (modalNacin === 'zaprto') return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setModalNacin('zaprto')
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [modalNacin])

  // Kratek pregled stanja iz dejanskih zapisov
  const povzetek = useMemo(() => {
    let poteklo = 0
    let kmalu = 0
    let trajno = 0
    for (const p of postavke) {
      const tip = oceniRok(p.rokUporabe).tip
      if (tip === 'poteklo') poteklo++
      else if (tip === 'kmalu') kmalu++
      else if (tip === 'trajno') trajno++
    }
    return { skupaj: postavke.length, poteklo, kmalu, trajno }
  }, [postavke])

  const imaAktivneFiltre = Boolean(iskanje.trim() || datum || trgovinaId || ziviloId)

  const onFilter = async (e: FormEvent) => {
    e.preventDefault()
    await refresh({
      datum: datum || undefined,
      trgovinaId: trgovinaId || undefined,
      ziviloId: ziviloId || undefined,
      iskanje: iskanje.trim() || undefined,
    })
  }

  const onReset = async () => {
    setIskanje('')
    setDatum('')
    setTrgovinaId('')
    setZiviloId('')
    await refresh()
  }

  const odpriDodajanje = () => {
    setUrejaniZapis(null)
    setNacinZivila('obstojece')
    setFormZiviloId(zivila[0]?.id ?? '')
    setNovoImeZivila('')
    setNovaKategorija('Mlečni izdelek')
    setNovaEnota('kos')
    setNovOpis('')
    setFormTrgovinaId(trgovine[0]?.id ?? '')
    setFormKolicina('1')
    setFormDatumNakupa(new Date().toISOString().slice(0, 10))
    setFormRokUporabe('')
    setFormOpomba('')
    setModalNacin('dodaj')
  }

  const odpriUrejanje = (entry: ZalogaPrikaz) => {
    setUrejaniZapis(entry)
    setFormZiviloId(entry.ziviloId)
    setFormTrgovinaId(entry.trgovinaId)
    setFormKolicina(String(entry.kolicina))
    setFormDatumNakupa(entry.datumNakupa || '')
    setFormRokUporabe(entry.rokUporabe || '')
    setFormOpomba(entry.opomba || '')
    setModalNacin('uredi')
  }

  const onModalSubmit = async (e: FormEvent) => {
    e.preventDefault()
    const kol = Number(formKolicina)
    if (!Number.isFinite(kol) || kol < 0) return

    if (modalNacin === 'dodaj') {
      if (kol <= 0) return
      const ok = await dodaj({
        ziviloId: nacinZivila === 'obstojece' ? formZiviloId || zivila[0]?.id : undefined,
        novoImeZivila: nacinZivila === 'novo' ? novoImeZivila : undefined,
        novaKategorija: nacinZivila === 'novo' ? novaKategorija : undefined,
        novaEnota: nacinZivila === 'novo' ? novaEnota : undefined,
        novOpis: nacinZivila === 'novo' ? novOpis : undefined,
        trgovinaId: formTrgovinaId || trgovine[0]?.id,
        kolicina: kol,
        datumNakupa: formDatumNakupa || undefined,
        rokUporabe: formRokUporabe || undefined,
        opomba: formOpomba || undefined,
      })
      if (ok) {
        setModalNacin('zaprto')
        pokaziObvestilo('Živilo je bilo uspešno dodano v zalogo.')
      }
    } else if (modalNacin === 'uredi' && urejaniZapis) {
      const ok = await posodobi(urejaniZapis.id, {
        ziviloId: urejaniZapis.ziviloId,
        trgovinaId: formTrgovinaId,
        kolicina: kol,
        datumNakupa: formDatumNakupa || undefined,
        rokUporabe: formRokUporabe || undefined,
        opomba: formOpomba,
      })
      if (ok) {
        setModalNacin('zaprto')
        pokaziObvestilo(`Zapis za »${urejaniZapis.imeZivila}« je bil posodobljen.`)
      }
    }
  }

  const onIzbrisi = async (entry: ZalogaPrikaz) => {
    if (potrdiBrisanjeId !== entry.id) {
      setPotrdiBrisanjeId(entry.id)
      return
    }
    const ok = await izbrisi(entry.id)
    setPotrdiBrisanjeId(null)
    if (ok) {
      pokaziObvestilo(`Živilo »${entry.imeZivila}« je bilo odstranjeno iz zaloge.`)
    }
  }

  const kopirajIzvoz = async () => {
    const vsebina = formatIzvoza === 'json' ? filtriranoJson : filtriranoXml
    if (!vsebina) return
    try {
      await navigator.clipboard.writeText(vsebina)
      setKopirano(true)
      pokaziObvestilo(`Vsebina izvoza (${formatIzvoza.toUpperCase()}) je kopirana v odložišče.`)
      window.setTimeout(() => setKopirano(false), 2000)
    } catch {
      // tiho
    }
  }

  return (
    <div className="space-y-6">
      {/* Glava strani */}
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-[26px] font-semibold tracking-tight text-fg">Domača zaloga</h1>
          <p className="mt-1 text-sm text-muted">
            Pregled živil v tvoji shrambi, sledenje rokom uporabe in enostavno urejanje zalog.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setPrikaziIzvoz((v) => !v)}
            className={secondaryButtonClass}
          >
            <Download size={15} />
            {prikaziIzvoz ? 'Skrij izvoz' : 'Izvoz seznama'}
          </button>
          <button
            type="button"
            onClick={odpriDodajanje}
            className={`${buttonClass} !w-auto`}
          >
            <Plus size={16} strokeWidth={2.3} />
            Dodaj živilo
          </button>
        </div>
      </header>

      {/* Opozorilo ob napaki */}
      {error && (
        <div
          className="flex items-center gap-2.5 rounded-xl border border-danger/30 bg-danger-soft px-4 py-3 text-sm text-danger"
          role="alert"
        >
          <AlertCircle size={17} className="shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Umirjen povzetek stanja shrambe */}
      <section aria-label="Povzetek zaloge" className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <div className="rounded-xl border border-border bg-surface px-4 py-3.5">
          <p className="text-xs font-medium text-muted">Vseh izdelkov</p>
          <p className="mt-1.5 text-2xl font-semibold tabular-nums text-fg">{povzetek.skupaj}</p>
        </div>

        <div className="rounded-xl border border-border bg-surface px-4 py-3.5">
          <div className="flex items-center gap-1.5 text-xs font-medium text-muted">
            <span className="h-2 w-2 rounded-full bg-warning" />
            Poteče v 7 dneh
          </div>
          <p
            className={`mt-1.5 text-2xl font-semibold tabular-nums ${
              povzetek.kmalu > 0 ? 'text-warning' : 'text-fg'
            }`}
          >
            {povzetek.kmalu}
          </p>
        </div>

        <div className="rounded-xl border border-border bg-surface px-4 py-3.5">
          <div className="flex items-center gap-1.5 text-xs font-medium text-muted">
            <span className="h-2 w-2 rounded-full bg-danger" />
            Potekel rok
          </div>
          <p
            className={`mt-1.5 text-2xl font-semibold tabular-nums ${
              povzetek.poteklo > 0 ? 'text-danger' : 'text-fg'
            }`}
          >
            {povzetek.poteklo}
          </p>
        </div>

        <div className="rounded-xl border border-border bg-surface px-4 py-3.5">
          <div className="flex items-center gap-1.5 text-xs font-medium text-muted">
            <span className="h-2 w-2 rounded-full bg-secondary" />
            Trajna živila
          </div>
          <p className="mt-1.5 text-2xl font-semibold tabular-nums text-fg">{povzetek.trajno}</p>
        </div>
      </section>

      {/* Orodna vrstica z iskanjem, filtri in preklopom pogleda */}
      <form onSubmit={onFilter} className={`${cardClass} space-y-4 !p-4`}>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search
              size={16}
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted"
            />
            <input
              id="filter-iskanje"
              type="text"
              placeholder="Išči živilo, kategorijo, trgovino ali opombo…"
              className={`${inputClass} pl-10 pr-9`}
              value={iskanje}
              onChange={(e) => setIskanje(e.target.value)}
            />
            {iskanje && (
              <button
                type="button"
                onClick={() => setIskanje('')}
                aria-label="Počisti iskanje"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-muted hover:text-fg"
              >
                <X size={14} />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPrikaziFiltre((v) => !v)}
              className={`${secondaryButtonClass} !h-10 ${
                prikaziFiltre ? 'border-primary/40 bg-primary-soft/50 text-fg' : ''
              }`}
            >
              <SlidersHorizontal size={15} />
              Filtri
            </button>

            <div
              role="group"
              aria-label="Način prikaza"
              className="inline-flex h-10 items-center rounded-lg border border-border bg-bg p-1"
            >
              <button
                type="button"
                onClick={() => setPogled('tabela')}
                className={`inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors cursor-pointer ${
                  pogled === 'tabela'
                    ? 'bg-surface text-fg shadow-xs'
                    : 'text-muted hover:text-fg'
                }`}
              >
                <List size={14} />
                Tabela
              </button>
              <button
                type="button"
                onClick={() => setPogled('kartice')}
                className={`inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors cursor-pointer ${
                  pogled === 'kartice'
                    ? 'bg-surface text-fg shadow-xs'
                    : 'text-muted hover:text-fg'
                }`}
              >
                <LayoutGrid size={14} />
                Kartice
              </button>
            </div>
          </div>
        </div>

        {prikaziFiltre && (
          <div className="grid grid-cols-1 gap-3 border-t border-border-subtle pt-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className={fieldClass}>
              <label htmlFor="filter-datum" className={labelClass}>
                Uporabno vsaj na dan
              </label>
              <input
                id="filter-datum"
                type="date"
                className={inputClass}
                value={datum}
                onChange={(e) => setDatum(e.target.value)}
              />
            </div>

            <div className={fieldClass}>
              <label htmlFor="filter-trgovina" className={labelClass}>
                Trgovina nakupa
              </label>
              <select
                id="filter-trgovina"
                className={selectClass}
                value={trgovinaId}
                onChange={(e) => setTrgovinaId(e.target.value)}
              >
                <option value="">Vse trgovine</option>
                {trgovine.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.ime} · {t.kraj}
                  </option>
                ))}
              </select>
            </div>

            <div className={fieldClass}>
              <label htmlFor="filter-zivilo" className={labelClass}>
                Vrsta živila
              </label>
              <select
                id="filter-zivilo"
                className={selectClass}
                value={ziviloId}
                onChange={(e) => setZiviloId(e.target.value)}
              >
                <option value="">Vsa živila</option>
                {zivila.map((z) => (
                  <option key={z.id} value={z.id}>
                    {z.ime} ({z.kategorija})
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-end gap-2">
              <button type="submit" disabled={loading} className={`${buttonClass} flex-1`}>
                {loading ? 'Iščem…' : 'Uporabi filtre'}
              </button>
              {imaAktivneFiltre && (
                <button
                  type="button"
                  onClick={() => void onReset()}
                  className={secondaryButtonClass}
                  title="Počisti vse filtre"
                >
                  <RotateCcw size={15} />
                </button>
              )}
            </div>
          </div>
        )}
      </form>

      {/* Izvoz seznama (odpre se samo na zahtevo uporabnika) */}
      {prikaziIzvoz && (
        <section className={`${cardClass} animate-fade-slide-up space-y-3`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-fg">Izvoz trenutnega seznama</h2>
              <p className="text-xs text-muted">
                Samodejno posodobljen izvoz za trenutno prikazanih {postavke.length} zapisov.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <div className="inline-flex rounded-lg border border-border bg-bg p-0.5">
                <button
                  type="button"
                  onClick={() => setFormatIzvoza('json')}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer transition-colors ${
                    formatIzvoza === 'json' ? 'bg-surface text-fg' : 'text-muted hover:text-fg'
                  }`}
                >
                  JSON
                </button>
                <button
                  type="button"
                  onClick={() => setFormatIzvoza('xml')}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer transition-colors ${
                    formatIzvoza === 'xml' ? 'bg-surface text-fg' : 'text-muted hover:text-fg'
                  }`}
                >
                  XML
                </button>
              </div>
              <button
                type="button"
                onClick={() => void kopirajIzvoz()}
                className={`${secondaryButtonClass} !h-8 !px-2.5 !text-xs`}
              >
                {kopirano ? <Check size={13} className="text-primary" /> : <Copy size={13} />}
                {kopirano ? 'Kopirano' : 'Kopiraj'}
              </button>
            </div>
          </div>
          <pre className="max-h-72 overflow-auto rounded-lg border border-border-subtle bg-bg p-3.5 font-mono text-xs leading-relaxed text-muted">
            {formatIzvoza === 'json' ? filtriranoJson : filtriranoXml}
          </pre>
        </section>
      )}

      {/* Glavni prikaz zaloge */}
      {loading ? (
        <div className="rounded-xl border border-border bg-surface p-10 text-center">
          <p className="text-sm text-muted">Nalaganje živil iz tvoje shrambe…</p>
        </div>
      ) : postavke.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-surface/60 px-6 py-14 text-center">
          <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-surface-elevated text-muted">
            <Package size={22} />
          </span>
          <h2 className="text-base font-semibold text-fg">
            {imaAktivneFiltre ? 'Ni ustreznih živil' : 'Tvoja shramba je še prazna'}
          </h2>
          <p className="mt-1 max-w-sm text-sm text-muted">
            {imaAktivneFiltre
              ? 'Za izbrane filtre nismo našli nobenega zapisa. Poskusi počistiti filtre ali poiskati drug izraz.'
              : 'Začni z dodajanjem prvega živila, da boš lažje spremljal zalogo in roke uporabe.'}
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2.5">
            {imaAktivneFiltre && (
              <button type="button" onClick={() => void onReset()} className={secondaryButtonClass}>
                <RotateCcw size={15} />
                Počisti filtre
              </button>
            )}
            <button type="button" onClick={odpriDodajanje} className={`${buttonClass} !w-auto`}>
              <Plus size={15} />
              Dodaj živilo
            </button>
          </div>
        </div>
      ) : pogled === 'tabela' ? (
        /* Pregledna SaaS tabela */
        <div className="overflow-hidden rounded-xl border border-border bg-surface shadow-card">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-border bg-surface-elevated/60 text-[11.5px] font-medium uppercase tracking-wider text-muted">
                  <th className="px-4 py-3">Živilo</th>
                  <th className="px-4 py-3">Kategorija</th>
                  <th className="px-4 py-3">Količina</th>
                  <th className="px-4 py-3">Trgovina</th>
                  <th className="px-4 py-3">Rok uporabe</th>
                  <th className="px-4 py-3 text-right">Dejanja</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {postavke.map((entry) => {
                  const cakaPotrditev = potrdiBrisanjeId === entry.id
                  return (
                    <tr
                      key={entry.id}
                      className="group transition-colors duration-100 hover:bg-surface-hover/55"
                    >
                      <td className="px-4 py-3.5">
                        <div className="font-medium text-fg">{entry.imeZivila}</div>
                        {(entry.opomba || entry.opisZivila) && (
                          <div className="mt-0.5 max-w-xs truncate text-xs text-muted">
                            {entry.opomba || entry.opisZivila}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <span className={badgeSecondary}>{entry.kategorija}</span>
                      </td>
                      <td className="px-4 py-3.5 font-medium tabular-nums text-fg">
                        {entry.kolicina}{' '}
                        <span className="font-normal text-muted">{entry.enota}</span>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="text-fg">{entry.imeTrgovine}</div>
                        <div className="text-xs text-muted">
                          {entry.kraj}
                          {entry.datumNakupa ? ` · ${oblikujDatumSl(entry.datumNakupa)}` : ''}
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <RokBadge rokUporabe={entry.rokUporabe} />
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <div className="inline-flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setPotrdiBrisanjeId(null)
                              odpriUrejanje(entry)
                            }}
                            className={ghostButtonClass}
                            title="Uredi zapis"
                          >
                            <Pencil size={13.5} />
                            Uredi
                          </button>
                          {cakaPotrditev ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                disabled={saving}
                                onClick={() => void onIzbrisi(entry)}
                                className="inline-flex h-8 items-center rounded-md bg-danger-soft px-2.5 text-xs font-semibold text-danger transition-colors hover:bg-danger hover:text-bg cursor-pointer"
                              >
                                Potrdi?
                              </button>
                              <button
                                type="button"
                                onClick={() => setPotrdiBrisanjeId(null)}
                                className={ghostButtonClass}
                                aria-label="Prekliči brisanje"
                              >
                                <X size={13} />
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              disabled={saving}
                              onClick={() => void onIzbrisi(entry)}
                              className={dangerGhostButtonClass}
                              title="Odstrani iz zaloge"
                            >
                              <Trash2 size={13.5} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* Urejena mreža kartic */
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {postavke.map((entry) => {
            const cakaPotrditev = potrdiBrisanjeId === entry.id
            return (
              <article
                key={entry.id}
                className={`${cardClass} flex flex-col justify-between gap-4 hover:border-muted/45`}
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="truncate text-[16px] font-semibold text-fg">
                        {entry.imeZivila}
                      </h3>
                      <p className="mt-0.5 truncate text-xs text-muted">
                        {entry.opisZivila || entry.kategorija}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-lg bg-surface-elevated px-2.5 py-1 text-sm font-semibold tabular-nums text-fg">
                      {entry.kolicina}{' '}
                      <span className="text-xs font-normal text-muted">{entry.enota}</span>
                    </span>
                  </div>

                  <div className="mt-3.5 flex flex-wrap items-center gap-2">
                    <span className={badgeSecondary}>{entry.kategorija}</span>
                    <RokBadge rokUporabe={entry.rokUporabe} />
                  </div>

                  <dl className="mt-4 space-y-1.5 text-xs text-muted">
                    <div className="flex items-center gap-2">
                      <MapPin size={13} className="shrink-0 text-muted/80" />
                      <span>
                        {entry.imeTrgovine} ({entry.kraj})
                      </span>
                    </div>
                    {entry.datumNakupa && (
                      <div className="flex items-center gap-2">
                        <Calendar size={13} className="shrink-0 text-muted/80" />
                        <span>Kupljeno {oblikujDatumSl(entry.datumNakupa)}</span>
                      </div>
                    )}
                    {entry.opomba && (
                      <p className="mt-2 rounded-lg bg-bg/70 px-2.5 py-1.5 text-xs text-fg/90">
                        {entry.opomba}
                      </p>
                    )}
                  </dl>
                </div>

                <div className="flex items-center justify-between border-t border-border-subtle pt-3">
                  <button
                    type="button"
                    onClick={() => {
                      setPotrdiBrisanjeId(null)
                      odpriUrejanje(entry)
                    }}
                    className={ghostButtonClass}
                  >
                    <Pencil size={13.5} />
                    Uredi
                  </button>

                  {cakaPotrditev ? (
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => void onIzbrisi(entry)}
                        className="inline-flex h-8 items-center rounded-md bg-danger-soft px-2.5 text-xs font-semibold text-danger transition-colors hover:bg-danger hover:text-bg cursor-pointer"
                      >
                        Potrdi brisanje
                      </button>
                      <button
                        type="button"
                        onClick={() => setPotrdiBrisanjeId(null)}
                        className={ghostButtonClass}
                      >
                        Prekliči
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void onIzbrisi(entry)}
                      className={dangerGhostButtonClass}
                    >
                      <Trash2 size={13.5} />
                      Odstrani
                    </button>
                  )}
                </div>
              </article>
            )
          })}
        </div>
      )}

      {/* Modalno okno za dodajanje ali urejanje živila */}
      {modalNacin !== 'zaprto' && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]"
          onClick={(e) => {
            if (e.target === e.currentTarget) setModalNacin('zaprto')
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="zaloga-modal-naslov"
            className="animate-fade-slide-up w-full max-w-lg rounded-2xl border border-border bg-surface p-6 shadow-modal"
          >
            <div className="mb-5 flex items-start justify-between gap-3">
              <div>
                <h2 id="zaloga-modal-naslov" className="text-lg font-semibold text-fg">
                  {modalNacin === 'dodaj'
                    ? 'Dodaj živilo v zalogo'
                    : `Uredi: ${urejaniZapis?.imeZivila ?? ''}`}
                </h2>
                <p className="mt-0.5 text-xs text-muted">
                  {modalNacin === 'dodaj'
                    ? 'Izberi obstoječe živilo ali dodaj novo ter nastavi količino in rok uporabe.'
                    : 'Posodobi količino, trgovino, rok uporabe ali dodaj opombo.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalNacin('zaprto')}
                aria-label="Zapri okno"
                className="rounded-lg p-1.5 text-muted transition-colors hover:bg-surface-hover hover:text-fg cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={onModalSubmit} className="space-y-4">
              {modalNacin === 'dodaj' && (
                <>
                  <div className="grid grid-cols-2 rounded-lg border border-border bg-bg p-1">
                    <button
                      type="button"
                      onClick={() => setNacinZivila('obstojece')}
                      className={`h-8 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                        nacinZivila === 'obstojece'
                          ? 'bg-surface text-fg'
                          : 'text-muted hover:text-fg'
                      }`}
                    >
                      Izberi iz seznama
                    </button>
                    <button
                      type="button"
                      onClick={() => setNacinZivila('novo')}
                      className={`h-8 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                        nacinZivila === 'novo'
                          ? 'bg-surface text-fg'
                          : 'text-muted hover:text-fg'
                      }`}
                    >
                      Novo živilo
                    </button>
                  </div>

                  {nacinZivila === 'obstojece' ? (
                    <div className={fieldClass}>
                      <label htmlFor="modal-zivilo" className={labelClass}>
                        Živilo
                      </label>
                      <select
                        id="modal-zivilo"
                        className={selectClass}
                        value={formZiviloId || zivila[0]?.id || ''}
                        onChange={(e) => setFormZiviloId(e.target.value)}
                        required
                      >
                        {zivila.map((z) => (
                          <option key={z.id} value={z.id}>
                            {z.ime} ({z.kategorija} · {z.enota})
                          </option>
                        ))}
                      </select>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className={`${fieldClass} sm:col-span-2`}>
                        <label htmlFor="modal-novo-ime" className={labelClass}>
                          Naziv živila
                        </label>
                        <input
                          id="modal-novo-ime"
                          type="text"
                          required
                          placeholder="npr. Grški jogurt"
                          className={inputClass}
                          value={novoImeZivila}
                          onChange={(e) => setNovoImeZivila(e.target.value)}
                        />
                      </div>
                      <div className={fieldClass}>
                        <label htmlFor="modal-nova-kat" className={labelClass}>
                          Kategorija
                        </label>
                        <input
                          id="modal-nova-kat"
                          type="text"
                          className={inputClass}
                          value={novaKategorija}
                          onChange={(e) => setNovaKategorija(e.target.value)}
                        />
                      </div>
                      <div className={fieldClass}>
                        <label htmlFor="modal-nova-enota" className={labelClass}>
                          Merska enota
                        </label>
                        <input
                          id="modal-nova-enota"
                          type="text"
                          placeholder="kos, l, g, kg"
                          className={inputClass}
                          value={novaEnota}
                          onChange={(e) => setNovaEnota(e.target.value)}
                        />
                      </div>
                      <div className={`${fieldClass} sm:col-span-2`}>
                        <label htmlFor="modal-nov-opis" className={labelClass}>
                          Kratek opis (neobvezno)
                        </label>
                        <input
                          id="modal-nov-opis"
                          type="text"
                          placeholder="npr. Brez dodanega sladkorja"
                          className={inputClass}
                          value={novOpis}
                          onChange={(e) => setNovOpis(e.target.value)}
                        />
                      </div>
                    </div>
                  )}
                </>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className={fieldClass}>
                  <label htmlFor="modal-kolicina" className={labelClass}>
                    Količina {urejaniZapis ? `(${urejaniZapis.enota})` : ''}
                  </label>
                  <input
                    id="modal-kolicina"
                    type="number"
                    step="0.1"
                    min={modalNacin === 'dodaj' ? '0.1' : '0'}
                    required
                    className={inputClass}
                    value={formKolicina}
                    onChange={(e) => setFormKolicina(e.target.value)}
                  />
                </div>

                <div className={fieldClass}>
                  <label htmlFor="modal-trgovina" className={labelClass}>
                    Trgovina
                  </label>
                  <select
                    id="modal-trgovina"
                    className={selectClass}
                    value={formTrgovinaId || trgovine[0]?.id || ''}
                    onChange={(e) => setFormTrgovinaId(e.target.value)}
                    required
                  >
                    {trgovine.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.ime} · {t.kraj}
                      </option>
                    ))}
                  </select>
                </div>

                <div className={fieldClass}>
                  <label htmlFor="modal-nakup" className={labelClass}>
                    Datum nakupa
                  </label>
                  <input
                    id="modal-nakup"
                    type="date"
                    className={inputClass}
                    value={formDatumNakupa}
                    onChange={(e) => setFormDatumNakupa(e.target.value)}
                  />
                </div>

                <div className={fieldClass}>
                  <label htmlFor="modal-rok" className={labelClass}>
                    Rok uporabe (neobvezno)
                  </label>
                  <input
                    id="modal-rok"
                    type="date"
                    className={inputClass}
                    value={formRokUporabe}
                    onChange={(e) => setFormRokUporabe(e.target.value)}
                  />
                </div>
              </div>

              <div className={fieldClass}>
                <label htmlFor="modal-opomba" className={labelClass}>
                  Opomba (neobvezno)
                </label>
                <input
                  id="modal-opomba"
                  type="text"
                  placeholder="npr. Odprto, zgornja polica hladilnika…"
                  className={inputClass}
                  value={formOpomba}
                  onChange={(e) => setFormOpomba(e.target.value)}
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 border-t border-border-subtle pt-4">
                <button
                  type="button"
                  onClick={() => setModalNacin('zaprto')}
                  className={secondaryButtonClass}
                >
                  Prekliči
                </button>
                <button type="submit" disabled={saving} className={`${buttonClass} !w-auto`}>
                  {saving
                    ? 'Shranjujem…'
                    : modalNacin === 'dodaj'
                      ? 'Dodaj v zalogo'
                      : 'Shrani spremembe'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Plavajoče potrditveno obvestilo */}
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
