import type {
  PipeOdgovor,
  PipeStatusOdgovor,
  PrehranskiIzdelek,
  PriljubljenRecept,
  PriljubljenReceptPayload,
  RezultatPrehrane,
  ZunanjiVirStatus,
} from '../domain/naloga6And7.ts'
import { api } from './api.ts'

export const priljubljeniService = {
  async list(): Promise<PriljubljenRecept[]> {
    const res = await api.get<PriljubljenRecept[]>('/priljubljeni-recepti')
    return res.data
  },
  async create(payload: PriljubljenReceptPayload): Promise<PriljubljenRecept> {
    const res = await api.post<PriljubljenRecept>('/priljubljeni-recepti', payload)
    return res.data
  },
  async update(
    id: number,
    payload: { naslov?: string; opombaUporabnika?: string; ocena?: number },
  ): Promise<PriljubljenRecept> {
    const res = await api.put<PriljubljenRecept>(`/priljubljeni-recepti/${id}`, payload)
    return res.data
  },
  async remove(id: number): Promise<void> {
    await api.delete(`/priljubljeni-recepti/${id}`)
  },
}

export const prehranaService = {
  async getKategorija(kategorija: string, prisili = false): Promise<RezultatPrehrane> {
    const res = await api.get<RezultatPrehrane>('/prehrana/kategorija', {
      params: { kategorija, prisili },
    })
    return res.data
  },
  async getPoKodi(ean: string): Promise<RezultatPrehrane> {
    const res = await api.get<RezultatPrehrane>(`/prehrana/koda/${encodeURIComponent(ean)}`)
    return res.data
  },
  async getShranjeni(): Promise<{ kategorije: string[]; izdelki: PrehranskiIzdelek[] }> {
    const res = await api.get<{ kategorije: string[]; izdelki: PrehranskiIzdelek[] }>(
      '/prehrana/shranjeni',
    )
    return res.data
  },
  async dodajVZalogo(payload: {
    koda?: string
    ime: string
    znamka?: string | null
    kategorija?: string | null
    kcalNa100g?: number | null
    nutriScore?: string | null
    trgovinaId?: string
    kolicina?: number
    enota?: string
    rokUporabe?: string
  }): Promise<unknown> {
    const res = await api.post('/prehrana/dodaj-v-zalogo', payload)
    return res.data
  },
}

export const viriService = {
  async getStatus(): Promise<ZunanjiVirStatus[]> {
    const res = await api.get<ZunanjiVirStatus[]>('/viri/status')
    return res.data
  },
  async osveziVse(): Promise<ZunanjiVirStatus[]> {
    const res = await api.post<ZunanjiVirStatus[]>('/viri/osvezi')
    return res.data
  },
}

export const pipeService = {
  async getStatus(): Promise<PipeStatusOdgovor> {
    const res = await api.get<PipeStatusOdgovor>('/pipe/status')
    return res.data
  },
  async startServer(): Promise<PipeStatusOdgovor> {
    const res = await api.post<PipeStatusOdgovor>('/pipe/start')
    return res.data
  },
  async stopServer(): Promise<PipeStatusOdgovor> {
    const res = await api.post<PipeStatusOdgovor>('/pipe/stop')
    return res.data
  },
  async izvediAnalizo(payload: {
    referencniDatum: string
    steviloOseb: number
    pragNujnostiDni: number
    dnevniProracunEur: number
    simulirajZakasnitevMs: number
  }): Promise<PipeOdgovor> {
    const res = await api.post<PipeOdgovor>('/pipe/analiza', payload)
    return res.data
  },
}
