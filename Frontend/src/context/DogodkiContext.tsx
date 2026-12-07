import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { useLocation } from 'react-router-dom'
import { isAxiosError } from 'axios'
import type {
  DogodekSporocilo,
  DogodkiStatus,
  PregledRokovOdgovor,
} from '../domain/dogodki.ts'
import * as dogodkiService from '../services/dogodkiService.ts'

export interface ToastZapis {
  dogodek: DogodekSporocilo
  dodanOb: number
}

interface DogodkiContextValue {
  dogodki: DogodekSporocilo[]
  status: DogodkiStatus | null
  ssePovezano: boolean
  neprebrana: number
  toasti: ToastZapis[]
  nalaganje: boolean
  napaka: string | null
  zapriToast: (id: string) => void
  oznaciVsaPrebrana: () => void
  osveziZgodovino: () => Promise<void>
  preveriRoke: (pragDni?: number) => Promise<PregledRokovOdgovor | null>
  posljiOpomnik: (
    naslov: string,
    opis: string,
    kategorija: 'zaloga' | 'opozorilo'
  ) => Promise<boolean>
  pocistiZgodovino: () => Promise<void>
}

const DogodkiContext = createContext<DogodkiContextValue | null>(null)

const MAX_DOGODKOV = 80
const MAX_TOASTOV = 3
const TOAST_TRAJANJE_MS = 6000

