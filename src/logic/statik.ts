import type { Dachflaeche, Montagesystem, Schneelastzone, Statik, Windzone } from "../model/types";

/**
 * Vereinfachte Lastannahmen für Aufdach-PV nach DIN EN 1991-1-3/NA (Schnee)
 * und DIN EN 1991-1-4/NA (Wind, vereinfachte Böengeschwindigkeitsdrücke
 * für Gebäude bis 25 m). Daraus folgt der zulässige Hakenabstand je
 * Dachbereich (Innen-, Rand-, Eckbereich).
 *
 * Bewusst vereinfacht: Druckbeiwerte als pauschale Werte je Neigungsklasse,
 * Schienen als Einfeldträger (q·a²/8, liegt auf der sicheren Seite),
 * nur die Last senkrecht zur Dachfläche. Ersetzt keinen prüffähigen
 * Nachweis des Systemherstellers.
 */

export const STANDARD_STATIK: Statik = {
  system: null,
  schneelastzone: "2",
  hoeheNN: 50,
  windzone: 2,
  kueste: false,
  gebaeudeHoehe: 10,
  eigengewicht: 0.15,
};

export const SCHNEELASTZONEN: Schneelastzone[] = ["1", "1a", "2", "2a", "3"];
export const WINDZONEN: Windzone[] = [1, 2, 3, 4];

/** Charakteristische Schneelast am Boden s_k in kN/m². */
export function schneelastBoden(zone: Schneelastzone, hoeheNN: number): number {
  const f = ((Math.max(0, hoeheNN) + 140) / 760) ** 2;
  const basis = (z: "1" | "2" | "3") =>
    z === "1"
      ? Math.max(0.65, 0.19 + 0.91 * f)
      : z === "2"
        ? Math.max(0.85, 0.25 + 1.91 * f)
        : Math.max(1.1, 0.31 + 2.91 * f);
  if (zone === "1a") return 1.25 * basis("1");
  if (zone === "2a") return 1.25 * basis("2");
  return basis(zone);
}

/** Formbeiwert μ1 für Pultdach/Satteldach (ohne Schneefang). */
export function formbeiwert(neigung: number): number {
  if (neigung <= 30) return 0.8;
  if (neigung >= 60) return 0;
  return (0.8 * (60 - neigung)) / 30;
}

const QP: Record<"binnen" | "kueste", Record<Windzone, [number, number, number]>> = {
  binnen: {
    1: [0.5, 0.65, 0.75],
    2: [0.65, 0.8, 0.9],
    3: [0.8, 0.95, 1.1],
    4: [0.95, 1.15, 1.3],
  },
  kueste: {
    1: [0.5, 0.65, 0.75],
    2: [0.85, 1.0, 1.1],
    3: [1.05, 1.2, 1.3],
    4: [1.25, 1.4, 1.55],
  },
};

/** Böengeschwindigkeitsdruck q_p in kN/m² (vereinfachtes Verfahren). */
export function boeengeschwindigkeitsdruck(zone: Windzone, kueste: boolean, hoehe: number): number {
  const reihe = QP[kueste ? "kueste" : "binnen"][zone];
  return hoehe <= 10 ? reihe[0] : hoehe <= 18 ? reihe[1] : reihe[2];
}

export type Bereich = "innen" | "rand" | "eck";
export const BEREICH_TEXT: Record<Bereich, string> = {
  innen: "Innenbereich",
  rand: "Randbereich",
  eck: "Eckbereich",
};

/** Pauschale Außendruckbeiwerte für dachparallele Module (Sog negativ). */
export function druckbeiwerte(neigung: number): { druck: number; sog: Record<Bereich, number> } {
  if (neigung < 15) return { druck: 0.2, sog: { eck: -2.0, rand: -1.5, innen: -0.8 } };
  if (neigung < 30) return { druck: 0.5, sog: { eck: -1.5, rand: -1.2, innen: -0.6 } };
  return { druck: 0.7, sog: { eck: -1.2, rand: -1.0, innen: -0.5 } };
}

