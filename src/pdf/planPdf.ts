import type { Content, TDocumentDefinitions, TableCell } from "pdfmake/interfaces";
import type { Projekt } from "../model/types";
import { STATUS_TEXT } from "../model/types";
import { aktiveModule, kwp, projektKwp } from "../logic/dach";
import { projektMontage } from "../logic/montage";
import { STRANG_FARBEN, strangBelegung, stringPlan } from "../logic/strings";
import { materialBerechnung } from "../logic/materialBerechnung";
import { formatZahl } from "../logic/zahlen";
import { formatZeitraum } from "../logic/kalender";
import { dachSvg } from "./dachSvg";

const DUNKEL = "#1c2433";
const DEZENT = "#5b6474";
const LINIE = "#d5dae2";

const m = (n: number) => formatZahl(n, 2);

function tabelle(kopf: string[], zeilen: TableCell[][], breiten: (string | number)[]): Content {
  return {
    table: {
      headerRows: 1,
      widths: breiten,
      body: [
        kopf.map((t) => ({ text: t, bold: true, fontSize: 8, color: DEZENT })),
        ...zeilen,
      ],
    },
    layout: {
      hLineWidth: (i: number) => (i === 0 ? 0 : 0.5),
      vLineWidth: () => 0,
      hLineColor: () => LINIE,
      paddingTop: () => 2,
      paddingBottom: () => 2,
      paddingLeft: () => 3,
      paddingRight: () => 3,
    },
    fontSize: 8.5,
    margin: [0, 0, 0, 8],
  };
}

function ueberschrift(text: string): Content {
  return { text, bold: true, fontSize: 12, color: DUNKEL, margin: [0, 8, 0, 4] };
}

function warnungen(liste: string[]): Content[] {
  return liste.map((w) => ({
    text: `Hinweis: ${w}`,
    fontSize: 8,
    color: "#92400e",
    margin: [0, 0, 0, 2],
  }));
}

