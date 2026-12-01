import type { Dachflaeche, MontageDach, MontageProjekt, Projekt } from "../model/types";
import { slotInfos } from "./dach";

/**
 * Unterkonstruktion: Schienen, Dachhaken und Klemmen aus der Modulbelegung.
 *
 * Annahmen (übliche Aufdach-Montage, Herstellerstatik geht immer vor):
 * - Schienen laufen waagerecht (parallel zur Traufe), zwei Schienen je
 *   Modulreihe, jeweils bei 1/4 und 3/4 der Modulhöhe (Klemmbereich).
 * - Jede zusammenhängende Modulgruppe einer Reihe bekommt eigene Schienen,
 *   mit Überstand an beiden Enden für die Endklemmen.
 * - Dachhaken sitzen nur auf Sparren. Es wird möglichst jeder n-te Sparren
 *   genommen, sodass der Hakenabstand den Höchstwert nicht überschreitet.
 */

export const STANDARD_MONTAGE_DACH: MontageDach = {
  sparrenAbstand: 0.8,
  ersterSparren: 0.4,
  hakenMaxAbstand: 1.2,
};

export const STANDARD_MONTAGE_PROJEKT: MontageProjekt = {
  schienenLaenge: 4.2,
  schienenUeberstand: 0.05,
};

export interface ModulFlaeche {
  key: string; // "s<index>" für Rasterplätze, "f<id>" für freie Module
  x: number;
  y: number;
  b: number;
  h: number;
}

/** Alle aktiven Module einer Dachfläche als Rechtecke (m). */
export function modulFlaechen(d: Dachflaeche): ModulFlaeche[] {
  const info = slotInfos(d);
  const r = info.raster;
  const imRaster = info.slots
    .filter((s) => s.zustand === "aktiv")
    .map((s) => ({ key: `s${s.index}`, x: s.x, y: s.y, b: r.modulB, h: r.modulH }));
  const frei = d.freieModule.map((f) => ({
    key: `f${f.id}`,
    x: f.x,
    y: f.y,
    b: r.modulB,
    h: r.modulH,
  }));
  return [...imRaster, ...frei];
}

/** Module zu Reihen bündeln (gleiche Höhe ± halbe Modulhöhe), oben → unten. */
export function modulReihen(module: ModulFlaeche[]): ModulFlaeche[][] {
  const sortiert = [...module].sort((a, b) => a.y - b.y || a.x - b.x);
  const reihen: ModulFlaeche[][] = [];
  for (const m of sortiert) {
    const letzte = reihen[reihen.length - 1];
    if (letzte && Math.abs(m.y - letzte[0].y) < m.h / 2) letzte.push(m);
    else reihen.push([m]);
  }
  for (const r of reihen) r.sort((a, b) => a.x - b.x);
  return reihen;
}

export interface SchienenStrang {
  /** Zusammenhängende Modulgruppe einer Reihe. */
  module: number;
  x1: number; // Schienenanfang (m ab linkem Rand)
  x2: number; // Schienenende
  laenge: number;
  schienenY: [number, number]; // Lage der beiden Schienen (m ab Oberkante/First)
  haken: number[]; // x-Lage der Haken (gilt für beide Schienen)
  stueckJeSchiene: number;
  verbinderJeSchiene: number;
}

export interface DachMontage {
  straenge: SchienenStrang[];
  sparren: number[]; // x-Lage aller Sparrenachsen auf der Fläche
  module: number;
  haken: number;
  schienenStueck: number;
  schienenMeter: number;
  verbinder: number;
  mittelklemmen: number;
  endklemmen: number;
  endkappen: number;
  warnungen: string[];
}

export function sparrenLagen(d: Dachflaeche): number[] {
  const m = d.montage;
  if (!d.breite || m.sparrenAbstand <= 0.1) return [];
  const lagen: number[] = [];
  // erste Achse darf auch vor dem Rand „liegen“ – dann ab der ersten im Dach
  let x = m.ersterSparren;
  while (x - m.sparrenAbstand >= -1e-9) x -= m.sparrenAbstand;
  for (; x <= d.breite + 1e-9; x += m.sparrenAbstand) {
    if (x >= -1e-9) lagen.push(Math.round(x * 1000) / 1000);
  }
  return lagen;
}

/**
 * Haken für eine Schiene von a bis b: erster Sparren in der Schiene, dann
 * jeweils der am weitesten entfernte Sparren innerhalb des Höchstabstands,
 * bis der Überstand am Ende klein genug ist.
 */
