import { api } from './api.ts'
import { env } from '../config/env.ts'
import type {
  DogodkiStatus,
  DogodkiZgodovinaOdgovor,
  PregledRokovOdgovor,
} from '../domain/dogodki.ts'

export function getDogodkiStreamUrl(): string {
  return `${env.apiBaseUrl}/api/dogodki/tok`
}

export async function getZgodovinaInStatus(): Promise<DogodkiZgodovinaOdgovor> {
  const { data } = await api.get<DogodkiZgodovinaOdgovor>('/dogodki/zgodovina')
  return data
}

export async function getStatus(): Promise<DogodkiStatus> {
  const { data } = await api.get<DogodkiStatus>('/dogodki/status')
  return data
}

export async function sproziPregledRokov(pragDni?: number): Promise<PregledRokovOdgovor> {
  const { data } = await api.post<PregledRokovOdgovor>('/dogodki/preveri-roke', {
    pragDni,
  })
  return data
}

export async function posljiOpomnik(
  naslov: string,
  opis: string,
  kategorija: 'zaloga' | 'opozorilo'
): Promise<void> {
  await api.post('/dogodki/poslji', { naslov, opis, kategorija })
}

export async function pocistiZgodovino(): Promise<void> {
  await api.delete('/dogodki/zgodovina')
}
