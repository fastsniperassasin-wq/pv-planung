import type { Dachflaeche, Elektrik, Projekt } from "../model/types";
import { projektKwp } from "./dach";
import { modulFlaechen, modulReihen } from "./montage";

/**
 * String-Planung: Wie viele Module dürfen in Reihe, wie viele Stränge
 * braucht jede Dachfläche, und wie verteilen sie sich auf die MPP-Tracker?
 * Jede Dachfläche (eigene Ausrichtung/Neigung) bekommt eigene Tracker.
 */

export const STANDARD_ELEKTRIK: Elektrik = {
  modulVoc: 39.5,
  modulVmpp: 33.0,
  modulIsc: 14.0,
  tkSpannung: -0.27,
  wrName: "",
  wrAnzahl: 1,
  wrLeistungKw: 10,
  wrMaxDc: 1000,
  wrMpptMin: 160,
  wrMpptMax: 850,
  wrMpptAnzahl: 2,
  wrMaxStrom: 16,
  tempMin: -10,
  tempMax: 70,
  kabelweg: 15,
};

/** Spannung bei Zelltemperatur t (°C) aus dem STC-Wert. */
export function spannungBei(v25: number, tk: number, t: number): number {
  return v25 * (1 + (tk / 100) * (t - 25));
}

export interface StrangGrenzen {
  min: number; // Mindestanzahl Module je Strang (MPP-Untergrenze im Sommer)
  max: number; // Höchstanzahl (max. DC-Spannung im Winter bzw. MPP-Obergrenze)
  vocKalt: number; // je Modul
  vmppWarm: number;
  vmppKalt: number;
  parallelJeMppt: number; // Stränge, die ein Tracker vom Strom her verträgt
}

export function strangGrenzen(e: Elektrik): StrangGrenzen {
  const vocKalt = spannungBei(e.modulVoc, e.tkSpannung, e.tempMin);
  const vmppWarm = spannungBei(e.modulVmpp, e.tkSpannung, e.tempMax);
  const vmppKalt = spannungBei(e.modulVmpp, e.tkSpannung, e.tempMin);
  const max =
    vocKalt > 0 && vmppKalt > 0
      ? Math.floor(Math.min(e.wrMaxDc / vocKalt, e.wrMpptMax / vmppKalt) + 1e-9)
      : 0;
  const min = vmppWarm > 0 ? Math.ceil(e.wrMpptMin / vmppWarm - 1e-9) : 0;
  const parallelJeMppt =
    e.modulIsc > 0 ? Math.max(1, Math.floor(e.wrMaxStrom / e.modulIsc + 1e-9)) : 1;
  return { min, max, vocKalt, vmppWarm, vmppKalt, parallelJeMppt };
}

export interface StrangInfo {
  nummer: number; // projektweit 1, 2, 3 …
  module: number;
  mppt: string; // z. B. „WR 1 · MPPT A“
  vocKalt: number;
  vmppWarm: number;
}

export interface DachStrings {
  dachId: string;
  name: string;
  module: number;
  straenge: StrangInfo[];
  warnungen: string[];
}

export interface StringPlan {
  grenzen: StrangGrenzen;
  daecher: DachStrings[];
  straengeGesamt: number;
  mpptBenoetigt: number;
  mpptVorhanden: number;
  dcAc: number | undefined; // Verhältnis kWp : kW AC
  kabelMeter: number; // DC-Solarkabel (Plus + Minus, +10 % Reserve)
  mc4Paare: number;
  warnungen: string[];
}

function mpptName(i: number, e: Elektrik): string {
  const proWr = Math.max(1, e.wrMpptAnzahl);
  const wr = Math.floor(i / proWr) + 1;
  if (e.wrAnzahl <= 1) return `MPPT ${String.fromCharCode(65 + i)}`;
  return `WR ${wr} · MPPT ${String.fromCharCode(65 + (i % proWr))}`;
}

/** Module gleichmäßig auf möglichst wenige, gleich lange Stränge verteilen. */
export function strangLaengen(n: number, g: StrangGrenzen): number[] {
  if (n <= 0 || g.max <= 0) return [];
  const k = Math.ceil(n / g.max);
  const basis = Math.floor(n / k);
  const rest = n % k;
  return Array.from({ length: k }, (_, i) => basis + (i < rest ? 1 : 0));
}