export function DogodkiProvider({ children }: { children: ReactNode }) {
  const location = useLocation()
  const pathnameRef = useRef(location.pathname)
  pathnameRef.current = location.pathname

  const [dogodki, setDogodki] = useState<DogodekSporocilo[]>([])
  const [status, setStatus] = useState<DogodkiStatus | null>(null)
  const [ssePovezano, setSsePovezano] = useState(false)
  const [neprebrana, setNeprebrana] = useState(0)
  const [toasti, setToasti] = useState<ToastZapis[]>([])
  const [nalaganje, setNalaganje] = useState(true)
  const [napaka, setNapaka] = useState<string | null>(null)

  const toastTimersRef = useRef<Map<string, number>>(new Map())

  const zapriToast = useCallback((id: string) => {
    const timer = toastTimersRef.current.get(id)
    if (timer !== undefined) {
      window.clearTimeout(timer)
      toastTimersRef.current.delete(id)
    }
    setToasti((prev) => prev.filter((t) => t.dogodek.id !== id))
  }, [])

  const oznaciVsaPrebrana = useCallback(() => {
    setNeprebrana(0)
  }, [])

  const osveziZgodovino = useCallback(async () => {
    try {
      setNapaka(null)
      const res = await dogodkiService.getZgodovinaInStatus()
      setStatus(res.status)
      setDogodki(res.dogodki)
    } catch {
      setNapaka('Nalaganje obvestil ni uspelo. Preveri, ali zaledni strežnik teče.')
    } finally {
      setNalaganje(false)
    }
  }, [])

  // Ko uporabnik odpre stran /obvestila, štejemo obvestila kot prebrana
  useEffect(() => {
    if (location.pathname === '/obvestila') {
      setNeprebrana(0)
    }
  }, [location.pathname])

  // Začetno nalaganje zgodovine in statusa
  useEffect(() => {
    void osveziZgodovino()
  }, [osveziZgodovino])

  // Asinhroni SSE tok dogodkov v živo brez osveževanja strani
  useEffect(() => {
    const source = new EventSource(dogodkiService.getDogodkiStreamUrl())

    const obPovezavi = () => {
      setSsePovezano(true)
      void dogodkiService
        .getStatus()
        .then((s) => setStatus(s))
        .catch(() => {})
    }

    const obDogodku = (event: MessageEvent) => {
      try {
        const prejet = JSON.parse(event.data) as DogodekSporocilo

        setDogodki((prev) => {
          if (prev.some((d) => d.id === prejet.id)) {
            return prev
          }
          return [prejet, ...prev].slice(0, MAX_DOGODKOV)
        })

        setStatus((prev) => {
          if (!prev) return prev
          const jeOpozorilo = prejet.vrsta === 'pantrypal.opozorila.roki'
          return {
            ...prev,
            brokerDosegljiv: true,
            steviloZaloga: prev.steviloZaloga + (jeOpozorilo ? 0 : 1),
            steviloOpozoril: prev.steviloOpozoril + (jeOpozorilo ? 1 : 0),
          }
        })

        if (pathnameRef.current !== '/obvestila') {
          setNeprebrana((n) => n + 1)
        }

        // Prikaži subtilno toast obvestilo
        setToasti((prev) => {
          if (prev.some((t) => t.dogodek.id === prejet.id)) return prev
          return [{ dogodek: prejet, dodanOb: Date.now() }, ...prev].slice(0, MAX_TOASTOV)
        })

        const timerId = window.setTimeout(() => {
          toastTimersRef.current.delete(prejet.id)
          setToasti((prev) => prev.filter((t) => t.dogodek.id !== prejet.id))
        }, TOAST_TRAJANJE_MS)
        toastTimersRef.current.set(prejet.id, timerId)

        // Obvesti ostale komponente (npr. Domača zaloga v drugem zavihku) o spremembi zaloge
        if (prejet.kategorija === 'zaloga' && prejet.tip !== 'OPOMNIK') {
          window.dispatchEvent(
            new CustomEvent('pantrypal:zaloga-spremenjena', { detail: prejet })
          )
        }
      } catch {
        // Prezri neveljaven JSON okvir
      }
    }

    const obPocisceno = () => {
      setDogodki([])
      setNeprebrana(0)
    }

    source.addEventListener('povezano', obPovezavi)
    source.addEventListener('dogodek', obDogodku as EventListener)
    source.addEventListener('pocisceno', obPocisceno)
    source.onopen = () => setSsePovezano(true)
    source.onerror = () => setSsePovezano(false)

    return () => {
      source.removeEventListener('povezano', obPovezavi)
      source.removeEventListener('dogodek', obDogodku as EventListener)
      source.removeEventListener('pocisceno', obPocisceno)
      source.close()
      toastTimersRef.current.forEach((t) => window.clearTimeout(t))
      toastTimersRef.current.clear()
    }
  }, [])

  const preveriRoke = useCallback(async (pragDni?: number) => {
    setNapaka(null)
    try {
      return await dogodkiService.sproziPregledRokov(pragDni)
    } catch (err) {
      const msg =
        isAxiosError(err) && typeof err.response?.data?.napaka === 'string'
          ? err.response.data.napaka
          : 'Preverjanje rokov uporabe ni uspelo.'
      setNapaka(msg)
      return null
    }
  }, [])

  const posljiOpomnik = useCallback(
    async (naslov: string, opis: string, kategorija: 'zaloga' | 'opozorilo') => {
      setNapaka(null)
      try {
        await dogodkiService.posljiOpomnik(naslov, opis, kategorija)
        return true
      } catch (err) {
        const msg =
          isAxiosError(err) && typeof err.response?.data?.napaka === 'string'
            ? err.response.data.napaka
            : 'Pošiljanje obvestila ni uspelo.'
        setNapaka(msg)
        return false
      }
    },
    []
  )

  const pocistiZgodovino = useCallback(async () => {
    setNapaka(null)
    try {
      await dogodkiService.pocistiZgodovino()
      setDogodki([])
      setNeprebrana(0)
    } catch {
      setNapaka('Brisanje zgodovine obvestil ni uspelo.')
    }
  }, [])

  return (
    <DogodkiContext.Provider
      value={{
        dogodki,
        status,
        ssePovezano,
        neprebrana,
        toasti,
        nalaganje,
        napaka,
        zapriToast,
        oznaciVsaPrebrana,
        osveziZgodovino,
        preveriRoke,
        posljiOpomnik,
        pocistiZgodovino,
      }}
    >
      {children}
    </DogodkiContext.Provider>
  )
}

export function useDogodki() {
  const ctx = useContext(DogodkiContext)
  if (!ctx) {
    throw new Error('useDogodki mora biti uporabljen znotraj DogodkiProvider.')
  }
  return ctx
}