/** Dokumentdefinition des kompakten Anlagenplans (reine Funktion). */
export function planDokument(p: Projekt, erstelltAm = new Date()): TDocumentDefinitions {
  const montage = projektMontage(p);
  const plan = stringPlan(p);
  const e = p.elektrik;
  const titel = p.name || "PV-Anlage";
  const inhalt: Content[] = [];

  // ---------- Kopf ----------
  inhalt.push({
    columns: [
      [
        { text: "PV-Anlagenplan", fontSize: 9, color: DEZENT, bold: true },
        { text: titel, fontSize: 18, bold: true, color: DUNKEL },
        {
          text: [p.kunde, p.adresse, p.telefon].filter(Boolean).join(" · ") || " ",
          fontSize: 9,
          color: DEZENT,
        },
      ],
      {
        width: 150,
        stack: [
          { text: `${formatZahl(projektKwp(p))} kWp`, fontSize: 18, bold: true, color: "#d97706", alignment: "right" },
          { text: `${montage.module} Module`, fontSize: 9, alignment: "right", color: DEZENT },
        ],
      },
    ],
    margin: [0, 0, 0, 6],
  });

  inhalt.push(
    tabelle(
      ["Termin", "Status", "Dachflächen", "Wechselrichter", "Stränge"],
      [
        [
          p.beginn ? formatZeitraum(p) : "noch offen",
          STATUS_TEXT[p.status],
          String(p.dachflaechen.length),
          `${e.wrAnzahl} × ${e.wrName || `${formatZahl(e.wrLeistungKw)} kW`}`,
          `${plan.straengeGesamt} (${plan.mpptBenoetigt} MPPT)`,
        ],
      ],
      ["*", "auto", "auto", "*", "auto"],
    ),
  );

  // ---------- Dachflächen ----------
  montage.dach.forEach(({ d, m: dm }, i) => {
    const straenge = plan.daecher.find((x) => x.dachId === d.id)?.straenge ?? [];
    const belegung = strangBelegung(d, straenge);
    const svgMontage = dachSvg(d, dm, belegung, "montage");
    const svgStrings = dachSvg(d, dm, belegung, "strings");

    const block: Content[] = [
      ueberschrift(`${i + 1}. ${d.name}`),
      {
        text:
          [
            d.breite && d.hoehe ? `${m(d.breite)} × ${m(d.hoehe)} m` : "",
            d.neigung ? `${formatZahl(d.neigung, 0)}°` : "",
            d.ausrichtung,
            d.quer ? "Module quer" : "Module hochkant",
            `${aktiveModule(d)} Module à ${d.modulWp} Wp = ${formatZahl(kwp(d))} kWp`,
          ]
            .filter(Boolean)
            .join(" · "),
        fontSize: 9,
        color: DEZENT,
        margin: [0, 0, 0, 4],
      },
    ];
    if (svgMontage && svgStrings) {
      block.push({
        columns: [
          {
            width: "*",
            stack: [
              { text: "Montageplan: Haken orange, Schienen grau, Sparren gestrichelt", fontSize: 8, color: DEZENT, margin: [0, 0, 0, 2] },
              { svg: svgMontage, fit: [255, 200] },
            ],
          },
          {
            width: "*",
            stack: [
              { text: "String-Belegung", fontSize: 8, color: DEZENT, margin: [0, 0, 0, 2] },
              { svg: svgStrings, fit: [255, 200] },
            ],
          },
        ],
        columnGap: 12,
        margin: [0, 0, 0, 6],
      });
    }
    block.push({
      text:
        `Sparren alle ${m(d.montage.sparrenAbstand)} m (1. Sparren ${m(d.montage.ersterSparren)} m ab linkem Rand), ` +
        `max. Hakenabstand ${m(d.montage.hakenMaxAbstand)} m · ${dm.haken} Dachhaken · ` +
        `${dm.schienenStueck} Schienen à ${m(p.montage.schienenLaenge)} m`,
      fontSize: 8.5,
      margin: [0, 0, 0, 4],
    });
    if (dm.straenge.length > 0) {
      block.push(
        tabelle(
          ["Paar", "Module", "Schiene von–bis (ab li. Rand)", "Höhe ab Traufe", "Haken bei (m ab li. Rand)"],
          dm.straenge.map((st, j) => [
            String(j + 1),
            String(st.module),
            `${m(st.x1)}–${m(st.x2)} m (${m(st.laenge)} m)`,
            `${m((d.hoehe ?? 0) - st.schienenY[1])} / ${m((d.hoehe ?? 0) - st.schienenY[0])} m`,
            st.haken.map((h) => m(h)).join(" · "),
          ]),
          ["auto", "auto", "auto", "auto", "*"],
        ),
      );
    }
    block.push(...warnungen(dm.warnungen));
    inhalt.push({ stack: block, unbreakable: dm.straenge.length <= 6 });
  });

  // ---------- String-Planung ----------
  if (plan.straengeGesamt > 0) {
    inhalt.push(ueberschrift("String-Planung"));
    inhalt.push(
      tabelle(
        ["Strang", "Dachfläche", "Module", "Anschluss", "Voc kalt", "Vmpp warm"],
        plan.daecher.flatMap((x) =>
          x.straenge.map((s) => [
            { text: `S${s.nummer}`, bold: true, color: STRANG_FARBEN[(s.nummer - 1) % STRANG_FARBEN.length] },
            x.name,
            String(s.module),
            s.mppt,
            `${formatZahl(s.vocKalt, 0)} V`,
            `${formatZahl(s.vmppWarm, 0)} V`,
          ]),
        ),
        ["auto", "*", "auto", "auto", "auto", "auto"],
      ),
    );
    inhalt.push({
      text:
        `Wechselrichter: ${e.wrAnzahl} × ${e.wrName || "Wechselrichter"} (${formatZahl(e.wrLeistungKw)} kW AC, ` +
        `${e.wrMpptAnzahl} MPPT, max. ${formatZahl(e.wrMaxDc, 0)} V, MPP ${formatZahl(e.wrMpptMin, 0)}–${formatZahl(e.wrMpptMax, 0)} V, ` +
        `${formatZahl(e.wrMaxStrom)} A/MPPT) · Modul: Voc ${formatZahl(e.modulVoc)} V, Vmpp ${formatZahl(e.modulVmpp)} V, ` +
        `Isc ${formatZahl(e.modulIsc)} A · ${plan.grenzen.min}–${plan.grenzen.max} Module je Strang ` +
        `(${formatZahl(e.tempMin, 0)} bis ${formatZahl(e.tempMax, 0)} °C)` +
        (plan.dcAc !== undefined ? ` · DC/AC ${formatZahl(plan.dcAc, 2)}` : ""),
      fontSize: 8,
      color: DEZENT,
      margin: [0, 0, 0, 4],
    });
    inhalt.push(...warnungen([...plan.warnungen, ...plan.daecher.flatMap((x) => x.warnungen)]));
  }

  // ---------- Material ----------
  const berechnet = materialBerechnung(p);
  const namen = new Set(berechnet.map((b) => b.text.trim().toLowerCase()));
  const weitere = p.material.filter(
    (x) => x.text.trim() && !namen.has(x.text.trim().toLowerCase()),
  );
  if (berechnet.length + weitere.length > 0) {
    inhalt.push(ueberschrift("Materialliste"));
    inhalt.push(
      tabelle(
        ["Position", "Menge", "Hinweis"],
        [
          ...berechnet.map((b) => [b.text, { text: b.menge, bold: true }, b.hinweis ?? ""]),
          ...weitere.map((x) => [x.text, { text: x.menge || "–", bold: !!x.menge }, ""]),
        ],
        ["*", "auto", "*"],
      ),
    );
  }

  if (p.notizen.trim()) {
    inhalt.push(ueberschrift("Notizen"));
    inhalt.push({ text: p.notizen, fontSize: 9 });
  }

  const datum = erstelltAm.toLocaleDateString("de-DE");
  return {
    pageSize: "A4",
    pageMargins: [36, 36, 36, 40],
    info: { title: `PV-Anlagenplan ${titel}` },
    defaultStyle: { font: "Roboto", fontSize: 9, color: DUNKEL },
    content: inhalt,
    footer: (seite: number, gesamt: number) => ({
      columns: [
        {
          text: `Erstellt am ${datum} · Richtwerte – Statik des Montagesystems und Herstellerangaben beachten`,
          fontSize: 7,
          color: DEZENT,
        },
        { text: `Seite ${seite}/${gesamt}`, fontSize: 7, color: DEZENT, alignment: "right", width: 60 },
      ],
      margin: [36, 10, 36, 0],
    }),
  };
}

