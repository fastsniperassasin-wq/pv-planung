export type ProjektStatus = "geplant" | "laufend" | "abgeschlossen";

/** Hindernis auf der Dachfläche (Dachfenster, Schornstein …), Maße in m. */
export interface Hindernis {
  id: string;
  name: string;
  x: number; // linke obere Ecke auf der Dachfläche
  y: number;
  breite: number;
  hoehe: number;
}

/** Frei platziertes Einzelmodul (außerhalb des Rasters), Lage in m. */
export interface FreiModul {
  id: string;
  x: number;
  y: number;
}

/** Eine Dachfläche mit Maßen und Modulbelegung. Maße in Metern. */
export interface Dachflaeche {
  id: string;
  name: string; // z. B. „Hauptdach Süd“
  breite?: number; // entlang der Traufe
  hoehe?: number; // entlang der Sparren
  neigung?: number; // Grad
  ausrichtung: string; // Süd, Südost, …
  modulBreite: number; // m (Hochkant-Maß)
  modulHoehe: number; // m
  modulWp: number; // Leistung je Modul in Wp
  quer: boolean; // Module quer statt hochkant legen
  randAbstand: number; // m Abstand zu allen Dachrändern
  modulAbstand: number; // m Abstand zwischen Modulen
  versatzX: number; // m Verschiebung des Modulfelds (+ = nach rechts)
  versatzY: number; // m (+ = nach unten)
  deaktiviert: number[]; // von Hand abgewählte Modulplätze
  hindernisse: Hindernis[];
  freieModule: FreiModul[];
  montage: MontageDach;
}

/** Unterkonstruktion je Dachfläche (Maße in m, ab linkem Dachrand). */
export interface MontageDach {
  sparrenAbstand: number; // Achsmaß der Sparren
  ersterSparren: number; // Lage der ersten Sparrenachse ab linkem Rand
  hakenMaxAbstand: number; // größter zulässiger Hakenabstand (Statik)
}

/** Elektrische Modul- und Wechselrichterdaten für die String-Planung. */
export interface Elektrik {
  modulVoc: number; // V Leerlaufspannung (STC)
  modulVmpp: number; // V MPP-Spannung (STC)
  modulIsc: number; // A Kurzschlussstrom
  tkSpannung: number; // %/K Temperaturkoeffizient (negativ)
  wrName: string;
  wrAnzahl: number;
  wrLeistungKw: number; // AC-Nennleistung je WR
  wrMaxDc: number; // V max. DC-Eingangsspannung
  wrMpptMin: number; // V
  wrMpptMax: number; // V
  wrMpptAnzahl: number; // MPP-Tracker je WR
  wrMaxStrom: number; // A max. Eingangsstrom je MPPT
  tempMin: number; // °C tiefste Zelltemperatur
  tempMax: number; // °C höchste Zelltemperatur
  kabelweg: number; // m einfache Strecke Dach → Wechselrichter
}

/** Projektweite Montage-Einstellungen. */
export interface MontageProjekt {
  schienenLaenge: number; // m Lieferlänge
  schienenUeberstand: number; // m Überstand je Schienenende
}

export interface MaterialPosten {
  id: string;
  text: string;
  menge: string; // frei, z. B. „38 Stk.“ oder „120 m“
  erledigt: boolean;
}

/** Montagesystem eines Herstellers (Bemessungswerte aus Datenblatt/Typenstatik). */
export interface Montagesystem {
  id: string;
  hersteller: string;
  name: string; // System / Produktlinie
  hakenName: string;
  hakenDruck: number; // kN Bemessungswert Tragfähigkeit Druck je Haken (R_d)
  hakenSog: number; // kN Bemessungswert Tragfähigkeit Sog je Haken (R_d)
  hakenSchub?: number; // kN Bemessungswert Schub (parallel zur Dachfläche); 0/leer = nicht geprüft
  schieneName: string;
  schieneMoment: number; // kNm Bemessungswert Biegemoment der Schiene (M_Rd)
  schienenLaenge: number; // m Lieferlänge
  maxHakenabstand: number; // m Systemgrenze laut Hersteller
  maxKragarm: number; // m max. Schienenüberstand über den letzten Haken
  schraubenJeHaken: number;
  notiz: string;
  bild?: string; // Bild des Hakens (Data-URL), nur in der Systemliste – nicht in Projekten
}

export type Schneelastzone = "1" | "1a" | "2" | "2a" | "3";
export type Windzone = 1 | 2 | 3 | 4;

/** Standort- und Gebäudedaten für die Lastannahmen. */
export interface Statik {
  system: Montagesystem | null; // Kopie des gewählten Systems (null = Hakenabstand von Hand)
  schneelastzone: Schneelastzone;
  hoeheNN: number; // m über NN
  windzone: Windzone;
  kueste: boolean; // Küstennähe / Inseln
  gebaeudeHoehe: number; // m Firsthöhe über Gelände
  eigengewicht: number; // kN/m² Module + Unterkonstruktion
}

export interface Projekt {
  schemaVersion: 4;
  id: string;
  angelegtAm: string; // ISO
  geaendertAm: string; // ISO

  name: string;
  kunde: string;
  adresse: string;
  telefon: string;
  notizen: string;
  status: ProjektStatus;

  beginn: string; // ISO-Datum oder "" = noch ohne Termin (nicht im Kalender)
  ende: string; // ISO-Datum oder "" = eintägig

  dachflaechen: Dachflaeche[];
  material: MaterialPosten[];
  montage: MontageProjekt;
  elektrik: Elektrik;
  statik: Statik;
}

export const AKTUELLE_SCHEMA_VERSION = 4 as const;

export const STATUS_TEXT: Record<ProjektStatus, string> = {
  geplant: "Geplant",
  laufend: "Laufend",
  abgeschlossen: "Abgeschlossen",
};

export const AUSRICHTUNGEN = [
  "Süd",
  "Südost",
  "Südwest",
  "Ost",
  "West",
  "Nordost",
  "Nordwest",
  "Nord",
] as const;
