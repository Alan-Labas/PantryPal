import { useEffect, useState } from 'react'
import {
  Activity,
  AlertCircle,
  Check,
  Code2,
  Minus,
  Play,
  Plus,
  Radio,
  RefreshCw,
  Square,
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
import { useGrpc } from '../hooks/useGrpc.ts'

const fieldClass = 'flex min-w-0 flex-col gap-1.5'

function nujnostBadge(nujnost: string) {
  switch (nujnost) {
    case 'POTEKLO':
      return badgeDanger
    case 'NUJNO PORABITI':
    case 'OPOZORILO':
      return badgeWarning
    case 'VARNO':
      return badgePrimary
    default:
      return badgeNeutral
  }
}

export function GrpcPage() {
  const {
    referencniDatum,
    setReferencniDatum,
    protoInfo,
    seznam,
    statistika,
    zadnjaPosodobitev,
    streamDogodki,
    isStreaming,
    isLoading,
    error,
    kliciZalogoPoKategoriji,
    kliciStatistiko,
    kliciPosodobiKolicino,
    zazeniStream,
    ustaviStream,
  } = useGrpc()

  const [izbranaKategorija, setIzbranaKategorija] = useState('Vse')
  const [pragDni, setPragDni] = useState(7)
  const [zakasnitevMs, setZakasnitevMs] = useState(250)
  const [samoKriticni, setSamoKriticni] = useState(false)
  const [pokaziShemo, setPokaziShemo] = useState(false)
  const [obvestilo, setObvestilo] = useState<string | null>(null)

  useEffect(() => {
    if (!zadnjaPosodobitev) return
    setObvestilo(
      `Količina za »${zadnjaPosodobitev.imeZivila}« posodobljena na ${zadnjaPosodobitev.kolicina} ${zadnjaPosodobitev.enota}.`,
    )
  }, [zadnjaPosodobitev])

  useEffect(() => {
    if (!obvestilo) return
    const timer = window.setTimeout(() => setObvestilo(null), 3000)
    return () => window.clearTimeout(timer)
  }, [obvestilo])

  const kategorije = ['Vse', ...(statistika?.razpolozljiveKategorije ?? [])]

  const obSpremembiKategorije = (kat: string) => {
    setIzbranaKategorija(kat)
    void kliciZalogoPoKategoriji(kat)
  }

  const obPosodobitviStatistike = () => {
    void kliciStatistiko(pragDni)
    void kliciZalogoPoKategoriji(izbranaKategorija)
  }

  const zadnjiStream = streamDogodki[streamDogodki.length - 1]
  const napredekOdstotek =
    zadnjiStream && zadnjiStream.skupajVTok > 0
      ? Math.round((zadnjiStream.zaporednaStevilka / zadnjiStream.skupajVTok) * 100)
      : 0

  return (
    <div className="space-y-6">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-[26px] font-semibold tracking-tight text-fg">
              Spremljanje v živo
            </h1>
            {protoInfo && (
              <span className={badgePrimary}>
                <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                Aktivna povezava
              </span>
            )}
          </div>
          <p className="mt-1 text-sm text-muted">
            Sprotno preverjanje rokov uporabe, pregled stanja po kategorijah in hitro prilagajanje
            količin.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setPokaziShemo((p) => !p)}
          className={secondaryButtonClass}
        >
          <Code2 size={15} />
          {pokaziShemo ? 'Skrij tehnično shemo' : 'Tehnična shema'}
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

      {pokaziShemo && protoInfo && (
        <section className={`${cardClass} animate-fade-slide-up space-y-2.5`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-fg">
              Definicija storitve ({protoInfo.imeDatoteke}) · vrata {protoInfo.grpcPort}
            </span>
            <span className={badgeNeutral}>gRPC / Protocol Buffers</span>
          </div>
          <pre className="max-h-80 overflow-auto rounded-lg border border-border-subtle bg-bg p-3.5 font-mono text-xs leading-relaxed text-muted">
            {protoInfo.vsebina}
          </pre>
        </section>
      )}

      {/* 1. Pregled stanja rokov uporabe */}
      <section className={`${cardClass} space-y-4`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-[15px] font-semibold text-fg">Pregled stanja rokov uporabe</h2>
            <p className="mt-0.5 text-xs text-muted">
              Nastavi referenčni datum in število dni za pravočasno opozorilo.
            </p>
          </div>
          <button
            type="button"
            onClick={obPosodobitviStatistike}
            disabled={isLoading}
            className={`${buttonClass} !w-auto`}
          >
            <RefreshCw size={15} className={isLoading ? 'animate-spin' : ''} />
            Preračunaj stanje
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <div className={fieldClass}>
            <label htmlFor="grpc-ref-datum" className={labelClass}>
              Referenčni datum
            </label>
            <input
              id="grpc-ref-datum"
              type="date"
              value={referencniDatum}
              onChange={(e) => setReferencniDatum(e.target.value)}
              className={inputClass}
            />
          </div>
          <div className={fieldClass}>
            <label htmlFor="grpc-prag-dni" className={labelClass}>
              Opozorilo pred iztekom (dni)
            </label>
            <input
              id="grpc-prag-dni"
              type="number"
              min={1}
              max={60}
              value={pragDni}
              onChange={(e) => setPragDni(Number(e.target.value) || 7)}
              className={inputClass}
            />
          </div>
        </div>

        {statistika && (
          <div className="grid grid-cols-2 gap-3 pt-1 sm:grid-cols-5">
            <div className="rounded-lg border border-border-subtle bg-bg/70 px-3.5 py-3">
              <p className="text-xs text-muted">Skupaj</p>
              <p className="mt-1 text-xl font-semibold tabular-nums text-fg">
                {statistika.skupajZapisov}
              </p>
            </div>
            <div className="rounded-lg border border-border-subtle bg-bg/70 px-3.5 py-3">
              <p className="text-xs text-muted">Poteklo</p>
              <p className="mt-1 text-xl font-semibold tabular-nums text-danger">
                {statistika.poteklihZapisov}
              </p>
            </div>
            <div className="rounded-lg border border-border-subtle bg-bg/70 px-3.5 py-3">
              <p className="text-xs text-muted">V {statistika.pragDniOpozorila} dneh</p>
              <p className="mt-1 text-xl font-semibold tabular-nums text-warning">
                {statistika.kmaluPoteceZapisov}
              </p>
            </div>
            <div className="rounded-lg border border-border-subtle bg-bg/70 px-3.5 py-3">
              <p className="text-xs text-muted">Varno</p>
              <p className="mt-1 text-xl font-semibold tabular-nums text-primary">
                {statistika.varnihZapisov}
              </p>
            </div>
            <div className="rounded-lg border border-border-subtle bg-bg/70 px-3.5 py-3">
              <p className="text-xs text-muted">Delež kritičnih</p>
              <p className="mt-1 text-xl font-semibold tabular-nums text-fg">
                {statistika.delezKriticnihOdstotek.toFixed(1)} %
              </p>
            </div>
          </div>
        )}
      </section>

      {/* 2. Sprotno preverjanje po nujnosti v živo */}
      <section className={`${cardClass} space-y-4`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-[15px] font-semibold text-fg">
              <Activity size={16} className="text-primary" />
              Sprotno preverjanje kritičnih živil
            </h2>
            <p className="mt-0.5 text-xs text-muted">
              Sistem postopoma pregleda celotno zalogo po nujnosti in sproti prikazuje priporočila.
            </p>
          </div>
          <div>
            {!isStreaming ? (
              <button
                type="button"
                onClick={() => zazeniStream(zakasnitevMs, samoKriticni)}
                className={`${buttonClass} !w-auto`}
              >
                <Play size={14} />
                Zaženi preverjanje v živo
              </button>
            ) : (
              <button type="button" onClick={ustaviStream} className={secondaryButtonClass}>
                <Square size={14} />
                Ustavi
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 rounded-lg border border-border-subtle bg-bg/50 p-3.5 sm:grid-cols-2">
          <div>
            <label htmlFor="grpc-zakasnitev" className={labelClass}>
              Hitrost izpisa: <span className="tabular-nums text-fg">{zakasnitevMs} ms</span>
            </label>
            <input
              id="grpc-zakasnitev"
              type="range"
              min={50}
              max={800}
              step={50}
              value={zakasnitevMs}
              onChange={(e) => setZakasnitevMs(Number(e.target.value))}
              className="mt-2 w-full accent-primary"
            />
          </div>
          <div className="flex items-center">
            <label className="flex cursor-pointer items-center gap-2.5 text-sm text-fg">
              <input
                type="checkbox"
                checked={samoKriticni}
                onChange={(e) => setSamoKriticni(e.target.checked)}
                className="h-4 w-4 rounded accent-primary"
              />
              Prikaži samo potekla in nujna živila
            </label>
          </div>
        </div>

        {(isStreaming || streamDogodki.length > 0) && (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-muted">
              <span className="inline-flex items-center gap-1.5">
                <Radio
                  size={13}
                  className={isStreaming ? 'animate-pulse text-warning' : 'text-primary'}
                />
                {isStreaming ? 'Preverjanje poteka v živo…' : 'Preverjanje uspešno zaključeno'}
              </span>
              <span className="tabular-nums">
                {streamDogodki.length} / {zadnjiStream?.skupajVTok ?? streamDogodki.length} (
                {napredekOdstotek} %)
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-bg">
              <div
                className="h-full rounded-full bg-primary transition-all duration-200"
                style={{ width: `${napredekOdstotek}%` }}
              />
            </div>
          </div>
        )}

        {streamDogodki.length > 0 && (
          <div className="max-h-72 divide-y divide-border-subtle overflow-y-auto rounded-lg border border-border-subtle bg-bg/60">
            {streamDogodki.map((d) => (
              <div
                key={d.zaporednaStevilka}
                className="flex flex-col justify-between gap-2 px-3.5 py-2.5 text-sm sm:flex-row sm:items-center"
              >
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="w-10 font-mono text-xs text-muted">
                    {d.zaporednaStevilka}/{d.skupajVTok}
                  </span>
                  <span className={nujnostBadge(d.nujnost)}>{d.nujnost}</span>
                  <span className="font-medium text-fg">{d.postavka.imeZivila}</span>
                  <span className="text-xs text-muted">
                    {d.postavka.kolicina} {d.postavka.enota} · {d.postavka.trgovina}
                  </span>
                </div>
                <span className="text-xs text-muted">{d.priporocilo}</span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 3. Hitro urejanje količin po kategorijah */}
      <section className="overflow-hidden rounded-xl border border-border bg-surface shadow-card">
        <div className="space-y-3.5 border-b border-border p-5">
          <div>
            <h2 className="text-[15px] font-semibold text-fg">
              Hitro prilagajanje količin po kategorijah
            </h2>
            <p className="mt-0.5 text-xs text-muted">
              Izberi kategorijo in z enim klikom povečaj ali zmanjšaj zalogo posameznega živila.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {kategorije.map((kat) => {
              const aktiven = izbranaKategorija === kat
              return (
                <button
                  key={kat}
                  type="button"
                  onClick={() => obSpremembiKategorije(kat)}
                  className={`h-8 rounded-lg border px-3 text-xs font-medium transition-colors cursor-pointer ${
                    aktiven
                      ? 'border-primary/50 bg-primary-soft text-primary'
                      : 'border-border bg-bg text-muted hover:border-muted/50 hover:text-fg'
                  }`}
                >
                  {kat}
                </button>
              )
            })}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-border bg-surface-elevated/60 text-[11.5px] font-medium uppercase tracking-wider text-muted">
                <th className="px-5 py-3">Živilo</th>
                <th className="px-4 py-3">Kategorija</th>
                <th className="px-4 py-3">Trgovina</th>
                <th className="px-4 py-3">Rok uporabe</th>
                <th className="px-4 py-3">Količina</th>
                <th className="px-5 py-3 text-right">Prilagodi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {(seznam?.postavke ?? []).map((p) => (
                <tr key={p.id} className="transition-colors hover:bg-surface-hover/55">
                  <td className="px-5 py-3.5 font-medium text-fg">{p.imeZivila}</td>
                  <td className="px-4 py-3.5">
                    <span className={badgeSecondary}>{p.kategorija}</span>
                  </td>
                  <td className="px-4 py-3.5 text-muted">
                    {p.trgovina} ({p.kraj})
                  </td>
                  <td className="px-4 py-3.5">
                    {!p.rokUporabe ? (
                      <span className={badgeNeutral}>Brez roka</span>
                    ) : p.jePoteklo ? (
                      <span className={badgeDanger}>
                        {p.rokUporabe} ({p.dniDoPoteka} d)
                      </span>
                    ) : p.dniDoPoteka <= pragDni ? (
                      <span className={badgeWarning}>
                        {p.rokUporabe} (+{p.dniDoPoteka} d)
                      </span>
                    ) : (
                      <span className={badgePrimary}>
                        {p.rokUporabe} (+{p.dniDoPoteka} d)
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3.5 font-semibold tabular-nums text-fg">
                    {p.kolicina} <span className="font-normal text-muted">{p.enota}</span>
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={isLoading}
                        onClick={() =>
                          void kliciPosodobiKolicino(p.id, -1, izbranaKategorija, pragDni)
                        }
                        className={`${secondaryButtonClass} !h-8 !px-2.5 !text-xs`}
                        title="Zmanjšaj količino za 1"
                      >
                        <Minus size={12.5} /> 1
                      </button>
                      <button
                        type="button"
                        disabled={isLoading}
                        onClick={() =>
                          void kliciPosodobiKolicino(p.id, 1, izbranaKategorija, pragDni)
                        }
                        className={`${buttonClass} !h-8 !w-auto !px-2.5 !text-xs`}
                        title="Povečaj količino za 1"
                      >
                        <Plus size={12.5} /> 1
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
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
