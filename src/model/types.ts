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

export interface Projekt {
  schemaVersion: 3;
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
}

export const AKTUELLE_SCHEMA_VERSION = 3 as const;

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
