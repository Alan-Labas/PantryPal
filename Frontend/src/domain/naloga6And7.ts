export interface PriljubljenRecept {
  id: number
  naslov: string
  kategorija: string | null
  virTip: string
  virUrl: string | null
  porcije: string | null
  skupniCas: string | null
  sestavineTekst: string | null
  opombaUporabnika: string | null
  ocena: number
  shranjenoOb: string
}

export interface PriljubljenReceptPayload {
  naslov: string
  kategorija?: string
  virTip?: string
  virUrl?: string
  porcije?: string
  skupniCas?: string
  sestavineTekst?: string
  opombaUporabnika?: string
  ocena?: number
}

export interface PrehranskiIzdelek {
  koda: string
  ime: string
  znamka: string | null
  kategorija: string | null
  nutriScore: string | null
  kcalNa100g: number | null
  beljakovineG: number | null
  ogljikoviHidratiG: number | null
  mascobeG: number | null
  slikaUrl: string | null
  kolicinaPakiranja: string | null
  pridobljenoOb: string
}

export interface RezultatPrehrane {
  vir: string
  poizvedba: string
  izPredpomnilnika: boolean
  casOsvezitve: string
  izdelki: PrehranskiIzdelek[]
}

export interface ZunanjiVirStatus {
  kodaVira: string
  naziv: string
  tehnologija: string
  urlVira: string
  zadnjaOsvezitev: string | null
  intervalMinut: number
  steviloZapisov: number
  status: string
  sporocilo: string
}

export interface PipeStatusOdgovor {
  streznikAktiven: boolean
  odjemalecPid: number
  streznikPid: number | null
  potCeviZahteva: string
  potCeviOdgovor: string
  cevZahtevaObstaja: boolean
  cevOdgovorObstaja: boolean
  operacijskiSistem: string
  stanje: string
  sporocilo: string
}

export interface PrioritetnoDejanje {
  zapisId: string
  imeZivila: string
  kategorija: string
  kolicina: number
  enota: string
  rokUporabe: string
  dniDoPoteka: number
  stopnjaNujnosti: string
  priporocenObrok: string
  ukrep: string
  ocenjenaVrednostEur: number
}

export interface NakupovalnaPostavka {
  predlogArtikla: string
  kategorija: string
  priporocenaKolicina: string
  razlog: string
  ocenjenaCenaEur: number
  prioriteta: string
}

export interface AnalizaKategorije {
  kategorija: string
  steviloZapisov: number
  kriticnihZapisov: number
  poteklihZapisov: number
  ocenjenaVrednostEur: number
  ocenaStanja: string
}

export interface PipeOdgovor {
  uspeh: boolean
  stanje: string
  sporocilo: string
  zahtevaId: string
  odjemalecPid: number
  streznikPid: number
  casObdelaveMs: number
  steviloPoskusov: number
  potCeviZahteva: string
  potCeviOdgovor: string
  indeksTveganjaZavrzenja: number
  stopnjaTveganja: string
  ocenjenaVrednostOgrozeneHraneEur: number
  skupnaOcenjenaVrednostZalogeEur: number
  steviloPoteklih: number
  steviloNujnih: number
  prioritetniNacrtPorabe: PrioritetnoDejanje[]
  predlaganiNakupovalniSeznam: NakupovalnaPostavka[]
  analizaPoKategorijah: AnalizaKategorije[]
  surovaZahtevaJson: string
  suroviOdgovorJson: string
}