export function stringPlan(p: Pick<Projekt, "dachflaechen" | "elektrik">): StringPlan {
  const e = p.elektrik;
  const g = strangGrenzen(e);
  const warnungen: string[] = [];
  const daecher: DachStrings[] = [];
  let mpptIndex = 0;
  let nummer = 1;

  if (g.max <= 0) warnungen.push("Modul- oder Wechselrichterdaten unvollständig.");
  if (g.max > 0 && g.min > g.max) {
    warnungen.push(
      "Dieser Wechselrichter passt nicht zu den Modulen (MPP-Bereich zu schmal).",
    );
  }

  for (const d of p.dachflaechen) {
    const n = modulFlaechen(d).length;
    if (n === 0) continue;
    const laengen = strangLaengen(n, g);
    const w: string[] = [];
    if (laengen.length && laengen[laengen.length - 1] < g.min) {
      w.push(
        `Zu wenige Module für einen eigenen Strang (mind. ${g.min}) – mit einer gleich ausgerichteten Fläche zusammenlegen oder kleineren Wechselrichter wählen.`,
      );
    }
    if (new Set(laengen).size > 1) {
      w.push(
        "Stränge sind unterschiedlich lang – an getrennte Tracker anschließen oder Modulzahl angleichen.",
      );
    }
    const straenge: StrangInfo[] = [];
    let amTracker = 0;
    laengen.forEach((anzahl, i) => {
      // je Tracker so viele Stränge wie der Strom erlaubt, gleiche Länge zusammen
      if (i > 0 && (amTracker >= g.parallelJeMppt || anzahl !== laengen[i - 1])) {
        mpptIndex++;
        amTracker = 0;
      }
      amTracker++;
      straenge.push({
        nummer: nummer++,
        module: anzahl,
        mppt: mpptName(mpptIndex, e),
        vocKalt: anzahl * g.vocKalt,
        vmppWarm: anzahl * g.vmppWarm,
      });
    });
    if (laengen.length) mpptIndex++;
    daecher.push({ dachId: d.id, name: d.name, module: n, straenge, warnungen: w });
  }

  const mpptVorhanden = Math.max(0, e.wrAnzahl) * Math.max(0, e.wrMpptAnzahl);
  if (mpptIndex > mpptVorhanden) {
    warnungen.push(
      `Es werden ${mpptIndex} MPP-Tracker gebraucht, vorhanden sind ${mpptVorhanden} – weiteren Wechselrichter oder größeres Modell wählen.`,
    );
  }
  const straengeGesamt = daecher.reduce((s, x) => s + x.straenge.length, 0);
  const acKw = e.wrAnzahl * e.wrLeistungKw;
  return {
    grenzen: g,
    daecher,
    straengeGesamt,
    mpptBenoetigt: mpptIndex,
    mpptVorhanden,
    dcAc: acKw > 0 ? projektKwp(p) / acKw : undefined,
    kabelMeter: Math.ceil(straengeGesamt * 2 * Math.max(0, e.kabelweg) * 1.1),
    mc4Paare: straengeGesamt * 2,
    warnungen,
  };
}

/**
 * Welches Modul gehört zu welchem Strang? Reihenweise von oben nach unten
 * in Schlangenlinie belegt (kurze Kabelwege). Ergebnis: Modul-Key → Strangnummer.
 */
export function strangBelegung(d: Dachflaeche, straenge: StrangInfo[]): Map<string, number> {
  const reihen = modulReihen(modulFlaechen(d));
  const reihenfolge = reihen.flatMap((r, i) => (i % 2 === 0 ? r : [...r].reverse()));
  const ergebnis = new Map<string, number>();
  let pos = 0;
  for (const s of straenge) {
    for (let i = 0; i < s.module && pos < reihenfolge.length; i++) {
      ergebnis.set(reihenfolge[pos++].key, s.nummer);
    }
  }
  return ergebnis;
}

export const STRANG_FARBEN = [
  "#2563eb",
  "#16a34a",
  "#d97706",
  "#9333ea",
  "#dc2626",
  "#0891b2",
  "#65a30d",
  "#db2777",
];
