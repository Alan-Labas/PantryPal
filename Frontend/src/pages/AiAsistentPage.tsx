import { useEffect, useState, type FormEvent } from 'react'
import {
  AlertCircle,
  Check,
  ChefHat,
  Clock,
  Eye,
  Heart,
  Sparkles,
  Users,
} from 'lucide-react'
import {
  badgeNeutral,
  badgePrimary,
  badgeSecondary,
  badgeWarning,
  buttonClass,
  cardClass,
  inputClass,
  labelClass,
  secondaryButtonClass,
  selectClass,
} from '../components/ui.ts'
import { useLlm } from '../hooks/useLlm.ts'
import { priljubljeniService } from '../services/naloga6And7Service.ts'

const fieldClass = 'flex min-w-0 flex-col gap-1.5'

export function AiAsistentPage() {
  const { predogled, rezultat, loading, error, osveziPredogled, generiraj } = useLlm()

  const [vrstaObroka, setVrstaObroka] = useState('Kosilo')
  const [najvecjiCasMin, setNajvecjiCasMin] = useState(30)
  const [steviloPorcij, setSteviloPorcij] = useState(2)
  const [prehranskeOmejitve, setPrehranskeOmejitve] = useState('Brez posebnih omejitev')
  const [poudarek, setPoudarek] = useState(
    'Prednostno porabi živila, ki jim najprej poteče rok uporabe',
  )
  const [dodatnaZelja, setDodatnaZelja] = useState('')

  const [prikaziPodrobnosti, setPrikaziPodrobnosti] = useState<'none' | 'prompt' | 'odgovor'>('none')
  const [shranjeniNaslovi, setShranjeniNaslovi] = useState<Record<string, boolean>>({})
  const [obvestilo, setObvestilo] = useState<string | null>(null)

  const zgradiZahtevo = () => ({
    vrstaObroka,
    najvecjiCasMin,
    steviloPorcij,
    prehranskeOmejitve,
    poudarek,
    dodatnaZelja,
    casBrskalnika: new Date().toLocaleString('sl-SI'),
    casovniPas: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Ljubljana',
    jezikBrskalnika: navigator.language || 'sl-SI',
  })

  useEffect(() => {
    void osveziPredogled({
      vrstaObroka,
      najvecjiCasMin,
      steviloPorcij,
      prehranskeOmejitve,
      poudarek,
      dodatnaZelja,
      casBrskalnika: new Date().toLocaleString('sl-SI'),
      casovniPas: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Ljubljana',
      jezikBrskalnika: navigator.language || 'sl-SI',
    })
  }, [
    vrstaObroka,
    najvecjiCasMin,
    steviloPorcij,
    prehranskeOmejitve,
    poudarek,
    dodatnaZelja,
    osveziPredogled,
  ])

  useEffect(() => {
    if (!obvestilo) return
    const timer = window.setTimeout(() => setObvestilo(null), 3500)
    return () => window.clearTimeout(timer)
  }, [obvestilo])

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    await generiraj(zgradiZahtevo())
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-[26px] font-semibold tracking-tight text-fg">Pametni kuhar</h1>
          <p className="mt-1 text-sm text-muted">
            Prilagojeni predlogi obrokov glede na tvoja trenutna živila v shrambi, čas priprave in
            želje.
          </p>
        </div>

        <button
          type="button"
          onClick={() =>
            setPrikaziPodrobnosti((prev) => (prev === 'prompt' ? 'none' : 'prompt'))
          }
          className={secondaryButtonClass}
        >
          <Eye size={15} />
          {prikaziPodrobnosti === 'prompt' ? 'Skrij predogled vprašanja' : 'Predogled vprašanja'}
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

      {/* Obrazec želja za pripravo obroka */}
      <form onSubmit={onSubmit} className={`${cardClass} space-y-5`}>
        <div>
          <h2 className="flex items-center gap-2 text-[15px] font-semibold text-fg">
            <ChefHat size={17} className="text-primary" />
            Kaj bi danes skuhal?
          </h2>
          <p className="mt-0.5 text-xs text-muted">
            Predlogi samodejno upoštevajo tvojo trenutno zalogo in prednostno vključijo živila pred
            iztekom roka.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          <div className={fieldClass}>
            <label htmlFor="llm-obrok" className={labelClass}>
              Vrsta obroka
            </label>
            <select
              id="llm-obrok"
              className={selectClass}
              value={vrstaObroka}
              onChange={(e) => setVrstaObroka(e.target.value)}
            >
              <option value="Zajtrk">Zajtrk</option>
              <option value="Kosilo">Kosilo</option>
              <option value="Večerja">Večerja</option>
              <option value="Hitra malica / prigrizek">Hitra malica / prigrizek</option>
            </select>
          </div>

          <div className={fieldClass}>
            <label htmlFor="llm-cas" className={labelClass}>
              Največji čas priprave (min)
            </label>
            <input
              id="llm-cas"
              type="number"
              min="5"
              max="240"
              required
              className={inputClass}
              value={najvecjiCasMin}
              onChange={(e) => setNajvecjiCasMin(Number(e.target.value))}
            />
          </div>

          <div className={fieldClass}>
            <label htmlFor="llm-porcije" className={labelClass}>
              Število porcij
            </label>
            <input
              id="llm-porcije"
              type="number"
              min="1"
              max="12"
              required
              className={inputClass}
              value={steviloPorcij}
              onChange={(e) => setSteviloPorcij(Number(e.target.value))}
            />
          </div>

          <div className={fieldClass}>
            <label htmlFor="llm-omejitve" className={labelClass}>
              Prehranske preference
            </label>
            <select
              id="llm-omejitve"
              className={selectClass}
              value={prehranskeOmejitve}
              onChange={(e) => setPrehranskeOmejitve(e.target.value)}
            >
              <option value="Brez posebnih omejitev">Brez posebnih omejitev</option>
              <option value="Vegetarijansko">Vegetarijansko</option>
              <option value="Brez laktoze">Brez laktoze</option>
              <option value="Visokobeljakovinsko">Visokobeljakovinsko</option>
              <option value="Brez glutena">Brez glutena</option>
            </select>
          </div>

          <div className={fieldClass}>
            <label htmlFor="llm-poudarek" className={labelClass}>
              Glavni cilj
            </label>
            <select
              id="llm-poudarek"
              className={selectClass}
              value={poudarek}
              onChange={(e) => setPoudarek(e.target.value)}
            >
              <option value="Prednostno porabi živila, ki jim najprej poteče rok uporabe">
                Porabi živila pred iztekom roka
              </option>
              <option value="Čim hitrejša priprava z minimalno posode">
                Hitra priprava z malo posode
              </option>
              <option value="Topla domača jed iz osnovnih sestavin">
                Topla domača jed iz osnovnih sestavin
              </option>
            </select>
          </div>

          <div className={fieldClass}>
            <label htmlFor="llm-zelja" className={labelClass}>
              Dodatna želja (neobvezno)
            </label>
            <input
              id="llm-zelja"
              type="text"
              placeholder="npr. brez pečice, uporabi jajca…"
              className={inputClass}
              value={dodatnaZelja}
              onChange={(e) => setDodatnaZelja(e.target.value)}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-subtle pt-4">
          <p className="text-xs text-muted">
            Upošteva lokalni čas ({new Date().toLocaleTimeString('sl-SI', { hour: '2-digit', minute: '2-digit' })}) in aktualno stanje tvoje shrambe.
          </p>
          <button type="submit" className={`${buttonClass} sm:w-auto`} disabled={loading}>
            <Sparkles size={15} />
            {loading ? 'Pripravljam predloge…' : 'Predlagaj recepte'}
          </button>
        </div>

        {prikaziPodrobnosti === 'prompt' && predogled?.prompt && (
          <div className="animate-fade-slide-up border-t border-border-subtle pt-4">
            <p className="mb-1.5 text-xs font-medium text-muted">
              Sestavljeno povpraševanje (upošteva tvoje nastavitve in zalogo):
            </p>
            <pre className="max-h-72 overflow-auto whitespace-pre-wrap rounded-lg border border-border-subtle bg-bg p-3.5 font-mono text-xs text-muted">
              {predogled.prompt}
            </pre>
          </div>
        )}
      </form>

      {/* Rezultati predlogov */}
      {rezultat && (
        <div className="space-y-6">
          {/* Povzetek in nasvet */}
          <section className={`${cardClass} space-y-4`}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="max-w-2xl">
                <h2 className="text-[16px] font-semibold text-fg">Priporočila glede na shrambo</h2>
                <p className="mt-1 text-sm leading-relaxed text-muted">
                  {rezultat.odgovor.povzetekKonteksta}
                </p>
              </div>
              <div className="flex items-center gap-3 text-xs text-muted">
                <span className={badgeSecondary}>
                  Povprečno {rezultat.povprecniCasPripraveMin.toFixed(0)} min
                </span>
                <span className={badgePrimary}>
                  {rezultat.steviloUporabljenihZivilIzZaloge} živil iz zaloge
                </span>
              </div>
            </div>

            {(rezultat.odgovor.prednostnaZivilaPredRokom ?? []).length > 0 && (
              <div>
                <p className="mb-2 text-xs font-medium text-muted">
                  Prednostna živila za porabo:
                </p>
                <div className="flex flex-wrap gap-2">
                  {rezultat.odgovor.prednostnaZivilaPredRokom.map((z, idx) => (
                    <span key={idx} className={badgeWarning}>
                      {z}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {rezultat.odgovor.nasvetZaZmanjsanjeOdpadkov && (
              <div className="rounded-lg border border-primary/25 bg-primary-soft px-4 py-3 text-sm text-fg">
                <span className="font-semibold text-primary">Nasvet kuharja: </span>
                {rezultat.odgovor.nasvetZaZmanjsanjeOdpadkov}
              </div>
            )}

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() =>
                  setPrikaziPodrobnosti((prev) => (prev === 'odgovor' ? 'none' : 'odgovor'))
                }
                className="text-xs text-muted transition-colors hover:text-fg cursor-pointer"
              >
                {prikaziPodrobnosti === 'odgovor'
                  ? 'Skrij strukturirani zapis odgovora'
                  : 'Prikaži strukturirani zapis odgovora'}
              </button>
            </div>

            {prikaziPodrobnosti === 'odgovor' && (
              <pre className="max-h-72 overflow-auto rounded-lg border border-border-subtle bg-bg p-3.5 font-mono text-xs text-muted">
                {JSON.stringify(rezultat.odgovor, null, 2)}
              </pre>
            )}
          </section>

          {/* Predlagani recepti */}
          <section className="space-y-3.5">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-muted">
              Predlagane jedi ({rezultat.odgovor.recepti.length})
            </h2>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              {rezultat.odgovor.recepti.map((r, idx) => {
                const jeShranjen = Boolean(shranjeniNaslovi[r.naslov])
                return (
                  <article
                    key={idx}
                    className={`${cardClass} flex flex-col justify-between gap-4 hover:border-muted/45`}
                  >
                    <div className="space-y-3.5">
                      <div className="flex items-start justify-between gap-2.5">
                        <h3 className="text-[16px] font-semibold leading-snug text-fg">
                          {r.naslov}
                        </h3>
                        <span className={badgePrimary}>
                          <Clock size={12} />
                          {r.casPripraveMin} min
                        </span>
                      </div>

                      <div className="flex items-center gap-3 text-xs text-muted">
                        <span>{r.vrstaObroka}</span>
                        <span>·</span>
                        <span className="inline-flex items-center gap-1">
                          <Users size={12.5} />
                          {r.steviloPorcij} porcij
                        </span>
                      </div>

                      <p className="text-xs leading-relaxed text-muted">{r.utemeljitevIzbire}</p>

                      <div>
                        <p className="mb-1.5 text-[11px] font-medium uppercase tracking-wider text-muted">
                          Iz tvoje shrambe
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {(r.uporabljenaZivilaIzZaloge ?? []).map((z, i) => (
                            <span key={i} className={badgePrimary}>
                              {z}
                            </span>
                          ))}
                        </div>
                      </div>

                      <div>
                        <p className="mb-1.5 text-[11px] font-medium uppercase tracking-wider text-muted">
                          Dodatne sestavine
                        </p>
                        {(r.manjkajoceSestavine ?? []).length === 0 ? (
                          <p className="text-xs text-primary">Vse sestavine že imaš doma.</p>
                        ) : (
                          <div className="flex flex-wrap gap-1.5">
                            {r.manjkajoceSestavine.map((m, i) => (
                              <span key={i} className={badgeNeutral}>
                                {m}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="rounded-lg border border-border-subtle bg-bg/70 p-3">
                        <p className="mb-1.5 text-[11px] font-medium uppercase tracking-wider text-muted">
                          Postopek priprave
                        </p>
                        <ol className="list-decimal space-y-1.5 pl-4 text-xs leading-relaxed text-fg/90">
                          {(r.korakiPriprave ?? []).map((k, i) => (
                            <li key={i}>{k.replace(/^\d+\.\s*/, '')}</li>
                          ))}
                        </ol>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={async () => {
                        await priljubljeniService.create({
                          naslov: r.naslov,
                          kategorija: r.vrstaObroka,
                          virTip: 'AI_GEMINI',
                          porcije: `${r.steviloPorcij} porcij`,
                          skupniCas: `${r.casPripraveMin} min`,
                          sestavineTekst: [
                            ...(r.uporabljenaZivilaIzZaloge ?? []),
                            ...(r.manjkajoceSestavine ?? []),
                          ].join(', '),
                          opombaUporabnika: r.utemeljitevIzbire,
                          ocena: 5,
                        })
                        setShranjeniNaslovi((prev) => ({ ...prev, [r.naslov]: true }))
                        setObvestilo(`Recept »${r.naslov}« je bil shranjen med priljubljene.`)
                      }}
                      className={jeShranjen ? `${secondaryButtonClass} w-full` : `${secondaryButtonClass} w-full`}
                    >
                      <Heart
                        size={14}
                        className={jeShranjen ? 'fill-danger text-danger' : 'text-danger'}
                      />
                      {jeShranjen ? 'Shranjeno med priljubljene' : 'Shrani med priljubljene'}
                    </button>
                  </article>
                )
              })}
            </div>
          </section>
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
