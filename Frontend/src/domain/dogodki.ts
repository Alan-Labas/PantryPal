export type KategorijaDogodka = 'zaloga' | 'opozorilo' | 'recept'
export type ResnostDogodka = 'info' | 'uspeh' | 'opozorilo' | 'nevarnost'

export interface DogodekSporocilo {
  id: string
  tip: string
  kategorija: KategorijaDogodka | string
  resnost: ResnostDogodka | string
  naslov: string
  opis: string
  vrsta: string
  usmerjevalniKljuc: string
  virKomponenta: string
  povezanId: string
  imeZivila: string | null
  rokUporabe: string | null
  casNastanka: string
  casObdelave: string | null
  prekRabbitMq: boolean
}

export interface DogodkiStatus {
  brokerDosegljiv: boolean
  omogoceno: boolean
  exchange: string
  vrste: string[]
  steviloZaloga: number
  steviloOpozoril: number
  aktivniOdjemalci: number
  privzetiPragDni: number
}

export interface DogodkiZgodovinaOdgovor {
  status: DogodkiStatus
  dogodki: DogodekSporocilo[]
}

export interface PregledRokovOdgovor {
  sprejeto: boolean
  pregledanihZivil: number
  pragDni: number
  objavljenihOpozoril: number
}
