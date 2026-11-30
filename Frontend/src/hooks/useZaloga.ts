import { useCallback, useEffect, useRef, useState } from 'react'
import { isAxiosError } from 'axios'
import type { ZalogaOdgovor } from '../domain/zaloga.ts'
import type { FilterZalogeParams, ZalogaMutacijaPayload } from '../dto/pantryDto.ts'
import * as zalogaService from '../services/zalogaService.ts'

export function useZaloga() {
  const [data, setData] = useState<ZalogaOdgovor>({
    zivila: [],
    trgovine: [],
    postavke: [],
    filtriranoJson: '',
    filtriranoXml: '',
  })
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const lastParamsRef = useRef<FilterZalogeParams | undefined>(undefined)

  const refresh = useCallback(async (params?: FilterZalogeParams) => {
    lastParamsRef.current = params
    setLoading(true)
    setError(null)
    try {
      const response = await zalogaService.getZaloga(params)
      setData(response)
    } catch (err) {
      const msg =
        isAxiosError(err) && typeof err.response?.data?.napaka === 'string'
          ? err.response.data.napaka
          : 'Nalaganje zaloge ni uspelo. Preveri, ali zaledni strežnik teče na portu 8080.'
      setError(msg)
    } finally {
      setLoading(false)
    }
  }, [])

  const dodaj = async (payload: ZalogaMutacijaPayload): Promise<boolean> => {
    setSaving(true)
    setError(null)
    try {
      await zalogaService.createZaloga(payload)
      await refresh(lastParamsRef.current)
      return true
    } catch (err) {
      const msg =
        isAxiosError(err) && typeof err.response?.data?.napaka === 'string'
          ? err.response.data.napaka
          : 'Dodajanje zapisa v bazo ni uspelo.'
      setError(msg)
      return false
    } finally {
      setSaving(false)
    }
  }

  const posodobi = async (id: string, payload: ZalogaMutacijaPayload): Promise<boolean> => {
    setSaving(true)
    setError(null)
    try {
      await zalogaService.updateZaloga(id, payload)
      await refresh(lastParamsRef.current)
      return true
    } catch (err) {
      const msg =
        isAxiosError(err) && typeof err.response?.data?.napaka === 'string'
          ? err.response.data.napaka
          : 'Posodobitev zapisa ni uspela.'
      setError(msg)
      return false
    } finally {
      setSaving(false)
    }
  }

  const izbrisi = async (id: string): Promise<boolean> => {
    setSaving(true)
    setError(null)
    try {
      await zalogaService.deleteZaloga(id)
      await refresh(lastParamsRef.current)
      return true
    } catch (err) {
      const msg =
        isAxiosError(err) && typeof err.response?.data?.napaka === 'string'
          ? err.response.data.napaka
          : 'Brisanje zapisa ni uspelo.'
      setError(msg)
      return false
    } finally {
      setSaving(false)
    }
  }

  useEffect(() => {
    void refresh()
  }, [refresh])

  return {
    zivila: data.zivila,
    trgovine: data.trgovine,
    postavke: data.postavke,
    filtriranoJson: data.filtriranoJson,
    filtriranoXml: data.filtriranoXml,
    loading,
    saving,
    error,
    refresh,
    dodaj,
    posodobi,
    izbrisi,
  }
}
