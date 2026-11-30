import type { ZalogaOdgovor } from '../domain/zaloga.ts'
import type { FilterZalogeParams, ZalogaMutacijaPayload } from '../dto/pantryDto.ts'
import { api } from './api.ts'

export const getZaloga = async (params?: FilterZalogeParams): Promise<ZalogaOdgovor> => {
  const response = await api.get<ZalogaOdgovor>('/zaloga', { params })
  return response.data
}

export const createZaloga = async (payload: ZalogaMutacijaPayload): Promise<unknown> => {
  const response = await api.post('/zaloga', payload)
  return response.data
}

export const updateZaloga = async (id: string, payload: ZalogaMutacijaPayload): Promise<unknown> => {
  const response = await api.put(`/zaloga/${encodeURIComponent(id)}`, payload)
  return response.data
}

export const deleteZaloga = async (id: string): Promise<void> => {
  await api.delete(`/zaloga/${encodeURIComponent(id)}`)
}
