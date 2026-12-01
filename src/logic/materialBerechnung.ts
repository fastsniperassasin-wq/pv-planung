import type { MaterialPosten, Projekt } from "../model/types";
import { formatZahl } from "./zahlen";
import { projektMontage } from "./montage";
import { stringPlan } from "./strings";

export interface BerechnetePosition {
  text: string; // Name in der Material-Checkliste
  menge: string;
  hinweis?: string;
}

/** Alle automatisch berechneten Mengen eines Projekts. */
export function materialBerechnung(p: Projekt): BerechnetePosition[] {
  const m = projektMontage(p);
  const s = stringPlan(p);
  const e = p.elektrik;
  const sys = p.statik?.system ?? null;
  if (m.module === 0) return [];
  const liste: BerechnetePosition[] = [
    { text: "PV-Module", menge: `${m.module} Stk.` },
    {
      text: "Wechselrichter",
      menge: `${e.wrAnzahl} Stk.`,
      hinweis: e.wrName || `${formatZahl(e.wrLeistungKw)} kW, ${e.wrMpptAnzahl} MPPT`,
    },
    { text: "Dachhaken", menge: `${m.haken} Stk.`, hinweis: sys?.hakenName || undefined },
    {
      text: "Holzschrauben für Dachhaken",
      menge: `${m.schrauben} Stk.`,
      hinweis: `${sys?.schraubenJeHaken ?? 2} je Haken`,
    },
    {
      text: "Montageschienen",
      menge: `${m.schienenStueck} × ${formatZahl(p.montage.schienenLaenge)} m`,
      hinweis: `${sys?.schieneName ? sys.schieneName + ", " : ""}${formatZahl(m.schienenMeter, 1)} m Schiene verbaut`,
    },
    { text: "Schienenverbinder", menge: `${m.verbinder} Stk.` },
    { text: "Mittelklemmen", menge: `${m.mittelklemmen} Stk.` },
    { text: "Endklemmen", menge: `${m.endklemmen} Stk.` },
    { text: "Endkappen Schiene", menge: `${m.endkappen} Stk.` },
  ];
  if (s.straengeGesamt > 0) {
    liste.push(
      {
        text: "Solarkabel DC 6 mm²",
        menge: `${s.kabelMeter} m`,
        hinweis: `${s.straengeGesamt} Stränge × 2 × ${formatZahl(e.kabelweg)} m + 10 %`,
      },
      { text: "MC4-Steckverbinder", menge: `${s.mc4Paare} Paar` },
    );
  }
  return liste;
}

/**
 * Berechnete Mengen in die Material-Checkliste schreiben: vorhandene
 * Positionen (gleicher Name) bekommen die neue Menge – „besorgt“-Haken
 * bleiben erhalten –, fehlende werden ergänzt.
 */
export function uebernehmeMengen(
  material: MaterialPosten[],
  berechnet: BerechnetePosition[],
  neueId: () => string,
): MaterialPosten[] {
  const norm = (t: string) => t.trim().toLowerCase();
  const neu = material.map((x) => ({ ...x }));
  for (const b of berechnet) {
    const vorhanden = neu.find((x) => norm(x.text) === norm(b.text));
    if (vorhanden) vorhanden.menge = b.menge;
    else neu.push({ id: neueId(), text: b.text, menge: b.menge, erledigt: false });
  }
  return neu;
}