/** Breite der Rand- (e/10) und Eckbereiche (e/4 × e/10), e = min(b, 2h). */
export function bereichsMasse(d: Dachflaeche, s: Statik): { e: number; rand: number; eckLaenge: number } {
  const b = d.breite ?? 0;
  const e = Math.min(b > 0 ? b : 2 * s.gebaeudeHoehe, 2 * Math.max(0, s.gebaeudeHoehe));
  return { e, rand: e / 10, eckLaenge: e / 4 };
}

/** In welchem Bereich liegt ein Punkt der Dachfläche (m ab links oben)? */
export function bereichAn(d: Dachflaeche, s: Statik, x: number, y: number): Bereich {
  const B = d.breite ?? 0;
  const H = d.hoehe ?? 0;
  const { rand, eckLaenge } = bereichsMasse(d, s);
  const dx = Math.min(x, B - x);
  const dy = Math.min(y, H - y);
  if (dx < eckLaenge && dy < rand) return "eck";
  if (dx < rand || dy < rand) return "rand";
  return "innen";
}

export interface BereichsErgebnis {
  druck: number; // kN/m² Bemessungslast zur Dachfläche hin
  sog: number; // kN/m² Bemessungslast von der Dachfläche weg
  schub: number; // kN/m² Bemessungslast hangabwärts (parallel zur Dachfläche)
  maxAbstand: number; // m zulässiger Hakenabstand
  maxKragarm: number; // m zulässiger Überstand
  massgebend: string; // was den Abstand begrenzt
}

export interface DachStatik {
  neigung: number;
  neigungAngenommen: boolean;
  sk: number;
  s: number; // Schneelast auf dem Dach (Grundriss) kN/m²
  qp: number;
  einzugsbreite: number; // m Lastbreite je Schiene
  bereiche: Record<Bereich, BereichsErgebnis>;
  warnungen: string[];
}

const abrunden = (n: number) => Math.floor(n * 100 + 1e-9) / 100;