export function dateiName(p: Projekt): string {
  const basis = (p.name || p.kunde || "PV-Anlage")
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-|-$/g, "");
  return `PV-Plan-${basis || "Anlage"}.pdf`;
}

/** Erzeugt das PDF im Browser (pdfmake wird erst bei Bedarf geladen). */
export async function erzeugePlanPdf(p: Projekt): Promise<File> {
  const [{ default: pdfMake }, schriften] = await Promise.all([
    import("pdfmake/build/pdfmake"),
    import("pdfmake/build/vfs_fonts"),
  ]);
  const vfsModul = schriften as unknown as {
    default?: { vfs?: Record<string, string>; pdfMake?: { vfs: Record<string, string> } };
    vfs?: Record<string, string>;
    pdfMake?: { vfs: Record<string, string> };
  };
  const vfs =
    vfsModul.default?.pdfMake?.vfs ??
    vfsModul.default?.vfs ??
    vfsModul.pdfMake?.vfs ??
    vfsModul.vfs ??
    (vfsModul.default as Record<string, string> | undefined);
  const blob = await new Promise<Blob>((res) => {
    pdfMake.createPdf(planDokument(p), undefined, undefined, vfs).getBlob(res);
  });
  return new File([blob], dateiName(p), { type: "application/pdf" });
}

/** Teilen-Menü (WhatsApp, E-Mail …); false, wenn das Gerät es nicht kann. */
export async function teilePdf(datei: File): Promise<boolean> {
  if (!navigator.canShare?.({ files: [datei] })) return false;
  try {
    await navigator.share({ files: [datei], title: datei.name });
  } catch (err) {
    if ((err as DOMException).name !== "AbortError") throw err;
  }
  return true;
}

export function speicherePdf(datei: File): void {
  const url = URL.createObjectURL(datei);
  const a = document.createElement("a");
  a.href = url;
  a.download = datei.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
