import { useNavigate } from 'react-router-dom'
import { AlertTriangle, Bell, BookOpen, CheckCircle2, Package, X } from 'lucide-react'
import { useDogodki } from '../context/DogodkiContext.tsx'
import type { DogodekSporocilo } from '../domain/dogodki.ts'

function accentFor(dogodek: DogodekSporocilo) {
  if (dogodek.resnost === 'nevarnost') {
    return {
      bar: 'bg-danger',
      iconWrap: 'bg-danger-soft text-danger',
      Icon: AlertTriangle,
    }
  }
  if (dogodek.resnost === 'opozorilo') {
    return {
      bar: 'bg-warning',
      iconWrap: 'bg-warning-soft text-warning',
      Icon: AlertTriangle,
    }
  }
  if (dogodek.kategorija === 'recept') {
    return {
      bar: 'bg-secondary',
      iconWrap: 'bg-secondary-soft text-secondary',
      Icon: BookOpen,
    }
  }
  if (dogodek.resnost === 'uspeh') {
    return {
      bar: 'bg-primary',
      iconWrap: 'bg-primary-soft text-primary',
      Icon: CheckCircle2,
    }
  }
  if (dogodek.kategorija === 'zaloga') {
    return {
      bar: 'bg-secondary',
      iconWrap: 'bg-secondary-soft text-secondary',
      Icon: Package,
    }
  }
  return {
    bar: 'bg-primary',
    iconWrap: 'bg-primary-soft text-primary',
    Icon: Bell,
  }
}

export function LiveToastStack() {
  const { toasti, zapriToast } = useDogodki()
  const navigate = useNavigate()

  if (toasti.length === 0) {
    return null
  }

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed bottom-20 right-4 z-50 flex w-[calc(100%-2rem)] max-w-sm flex-col gap-2.5 md:bottom-5 md:right-5"
    >
      {toasti.map(({ dogodek }) => {
        const { bar, iconWrap, Icon } = accentFor(dogodek)
        return (
          <div
            key={dogodek.id}
            role="status"
            className="animate-fade-slide-up pointer-events-auto relative flex items-start gap-3 overflow-hidden rounded-xl border border-border bg-surface/95 p-3.5 shadow-modal backdrop-blur-md"
          >
            <span aria-hidden="true" className={`absolute inset-y-0 left-0 w-1 ${bar}`} />
            <span
              className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${iconWrap}`}
            >
              <Icon size={16} />
            </span>
            <button
              type="button"
              onClick={() => {
                zapriToast(dogodek.id)
                navigate('/obvestila')
              }}
              className="min-w-0 flex-1 cursor-pointer bg-transparent p-0 text-left"
            >
              <div className="flex items-center gap-2">
                <p className="truncate text-[13.5px] font-semibold text-fg">{dogodek.naslov}</p>
              </div>
              <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-muted">
                {dogodek.opis}
              </p>
              <span className="mt-1 inline-block text-[11px] font-medium text-muted/80">
                {dogodek.virKomponenta}
              </span>
            </button>
            <button
              type="button"
              onClick={() => zapriToast(dogodek.id)}
              aria-label="Zapri obvestilo"
              className="flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted transition-colors hover:bg-surface-hover hover:text-fg"
            >
              <X size={14} />
            </button>
          </div>
        )
      })}
    </div>
  )
}
