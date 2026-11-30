import { useMemo, useState, type FormEvent } from 'react'
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend,
  type ChartOptions,
} from 'chart.js'
import { Bar, Line } from 'react-chartjs-2'
import { AlertCircle, RefreshCw, SlidersHorizontal } from 'lucide-react'
import {
  buttonClass,
  cardClass,
  labelClass,
  selectClass,
} from '../components/ui.ts'
import { useOdprtiPodatki } from '../hooks/useOdprtiPodatki.ts'
import { useTheme } from '../theme/ThemeContext.tsx'

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend,
)

// Umirjena, medsebojno usklajena barvna paleta za grafe
const BARVE_SERIJ: Record<string, string> = {
  '1': '#75A9D6', // Skupaj – nežna modra
  '2': '#E8B46A', // Proizvodnja – topla oranžna
  '3': '#9B8EC7', // Trgovina – umirjena vijolična
  '4': '#D97979', // Gostinstvo – umirjena rdeča
  '5': '#65B88A', // Gospodinjstva – primarna zelena
}

const fieldClass = 'flex min-w-0 flex-col gap-1.5'

export function OdprtiPodatkiPage() {
  const { resolved } = useTheme()
  const { podatki, loading, error, refresh } = useOdprtiPodatki()
  const [od, setOd] = useState(2013)
  const [doLeta, setDoLeta] = useState(2025)
  const [primerjalnoLeto, setPrimerjalnoLeto] = useState(2025)
  const [izbraneKode, setIzbraneKode] = useState<string[]>(['1', '5'])

  const isDark = resolved === 'dark'

  const preklopiKodo = (koda: string) => {
    setIzbraneKode((prej) => {
      if (prej.includes(koda)) {
        return prej.length > 1 ? prej.filter((k) => k !== koda) : prej
      }
      return [...prej, koda]
    })
  }

  const onApply = async (e: FormEvent) => {
    e.preventDefault()
    const veljavnoLeto =
      primerjalnoLeto < od || primerjalnoLeto > doLeta ? doLeta : primerjalnoLeto
    setPrimerjalnoLeto(veljavnoLeto)
    await refresh({ od, doLeta, primerjalnoLeto: veljavnoLeto, kode: izbraneKode })
  }

  const lineOptions = useMemo<ChartOptions<'line'>>(() => {
    const tickColor = isDark ? '#A0AAB8' : '#5C6878'
    const gridColor = isDark ? 'rgba(48, 58, 72, 0.55)' : 'rgba(221, 227, 236, 0.8)'
    return {
      responsive: true,
      maintainAspectRatio: true,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: {
          position: 'bottom',
          labels: {
            color: tickColor,
            usePointStyle: true,
            pointStyle: 'circle',
            padding: 16,
            boxWidth: 8,
            font: { size: 12 },
          },
        },
        tooltip: {
          backgroundColor: isDark ? '#121720' : '#FFFFFF',
          titleColor: isDark ? '#E8EDF3' : '#18202C',
          bodyColor: isDark ? '#A0AAB8' : '#5C6878',
          borderColor: isDark ? '#303A48' : '#DDE3EC',
          borderWidth: 1,
          padding: 10,
          cornerRadius: 8,
        },
      },
      scales: {
        x: {
          grid: { display: false },
          border: { display: false },
          ticks: { color: tickColor, font: { size: 11 } },
        },
        y: {
          grid: { color: gridColor },
          border: { display: false },
          ticks: { color: tickColor, font: { size: 11 } },
        },
      },
    }
  }, [isDark])

  const barOptions = useMemo<ChartOptions<'bar'>>(() => {
    const tickColor = isDark ? '#A0AAB8' : '#5C6878'
    const gridColor = isDark ? 'rgba(48, 58, 72, 0.55)' : 'rgba(221, 227, 236, 0.8)'
    return {
      responsive: true,
      maintainAspectRatio: true,
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: isDark ? '#121720' : '#FFFFFF',
          titleColor: isDark ? '#E8EDF3' : '#18202C',
          bodyColor: isDark ? '#A0AAB8' : '#5C6878',
          borderColor: isDark ? '#303A48' : '#DDE3EC',
          borderWidth: 1,
          padding: 10,
          cornerRadius: 8,
        },
      },
      scales: {
        x: {
          grid: { display: false },
          border: { display: false },
          ticks: { color: tickColor, font: { size: 11 } },
        },
        y: {
          grid: { color: gridColor },
          border: { display: false },
          ticks: { color: tickColor, font: { size: 11 } },
        },
      },
    }
  }, [isDark])

  const crtniPodatki = () => {
    if (!podatki) return { labels: [], datasets: [] }
    const mapa = new Map<string, number | null>()
    podatki.podatki.forEach((p) => mapa.set(`${p.koda}:${p.leto}`, p.tone))

    return {
      labels: podatki.leta,
      datasets: podatki.izbraneKode.map((koda) => {
        const kat = podatki.kategorije.find((k) => k.koda === koda)
        const barva = BARVE_SERIJ[koda] ?? '#75A9D6'
        return {
          label: kat ? kat.naziv : koda,
          data: podatki.leta.map((y) => mapa.get(`${koda}:${y}`) ?? null),
          borderColor: barva,
          backgroundColor: barva,
          borderWidth: 2.2,
          tension: 0.3,
          pointRadius: 3.5,
          pointHoverRadius: 5.5,
        }
      }),
    }
  }

  const stolpcniPodatki = () => {
    if (!podatki) return { labels: [], datasets: [] }
    const izvori = podatki.povzetek.izvori
    return {
      labels: izvori.map((i) => i.naziv),
      datasets: [
        {
          label: `Odpadna hrana (${podatki.povzetek.leto}, tone)`,
          data: izvori.map((i) => i.tone),
          backgroundColor: izvori.map((i) => BARVE_SERIJ[i.koda] ?? '#75A9D6'),
          borderRadius: 6,
          maxBarThickness: 48,
        },
      ],
    }
  }

  const vsaLeta = podatki?.vsaLeta ?? [
    2013, 2014, 2015, 2016, 2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025,
  ]

  const sprememba = podatki?.povzetek.spremembaGospodinjstev

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-[26px] font-semibold tracking-tight text-fg">Odpadna hrana</h1>
        <p className="mt-1 text-sm text-muted">
          Pregled gibanja in deležev zavržene hrane v Sloveniji po letih in posameznih izvorih.
        </p>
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

      {/* Filtri obdobja in izvorov */}
      <form onSubmit={onApply} className={`${cardClass} space-y-4`}>
        <div className="flex items-center gap-2 text-sm font-semibold text-fg">
          <SlidersHorizontal size={15} className="text-primary" />
          Prilagodi časovno obdobje in izvore
        </div>

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
          <div className={fieldClass}>
            <label htmlFor="px-od" className={labelClass}>
              Od leta
            </label>
            <select
              id="px-od"
              className={selectClass}
              value={od}
              onChange={(e) => setOd(Number(e.target.value))}
            >
              {vsaLeta.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>

          <div className={fieldClass}>
            <label htmlFor="px-do" className={labelClass}>
              Do leta
            </label>
            <select
              id="px-do"
              className={selectClass}
              value={doLeta}
              onChange={(e) => setDoLeta(Number(e.target.value))}
            >
              {vsaLeta.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>

          <div className={fieldClass}>
            <label htmlFor="px-leto" className={labelClass}>
              Primerjalno leto
            </label>
            <select
              id="px-leto"
              className={selectClass}
              value={primerjalnoLeto}
              onChange={(e) => setPrimerjalnoLeto(Number(e.target.value))}
            >
              {vsaLeta
                .filter((y) => y >= od && y <= doLeta)
                .map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
            </select>
          </div>
        </div>

        <div>
          <span className={labelClass}>Prikazane skupine na grafu gibanja</span>
          <div className="mt-2 flex flex-wrap gap-2">
            {(podatki?.kategorije ?? []).map((k) => {
              const checked = izbraneKode.includes(k.koda)
              const barva = BARVE_SERIJ[k.koda] ?? '#75A9D6'
              return (
                <label
                  key={k.koda}
                  className={`inline-flex h-8 cursor-pointer items-center gap-2 rounded-lg border px-3 text-xs font-medium transition-colors ${
                    checked
                      ? 'border-primary/45 bg-surface-elevated text-fg'
                      : 'border-border bg-bg text-muted hover:text-fg'
                  }`}
                >
                  <input
                    type="checkbox"
                    className="sr-only"
                    checked={checked}
                    onChange={() => preklopiKodo(k.koda)}
                  />
                  <span
                    className="h-2 w-2 rounded-full transition-opacity"
                    style={{ backgroundColor: barva, opacity: checked ? 1 : 0.3 }}
                  />
                  {k.naziv}
                </label>
              )
            })}
          </div>
        </div>

        <div className="flex justify-end border-t border-border-subtle pt-3.5">
          <button type="submit" className={`${buttonClass} sm:w-auto`} disabled={loading}>
            <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
            {loading ? 'Posodabljam podatke…' : 'Posodobi prikaz'}
          </button>
        </div>
      </form>

      {podatki && (
        <>
          {/* Povzetek ključnih številk */}
          <section className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
            <div className="rounded-xl border border-border bg-surface px-4 py-3.5">
              <p className="text-xs font-medium text-muted">
                Skupaj ({podatki.povzetek.leto})
              </p>
              <p className="mt-1.5 text-2xl font-semibold tabular-nums text-fg">
                {Math.round(podatki.povzetek.skupajTone ?? 0).toLocaleString('sl-SI')}{' '}
                <span className="text-sm font-normal text-muted">t</span>
              </p>
            </div>

            <div className="rounded-xl border border-border bg-surface px-4 py-3.5">
              <p className="text-xs font-medium text-muted">
                Gospodinjstva ({podatki.povzetek.leto})
              </p>
              <p className="mt-1.5 text-2xl font-semibold tabular-nums text-primary">
                {Math.round(podatki.povzetek.gospodinjstvaTone ?? 0).toLocaleString('sl-SI')}{' '}
                <span className="text-sm font-normal text-muted">t</span>
              </p>
            </div>

            <div className="rounded-xl border border-border bg-surface px-4 py-3.5">
              <p className="text-xs font-medium text-muted">Delež gospodinjstev</p>
              <p className="mt-1.5 text-2xl font-semibold tabular-nums text-secondary">
                {podatki.povzetek.delezGospodinjstev != null
                  ? `${podatki.povzetek.delezGospodinjstev.toFixed(1)} %`
                  : '—'}
              </p>
            </div>

            <div className="rounded-xl border border-border bg-surface px-4 py-3.5">
              <p className="text-xs font-medium text-muted">
                Sprememba ({podatki.povzetek.leto - 1} → {podatki.povzetek.leto})
              </p>
              <p
                className={`mt-1.5 text-2xl font-semibold tabular-nums ${
                  sprememba == null
                    ? 'text-fg'
                    : sprememba <= 0
                      ? 'text-primary'
                      : 'text-warning'
                }`}
              >
                {sprememba != null
                  ? `${sprememba > 0 ? '+' : ''}${sprememba.toFixed(1)} %`
                  : '—'}
              </p>
            </div>
          </section>

          {/* Grafa */}
          <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className={cardClass}>
              <div className="mb-4">
                <h2 className="text-[15px] font-semibold text-fg">
                  Gibanje odpadne hrane ({podatki.leta[0]}–{podatki.leta[podatki.leta.length - 1]})
                </h2>
                <p className="mt-0.5 text-xs text-muted">
                  Količine v tonah · Vir: {podatki.vir}
                </p>
              </div>
              <Line data={crtniPodatki()} options={lineOptions} />
            </div>

            <div className={cardClass}>
              <div className="mb-4">
                <h2 className="text-[15px] font-semibold text-fg">
                  Struktura po izvorih ({podatki.povzetek.leto})
                </h2>
                <p className="mt-0.5 text-xs text-muted">
                  Primerjava štirih glavnih izvorov zavržene hrane
                </p>
              </div>
              <Bar data={stolpcniPodatki()} options={barOptions} />
            </div>
          </section>

          {/* Pregledna tabela deležev */}
          <section className="overflow-hidden rounded-xl border border-border bg-surface shadow-card">
            <div className="border-b border-border px-5 py-4">
              <h2 className="text-[15px] font-semibold text-fg">
                Deleži po izvorih v letu {podatki.povzetek.leto}
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-border bg-surface-elevated/60 text-[11.5px] font-medium uppercase tracking-wider text-muted">
                    <th className="px-5 py-3">Izvor</th>
                    <th className="px-5 py-3">Količina (tone)</th>
                    <th className="px-5 py-3">Delež</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle">
                  {podatki.povzetek.izvori.map((izv) => {
                    const barva = BARVE_SERIJ[izv.koda] ?? '#75A9D6'
                    const delez = izv.odstotek ?? 0
                    return (
                      <tr key={izv.koda} className="hover:bg-surface-hover/50">
                        <td className="px-5 py-3.5 font-medium text-fg">
                          <span className="inline-flex items-center gap-2.5">
                            <span
                              className="h-2.5 w-2.5 rounded-full"
                              style={{ backgroundColor: barva }}
                            />
                            {izv.naziv}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 tabular-nums text-fg">
                          {izv.tone != null
                            ? izv.tone.toLocaleString('sl-SI', { maximumFractionDigits: 1 })
                            : '—'}
                        </td>
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-3">
                            <div className="h-1.5 w-28 overflow-hidden rounded-full bg-bg">
                              <div
                                className="h-full rounded-full"
                                style={{
                                  width: `${Math.min(100, delez)}%`,
                                  backgroundColor: barva,
                                }}
                              />
                            </div>
                            <span className="tabular-nums text-xs font-medium text-muted">
                              {izv.odstotek != null ? `${izv.odstotek.toFixed(1)} %` : '—'}
                            </span>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            {podatki.opozorilo && (
              <p className="border-t border-border-subtle bg-bg/40 px-5 py-3 text-xs leading-relaxed text-muted">
                <strong className="font-medium text-fg">Opomba vira ({podatki.licenca}):</strong>{' '}
                {podatki.opozorilo}
              </p>
            )}
          </section>
        </>
      )}
    </div>
  )
}