export function hakenFuerSchiene(
  a: number,
  b: number,
  sparren: number[],
  maxAbstand: number,
): { haken: number[]; zuWeit: boolean } {
  const imBereich = sparren.filter((s) => s >= a - 1e-9 && s <= b + 1e-9);
  if (imBereich.length === 0) return { haken: [], zuWeit: true };
  const kragMax = maxAbstand / 3;
  const haken = [imBereich[0]];
  let zuWeit = false;
  for (;;) {
    const letzter = haken[haken.length - 1];
    if (b - letzter <= kragMax + 1e-9) break;
    const weiter = imBereich.filter((s) => s > letzter + 1e-9);
    if (weiter.length === 0) break;
    const erlaubt = weiter.filter((s) => s <= letzter + maxAbstand + 1e-9);
    if (erlaubt.length === 0) {
      zuWeit = true; // Sparrenabstand größer als zulässiger Hakenabstand
      haken.push(weiter[0]);
    } else {
      haken.push(erlaubt[erlaubt.length - 1]);
    }
  }
  return { haken, zuWeit };
}

export function dachMontage(d: Dachflaeche, mp: MontageProjekt): DachMontage {
  const module = modulFlaechen(d);
  const sparren = sparrenLagen(d);
  const warnungen = new Set<string>();
  const straenge: SchienenStrang[] = [];
  const fugeMax = d.modulAbstand + 0.1;

  for (const reihe of modulReihen(module)) {
    // in zusammenhängende Gruppen teilen (Lücke = eigene Schienen)
    const gruppen: ModulFlaeche[][] = [];
    for (const m of reihe) {
      const g = gruppen[gruppen.length - 1];
      const letztes = g?.[g.length - 1];
      if (letztes && m.x - (letztes.x + letztes.b) <= fugeMax) g.push(m);
      else gruppen.push([m]);
    }
    for (const g of gruppen) {
      const yMittel = g.reduce((s, m) => s + m.y, 0) / g.length;
      const h = g[0].h;
      const x1 = g[0].x - mp.schienenUeberstand;
      const x2 = Math.max(...g.map((m) => m.x + m.b)) + mp.schienenUeberstand;
      const laenge = x2 - x1;
      const { haken, zuWeit } = hakenFuerSchiene(x1, x2, sparren, d.montage.hakenMaxAbstand);
      if (zuWeit) {
        warnungen.add(
          haken.length === 0
            ? "Eine Schiene liegt zwischen zwei Sparren – Sparrenlage prüfen."
            : "Sparrenabstand größer als der zulässige Hakenabstand – Statik/Zusatzhaken prüfen.",
        );
      }
      if (haken.length > 0) {
        const kragLinks = haken[0] - x1;
        const kragRechts = x2 - haken[haken.length - 1];
        if (Math.max(kragLinks, kragRechts) > d.montage.hakenMaxAbstand / 2 + 1e-9) {
          warnungen.add(
            "Schienenüberstand bis zum ersten/letzten Haken über halbem Hakenabstand – Feld verschieben oder Haken ergänzen.",
          );
        }
      }
      const stueck = mp.schienenLaenge > 0 ? Math.ceil(laenge / mp.schienenLaenge - 1e-9) : 1;
      straenge.push({
        module: g.length,
        x1,
        x2,
        laenge,
        schienenY: [yMittel + h * 0.25, yMittel + h * 0.75],
        haken,
        stueckJeSchiene: stueck,
        verbinderJeSchiene: Math.max(0, stueck - 1),
      });
    }
  }

  const summe = (f: (s: SchienenStrang) => number) =>
    straenge.reduce((acc, s) => acc + f(s), 0);
  return {
    straenge,
    sparren,
    module: module.length,
    haken: summe((s) => s.haken.length * 2),
    schienenStueck: summe((s) => s.stueckJeSchiene * 2),
    schienenMeter: summe((s) => s.laenge * 2),
    verbinder: summe((s) => s.verbinderJeSchiene * 2),
    mittelklemmen: summe((s) => (s.module - 1) * 2),
    endklemmen: summe(() => 2 * 2),
    endkappen: summe(() => 2 * 2),
    warnungen: [...warnungen],
  };
}

export interface ProjektMontage {
  dach: { d: Dachflaeche; m: DachMontage }[];
  module: number;
  haken: number;
  schrauben: number;
  schienenStueck: number;
  schienenMeter: number;
  verbinder: number;
  mittelklemmen: number;
  endklemmen: number;
  endkappen: number;
}

export function projektMontage(p: Pick<Projekt, "dachflaechen" | "montage">): ProjektMontage {
  const dach = p.dachflaechen.map((d) => ({ d, m: dachMontage(d, p.montage) }));
  const summe = (f: (m: DachMontage) => number) =>
    dach.reduce((acc, x) => acc + f(x.m), 0);
  const haken = summe((m) => m.haken);
  return {
    dach,
    module: summe((m) => m.module),
    haken,
    schrauben: haken * 2,
    schienenStueck: summe((m) => m.schienenStueck),
    schienenMeter: summe((m) => m.schienenMeter),
    verbinder: summe((m) => m.verbinder),
    mittelklemmen: summe((m) => m.mittelklemmen),
    endklemmen: summe((m) => m.endklemmen),
    endkappen: summe((m) => m.endkappen),
  };
}
