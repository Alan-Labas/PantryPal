export type FilterZalogeParams = {
  datum?: string
  trgovinaId?: string
  ziviloId?: string
  iskanje?: string
}

export type ZalogaMutacijaPayload = {
  ziviloId?: string
  novoImeZivila?: string
  novaKategorija?: string
  novaEnota?: string
  novOpis?: string
  trgovinaId?: string
  kolicina: number
  datumNakupa?: string
  rokUporabe?: string
  opomba?: string
}

export type OdprtiPodatkiParams = {
  od?: number
  doLeta?: number
  primerjalnoLeto?: number
  kode?: string[]
}

export type LlmObrazecRequest = {
  vrstaObroka: string
  najvecjiCasMin: number
  steviloPorcij: number
  prehranskeOmejitve: string
  poudarek: string
  dodatnaZelja: string
  casBrskalnika: string
  casovniPas: string
  jezikBrskalnika: string
}
