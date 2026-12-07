import { useCallback, useEffect, useState, type FormEvent } from 'react'
import {
  AlertTriangle,
  Check,
  Code2,
  Play,
  RefreshCw,
  Send,
  ShieldCheck,
  ShoppingCart,
  Square,
  Timer,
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
import type { PipeOdgovor, PipeStatusOdgovor } from '../domain/naloga6And7.ts'
import { pipeService } from '../services/naloga6And7Service.ts'

const fieldClass = 'flex min-w-0 flex-col gap-1.5'

export function PipePage() {
  const [status, setStatus] = useState<PipeStatusOdgovor | null>(null)
  const [odgovor, setOdgovor] = useState<PipeOdgovor | null>(null)
  const [loading, setLoading] = useState(false)
  const [processBusy, setProcessBusy] = useState(false)
  const [prikaziTehnicno, setPrikaziTehnicno] = useState(false)
  const [obvestilo, setObvestilo] = useState<string | null>(null)

  const [referencniDatum, setReferencniDatum] = useState('2026-10-27')
  const [steviloOseb, setSteviloOseb] = useState(2)
  const [pragNujnostiDni, setPragNujnostiDni] = useState(7)
  const [dnevniProracunEur, setDnevniProracunEur] = useState(15)
  const [simulirajZakasnitevMs, setSimulirajZakasnitevMs] = useState(0)

  const osveziStatus = useCallback(async () => {
    try {
      const s = await pipeService.getStatus()
      setStatus(s)
    } catch {
      // tiho
    }
  }, [])

  useEffect(() => {
    void osveziStatus()
  }, [osveziStatus])

  useEffect(() => {
    if (!obvestilo) return
    const timer = window.setTimeout(() => setObvestilo(null), 3200)
    return () => window.clearTimeout(timer)
  }, [obvestilo])

  const zazeniProces = async () => {
    setProcessBusy(true)
    try {
      const s = await pipeService.startServer()
      setStatus(s)
      if (s.streznikAktiven) {
        setObvestilo('Analitični proces je zagnan in pripravljen.')
      }
    } finally {
      setProcessBusy(false)
    }
  }

  const ustaviProces = async () => {
    setProcessBusy(true)
    try {
      const s = await pipeService.stopServer()
      setStatus(s)
      setObvestilo('Analitični proces je bil ustavljen.')
    } finally {
      setProcessBusy(false)
    }
  }

  const posljiPrekCevi = async (e: FormEvent) => {
    e.preventDefault()
    setLoading(true)
    try {
      const res = await pipeService.izvediAnalizo({
        referencniDatum,
        steviloOseb,
        pragNujnostiDni,
        dnevniProracunEur,
        simulirajZakasnitevMs,
      })
      setOdgovor(res)
      await osveziStatus()
    } finally {
      setLoading(false)
    }
  }

  const tveganjeBarva =
    (odgovor?.indeksTveganjaZavrzenja ?? 0) >= 65
      ? 'bg-danger'
      : (odgovor?.indeksTveganjaZavrzenja ?? 0) >= 40
        ? 'bg-warning'
        : 'bg-primary'

  return (
    <div className="space-y-6">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-[26px] font-semibold tracking-tight text-fg">Analiza tveganja</h1>
            <span className={status?.streznikAktiven ? badgePrimary : badgeDanger}>
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  status?.streznikAktiven ? 'bg-primary' : 'bg-danger'
                }`}
              />
              {status?.streznikAktiven ? 'Storitev aktivna' : 'Storitev ustavljena'}
            </span>
          </div>
          <p className="mt-1 text-sm text-muted">
            Ocena tveganja zavržene hrane, prednostni načrt porabe in predlog pametnega
            nakupovalnega seznama.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setPrikaziTehnicno((v) => !v)}
          className={secondaryButtonClass}
        >
          <Code2 size={15} />
          {prikaziTehnicno ? 'Skrij podrobnosti povezave' : 'Podrobnosti povezave'}
        </button>
      </header>

      {/* Umirjena vrstica stanja analitičnega procesa (omogoča testiranje razpoložljivosti) */}
      <section className={`${cardClass} !p-4`}>
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-sm font-medium text-fg">
              <ShieldCheck size={16} className="text-primary" />
              <span>Zunanji analitični proces (poimenovane cevi)</span>
              {status?.streznikPid && (
                <span className="font-mono text-xs text-muted">
                  · Aplikacija #{status.odjemalecPid} ⇄ Proces #{status.streznikPid}
                </span>
              )}
            </div>
            <p className="mt-0.5 text-xs text-muted">
              {status?.sporocilo ?? 'Preverjanje razpoložljivosti…'}
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap gap-2">
            {status?.streznikAktiven ? (
              <button
                type="button"
                disabled={processBusy}
                onClick={() => void ustaviProces()}
                className={`${secondaryButtonClass} !h-9 !px-3 !text-xs`}
              >
                <Square size={13} />
                Ustavi proces
              </button>
            ) : (
              <button
                type="button"
                disabled={processBusy}
                onClick={() => void zazeniProces()}
                className={`${buttonClass} !h-9 !w-auto !px-3 !text-xs`}
              >
                <Play size={13} />
                Zaženi proces
              </button>
            )}
            <button
              type="button"
              onClick={() => void osveziStatus()}
              className={`${secondaryButtonClass} !h-9 !px-2.5 !text-xs`}
              title="Osveži stanje"
            >
              <RefreshCw size={13.5} />
            </button>
          </div>
        </div>

        {prikaziTehnicno && status && (
          <div className="animate-fade-slide-up mt-3.5 grid grid-cols-1 gap-2.5 border-t border-border-subtle pt-3.5 text-xs sm:grid-cols-2">
            <div className="rounded-lg border border-border-subtle bg-bg/70 px-3 py-2">
              <span className="text-muted">Cev za zahteve: </span>
              <code className="text-fg">{status.potCeviZahteva}</code>
            </div>
            <div className="rounded-lg border border-border-subtle bg-bg/70 px-3 py-2">
              <span className="text-muted">Cev za odgovore: </span>
              <code className="text-fg">{status.potCeviOdgovor}</code>
            </div>
          </div>
        )}
      </section>

      {/* Parametri analize */}
      <form onSubmit={posljiPrekCevi} className={`${cardClass} space-y-4`}>
        <h2 className="text-[15px] font-semibold text-fg">Nastavitve analize gospodinjstva</h2>

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-5">
          <div className={fieldClass}>
            <label htmlFor="pipe-datum" className={labelClass}>
              Referenčni datum
            </label>
            <input
              id="pipe-datum"
              type="date"
              className={inputClass}
              value={referencniDatum}
              onChange={(e) => setReferencniDatum(e.target.value)}
            />
          </div>

          <div className={fieldClass}>
            <label htmlFor="pipe-oseb" className={labelClass}>
              Število oseb
            </label>
            <input
              id="pipe-oseb"
              type="number"
              min={1}
              max={12}
              className={inputClass}
              value={steviloOseb}
              onChange={(e) => setSteviloOseb(Number(e.target.value) || 1)}
            />
          </div>

          <div className={fieldClass}>
            <label htmlFor="pipe-prag" className={labelClass}>
              Prag nujnosti (dni)
            </label>
            <input
              id="pipe-prag"
              type="number"
              min={1}
              max={60}
              className={inputClass}
              value={pragNujnostiDni}
              onChange={(e) => setPragNujnostiDni(Number(e.target.value) || 7)}
            />
          </div>

          <div className={fieldClass}>
            <label htmlFor="pipe-proracun" className={labelClass}>
              Dnevni proračun (€)
            </label>
            <input
              id="pipe-proracun"
              type="number"
              min={5}
              max={200}
              className={inputClass}
              value={dnevniProracunEur}
              onChange={(e) => setDnevniProracunEur(Number(e.target.value) || 15)}
            />
          </div>

          <div className={fieldClass}>
            <label htmlFor="pipe-delay" className={labelClass}>
              <Timer size={12.5} className="mr-1 inline" />
              Test zakasnitve ({simulirajZakasnitevMs} ms)
            </label>
            <input
              id="pipe-delay"
              type="range"
              min={0}
              max={5500}
              step={500}
              value={simulirajZakasnitevMs}
              onChange={(e) => setSimulirajZakasnitevMs(Number(e.target.value))}
              className="mt-2.5 w-full accent-primary"
            />
          </div>
        </div>

        <div className="flex justify-end border-t border-border-subtle pt-3.5">
          <button type="submit" disabled={loading} className={`${buttonClass} sm:w-auto`}>
            <Send size={15} />
            {loading ? 'Analiziram zalogo…' : 'Izvedi analizo zaloge'}
          </button>
        </div>
      </form>

      {/* Prijazno sporočilo ob nedostopnosti ali prekoračitvi časa */}
      {odgovor && !odgovor.uspeh && (
        <div
          role="alert"
          className="animate-fade-slide-up flex flex-col justify-between gap-4 rounded-xl border border-warning/35 bg-warning-soft p-4 text-sm sm:flex-row sm:items-center"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle size={18} className="mt-0.5 shrink-0 text-warning" />
            <div>
              <p className="font-semibold text-fg">
                Analitični proces trenutno ni na voljo
              </p>
              <p className="mt-0.5 text-xs text-muted">{odgovor.sporocilo}</p>
            </div>
          </div>
          {!status?.streznikAktiven && (
            <button
              type="button"
              disabled={processBusy}
              onClick={() => void zazeniProces()}
              className={`${buttonClass} !h-9 !w-auto shrink-0 !px-3.5 !text-xs`}
            >
              <Play size={13} />
              Zaženi proces
            </button>
          )}
        </div>
      )}

      {/* Rezultati analize */}
      {odgovor && odgovor.uspeh && (
        <div className="space-y-6">
          {/* Povzetek */}
          <section className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
            <div className="rounded-xl border border-border bg-surface px-4 py-3.5">
              <p className="text-xs font-medium text-muted">Indeks tveganja</p>
              <div className="mt-1.5 flex items-baseline gap-2">
                <span className="text-2xl font-semibold tabular-nums text-fg">
                  {odgovor.indeksTveganjaZavrzenja}
                </span>
                <span className="text-xs text-muted">/ 100 · {odgovor.stopnjaTveganja}</span>
              </div>
              <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-bg">
                <div
                  className={`h-full rounded-full ${tveganjeBarva}`}
                  style={{ width: `${odgovor.indeksTveganjaZavrzenja}%` }}
                />
              </div>
            </div>

            <div className="rounded-xl border border-border bg-surface px-4 py-3.5">
              <p className="text-xs font-medium text-muted">Ogrožena vrednost</p>
              <p className="mt-1.5 text-2xl font-semibold tabular-nums text-danger">
                {odgovor.ocenjenaVrednostOgrozeneHraneEur.toFixed(2)} €
              </p>
              <p className="mt-0.5 text-xs tabular-nums text-muted">
                od {odgovor.skupnaOcenjenaVrednostZalogeEur.toFixed(2)} € skupaj
              </p>
            </div>

            <div className="rounded-xl border border-border bg-surface px-4 py-3.5">
              <p className="text-xs font-medium text-muted">Poteklo / Nujno</p>
              <p className="mt-1.5 text-2xl font-semibold tabular-nums">
                <span className="text-danger">{odgovor.steviloPoteklih}</span>
                <span className="mx-1.5 text-base font-normal text-muted">/</span>
                <span className="text-warning">{odgovor.steviloNujnih}</span>
              </p>
              <p className="mt-0.5 text-xs text-muted">zapisov v shrambi</p>
            </div>

            <div className="rounded-xl border border-border bg-surface px-4 py-3.5">
              <p className="text-xs font-medium text-muted">Predlogi za nakup</p>
              <p className="mt-1.5 text-2xl font-semibold tabular-nums text-primary">
                {odgovor.predlaganiNakupovalniSeznam.length}
              </p>
              <p className="mt-0.5 text-xs tabular-nums text-muted">
                Izračunano v {odgovor.casObdelaveMs} ms
              </p>
            </div>
          </section>

          {/* Prednostni načrt + nakupovalni seznam */}
          <section className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <div className={cardClass}>
              <h3 className="mb-3.5 text-[15px] font-semibold text-fg">
                Prednostni načrt porabe ({odgovor.prioritetniNacrtPorabe.length})
              </h3>
              {odgovor.prioritetniNacrtPorabe.length === 0 ? (
                <p className="text-sm text-muted">
                  Vsa živila imajo dovolj časa do izteka roka uporabe.
                </p>
              ) : (
                <div className="max-h-80 space-y-2.5 overflow-y-auto pr-1">
                  {odgovor.prioritetniNacrtPorabe.map((d) => (
                    <div
                      key={d.zapisId}
                      className="rounded-lg border border-border-subtle bg-bg/70 p-3 text-sm"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-fg">
                          {d.imeZivila}{' '}
                          <span className="font-normal text-muted">
                            ({d.kolicina} {d.enota})
                          </span>
                        </span>
                        <span
                          className={
                            d.stopnjaNujnosti === 'POTEKLO' || d.stopnjaNujnosti === 'KRITIČNO'
                              ? badgeDanger
                              : badgeWarning
                          }
                        >
                          {d.stopnjaNujnosti}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-muted">
                        Rok {d.rokUporabe} · {d.priporocenObrok} · ~{d.ocenjenaVrednostEur.toFixed(2)}{' '}
                        €
                      </p>
                      <p className="mt-1.5 text-xs text-fg/90">{d.ukrep}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className={cardClass}>
              <h3 className="mb-3.5 flex items-center gap-2 text-[15px] font-semibold text-fg">
                <ShoppingCart size={16} className="text-primary" />
                Predlagani nakupovalni seznam ({odgovor.predlaganiNakupovalniSeznam.length})
              </h3>
              {odgovor.predlaganiNakupovalniSeznam.length === 0 ? (
                <p className="text-sm text-muted">
                  Osnovne kategorije v tvoji shrambi so trenutno dobro založene.
                </p>
              ) : (
                <div className="max-h-80 space-y-2.5 overflow-y-auto pr-1">
                  {odgovor.predlaganiNakupovalniSeznam.map((n, i) => (
                    <div
                      key={i}
                      className="rounded-lg border border-border-subtle bg-bg/70 p-3 text-sm"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-fg">{n.predlogArtikla}</span>
                        <span className={badgeSecondary}>~{n.ocenjenaCenaEur.toFixed(2)} €</span>
                      </div>
                      <p className="mt-1 text-xs text-muted">
                        {n.kategorija} · {n.priporocenaKolicina} · Prioriteta: {n.prioriteta}
                      </p>
                      <p className="mt-1.5 text-xs text-fg/90">{n.razlog}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* Analiza po kategorijah */}
          <section className={cardClass}>
            <h3 className="mb-3.5 text-[15px] font-semibold text-fg">Pregled po kategorijah</h3>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {odgovor.analizaPoKategorijah.map((k) => (
                <div
                  key={k.kategorija}
                  className="rounded-lg border border-border-subtle bg-bg/70 p-3.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-fg">{k.kategorija}</span>
                    <span
                      className={
                        k.ocenaStanja === 'KRITIČNO'
                          ? badgeDanger
                          : k.ocenaStanja === 'POZOR'
                            ? badgeWarning
                            : badgePrimary
                      }
                    >
                      {k.ocenaStanja}
                    </span>
                  </div>
                  <p className="mt-2 text-muted">
                    Zapisov: <strong className="text-fg">{k.steviloZapisov}</strong> · Kritičnih:{' '}
                    <strong className="text-fg">{k.kriticnihZapisov}</strong>
                  </p>
                  <p className="mt-0.5 tabular-nums text-muted">
                    Ocenjena vrednost: ~{k.ocenjenaVrednostEur.toFixed(2)} €
                  </p>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* Tehnični zapis izmenjanih sporočil (samo na zahtevo) */}
      {prikaziTehnicno && odgovor && (
        <section className={`${cardClass} animate-fade-slide-up space-y-3`}>
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-fg">Izmenjana sporočila prek poimenovanih cevi</h3>
            <span className={badgeNeutral}>
              Odjemalec #{odgovor.odjemalecPid} → Strežnik #{odgovor.streznikPid}
            </span>
          </div>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div>
              <p className="mb-1 text-xs text-muted">Poslana zahteva:</p>
              <pre className="max-h-56 overflow-auto rounded-lg border border-border-subtle bg-bg p-3 font-mono text-[11px] text-muted">
                {odgovor.surovaZahtevaJson}
              </pre>
            </div>
            <div>
              <p className="mb-1 text-xs text-muted">Prejet odgovor:</p>
              <pre className="max-h-56 overflow-auto rounded-lg border border-border-subtle bg-bg p-3 font-mono text-[11px] text-muted">
                {odgovor.suroviOdgovorJson || '(brez odgovora)'}
              </pre>
            </div>
          </div>
        </section>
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