export function dachStatik(d: Dachflaeche, st: Statik, sys: Montagesystem): DachStatik {
  const warnungen: string[] = [];
  const neigungAngenommen = d.neigung === undefined || d.neigung <= 0;
  const neigung = neigungAngenommen ? 35 : d.neigung!;
  if (neigungAngenommen) warnungen.push("Dachneigung fehlt – mit 35° gerechnet.");
  if (st.gebaeudeHoehe > 25) {
    warnungen.push("Gebäude höher als 25 m – vereinfachtes Windverfahren gilt nicht, Statiker fragen.");
  }
  if (st.hoeheNN > 1500) warnungen.push("Höhe über 1500 m – Schneelast örtlich festlegen.");

  const a = (neigung * Math.PI) / 180;
  const cos = Math.cos(a);
  const sin = Math.sin(a);
  const sk = schneelastBoden(st.schneelastzone, st.hoeheNN);
  const s = formbeiwert(neigung) * sk;
  const qp = boeengeschwindigkeitsdruck(st.windzone, st.kueste, Math.min(st.gebaeudeHoehe, 25));
  const cp = druckbeiwerte(neigung);

  // Lasten senkrecht zur Dachfläche (je m² Dachfläche)
  const g = st.eigengewicht * cos;
  const sn = s * cos * cos;
  const wd = cp.druck * qp;
  // Lasten parallel zur Dachfläche (hangabwärts)
  const gt = st.eigengewicht * sin;
  const stt = s * cos * sin;
  // Kombinationen: Schnee führend / Wind führend
  const kombis = [
    { n: 1.35 * g + 1.5 * sn + 1.5 * 0.6 * wd, t: 1.35 * gt + 1.5 * stt },
    { n: 1.35 * g + 1.5 * wd + 1.5 * 0.5 * sn, t: 1.35 * gt + 1.5 * 0.5 * stt },
  ];
  const druck = Math.max(...kombis.map((k) => k.n));
  const schub = Math.max(...kombis.map((k) => k.t));
  const rSchub = sys.hakenSchub ?? 0;
  const mitSchub = rSchub > 0;

  // Zwei Schienen je Modulreihe → jede trägt die halbe Modulhöhe
  const modulH = d.quer ? d.modulBreite : d.modulHoehe;
  const einzugsbreite = modulH / 2;

  const bereich = (b: Bereich): BereichsErgebnis => {
    const sog = Math.max(0, 1.5 * -cp.sog[b] * qp - 1.0 * g);
    const qDruck = druck * einzugsbreite; // kN/m auf der Schiene
    const qSog = sog * einzugsbreite;
    const qMax = Math.max(qDruck, qSog);
    // Haken: Druck bzw. Sog, mit Schub gemeinsam nachgewiesen (Σ F/R ≤ 1)
    const ausnutzungDruck = Math.max(
      ...kombis.map((k) => k.n / sys.hakenDruck + (mitSchub ? k.t / rSchub : 0)),
    );
    const ausnutzungSog = sog / sys.hakenSog + (mitSchub && sog > 0 ? (1.0 * gt) / rSchub : 0);
    const grenzen: [number, string][] = [
      [sys.maxHakenabstand, "Systemgrenze"],
      [
        ausnutzungDruck > 0 ? 1 / (ausnutzungDruck * einzugsbreite) : Infinity,
        mitSchub ? "Haken Druck + Schub (Schnee)" : "Haken Druck (Schnee)",
      ],
      [
        sog > 0 ? 1 / (ausnutzungSog * einzugsbreite) : Infinity,
        mitSchub ? "Haken Sog + Schub (Wind)" : "Haken Sog (Wind)",
      ],
      [qMax > 0 ? Math.sqrt((8 * sys.schieneMoment) / qMax) : Infinity, "Schiene Biegung"],
    ];
    grenzen.sort((x, y) => x[0] - y[0]);
    const kragSchiene = qMax > 0 ? Math.sqrt((2 * sys.schieneMoment) / qMax) : Infinity;
    return {
      druck,
      sog,
      schub,
      maxAbstand: abrunden(grenzen[0][0]),
      maxKragarm: abrunden(Math.min(sys.maxKragarm, kragSchiene)),
      massgebend: grenzen[0][1],
    };
  };

  const bereiche = { innen: bereich("innen"), rand: bereich("rand"), eck: bereich("eck") };
  for (const b of ["innen", "rand", "eck"] as Bereich[]) {
    if (bereiche[b].maxAbstand < d.montage.sparrenAbstand - 1e-9) {
      warnungen.push(
        `${BEREICH_TEXT[b]}: zulässig nur ${formatM(bereiche[b].maxAbstand)} m, Sparren liegen ${formatM(d.montage.sparrenAbstand)} m auseinander – Haken überlastet, Zusatzhaken auf Konterlatte/Aufdopplung oder stärkeres System nötig.`,
      );
    }
  }
  return { neigung, neigungAngenommen, sk, s, qp, einzugsbreite, bereiche, warnungen };
}

function formatM(n: number): string {
  return n.toLocaleString("de-DE", { maximumFractionDigits: 2 });
}

/** Beispiel-Datensatz – Werte unbedingt mit dem Hersteller-Datenblatt ersetzen. */
export function beispielSystem(id: string): Montagesystem {
  return {
    id,
    hersteller: "Beispiel",
    name: "Beispielsystem (Werte prüfen!)",
    hakenName: "Dachhaken Ziegel",
    hakenDruck: 1.8,
    hakenSog: 3.0,
    hakenSchub: 0,
    schieneName: "Montageschiene 40 mm",
    schieneMoment: 0.9,
    schienenLaenge: 4.2,
    maxHakenabstand: 2.0,
    maxKragarm: 0.5,
    schraubenJeHaken: 2,
    notiz: "",
  };
}

export function leeresSystem(id: string): Montagesystem {
  return { ...beispielSystem(id), hersteller: "", name: "", notiz: "" };
}
