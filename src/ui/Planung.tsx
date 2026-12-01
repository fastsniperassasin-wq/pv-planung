import { useState } from "react";
import type { Dachflaeche, Elektrik, MontageDach, Projekt } from "../model/types";
import type { DachMontage } from "../logic/montage";
import type { StringPlan } from "../logic/strings";
import { materialBerechnung, uebernehmeMengen } from "../logic/materialBerechnung";
import { STRANG_FARBEN } from "../logic/strings";
import { formatZahl } from "../logic/zahlen";
import { Feld, GrosserKnopf, ZahlEingabe, eingabeKlasse } from "./bausteine";

function Warnungen(props: { liste: string[] }) {
  if (props.liste.length === 0) return null;
  return (
    <ul className="flex flex-col gap-1">
      {props.liste.map((w) => (
        <li key={w} className="rounded-lg border-2 border-sonne bg-sonne-hell p-2 text-[13px] font-semibold text-tinte">
          ⚠ {w}
        </li>
      ))}
    </ul>
  );
}

const m = (n: number) => formatZahl(n, 2);

/** Unterkonstruktion einer Dachfläche: Sparren-Eingaben, Summen, Maßliste. */
export function MontageKarte(props: {
  d: Dachflaeche;
  montage: DachMontage;
  aufAenderung: (teil: Partial<MontageDach>) => void;
}) {
  const { d, montage } = props;
  const [offen, setOffen] = useState(false);
  const [massliste, setMassliste] = useState(false);
  const hoehe = d.hoehe ?? 0;

  return (
    <div className="rounded-lg bg-grund p-2">
      <button
        type="button"
        className="w-full text-left text-[14px] font-bold text-akzent"
        onClick={() => setOffen(!offen)}
      >
        {offen ? "▴ " : "▸ "}Unterkonstruktion: {montage.haken} Dachhaken ·{" "}
        {montage.schienenStueck} Schienenstücke
      </button>
      {offen ? (
        <div className="mt-2 flex flex-col gap-2">
          <div className="grid grid-cols-3 gap-2">
            <Feld label="Sparren-abstand">
              <ZahlEingabe
                klein
                wert={d.montage.sparrenAbstand}
                suffix="m"
                aufAenderung={(n) => props.aufAenderung({ sparrenAbstand: n ?? 0.8 })}
              />
            </Feld>
            <Feld label="1. Sparren ab Rand">
              <ZahlEingabe
                klein
                wert={d.montage.ersterSparren}
                suffix="m"
                aufAenderung={(n) => props.aufAenderung({ ersterSparren: n ?? 0 })}
              />
            </Feld>
            {montage.statik ? (
              <div className="rounded-lg border-2 border-akzent bg-akzent-hell p-1.5 text-[12px] text-akzent">
                <b>Hakenabstand aus Statik</b>
                <br />
                Innen {m(montage.statik.bereiche.innen.maxAbstand)} · Rand{" "}
                {m(montage.statik.bereiche.rand.maxAbstand)} · Eck{" "}
                {m(montage.statik.bereiche.eck.maxAbstand)} m
              </div>
            ) : (
              <Feld label="Max. Haken-abstand">
                <ZahlEingabe
                  klein
                  wert={d.montage.hakenMaxAbstand}
                  suffix="m"
                  aufAenderung={(n) => props.aufAenderung({ hakenMaxAbstand: n ?? 1.2 })}
                />
              </Feld>
            )}
          </div>
          <p className="text-[12px] text-dezent">
            Sparrenachse ab linkem Dachrand (Ortgang) messen. Den max.
            Hakenabstand aus der Statik des Montagesystems (Schnee-/Windzone)
            übernehmen.
          </p>
          <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[14px]">
            <span>Dachhaken</span>
            <b className="text-right">{montage.haken} Stk.</b>
            <span>Schienen</span>
            <b className="text-right">
              {montage.schienenStueck} Stk. ({m(montage.schienenMeter)} m)
            </b>
            <span>Schienenverbinder</span>
            <b className="text-right">{montage.verbinder} Stk.</b>
            <span>Mittel-/Endklemmen</span>
            <b className="text-right">
              {montage.mittelklemmen} / {montage.endklemmen} Stk.
            </b>
          </div>
          <Warnungen liste={montage.warnungen} />
          {montage.straenge.length > 0 ? (
            <button
              type="button"
              className="text-left text-[14px] font-bold text-akzent"
              onClick={() => setMassliste(!massliste)}
            >
              {massliste ? "▴ " : "▸ "}Maßliste für die Baustelle
            </button>
          ) : null}
          {massliste ? (
            <ol className="flex flex-col gap-2 text-[14px]">
              {montage.straenge.map((st, i) => (
                <li key={i} className="rounded-lg border-2 border-linie bg-flaeche p-2">
                  <b>
                    Schienenpaar {i + 1} · {st.module} Module ·{" "}
                    {st.stueckJeSchiene > 1
                      ? `${st.stueckJeSchiene} Stücke je Schiene`
                      : "1 Stück je Schiene"}
                  </b>
                  <div>
                    Schienen von {m(st.x1)} bis {m(st.x2)} m ab linkem Rand (
                    {m(st.laenge)} m)
                  </div>
                  {([0, 1] as const).map((k) => (
                    <div key={k} className="mt-1">
                      <b>{k === 0 ? "Obere" : "Untere"} Schiene</b>{" "}
                      {m(hoehe - st.schienenY[k])} m ab Traufe –{" "}
                      {st.haken[k].length} Haken bei:{" "}
                      {st.haken[k].map((h) => m(h)).join(" · ")} m
                    </div>
                  ))}
                </li>
              ))}
            </ol>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

/** Wechselrichter/Modul-Daten und das Ergebnis der String-Planung. */
export function StringPlanung(props: {
  p: Projekt;
  plan: StringPlan;
  aufAenderung: (teil: Partial<Elektrik>) => void;
}) {
  const { p, plan } = props;
  const e = p.elektrik;
  const [daten, setDaten] = useState(false);
  const g = plan.grenzen;

  const zahl = (
    feld: keyof Elektrik,
    label: string,
    suffix: string,
    standard: number,
  ) => (
    <Feld label={label}>
      <ZahlEingabe
        klein
        wert={e[feld] as number}
        suffix={suffix}
        aufAenderung={(n) => props.aufAenderung({ [feld]: n ?? standard })}
      />
    </Feld>
  );

  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-[16px] font-bold uppercase tracking-wide text-dezent">
        String-Planung
      </h2>
      <div className="rounded-xl border-2 border-linie bg-flaeche p-3">
        <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[14px]">
          <span>Module je Strang</span>
          <b className="text-right">
            {g.max > 0 ? `${g.min} bis ${g.max}` : "–"}
          </b>
          <span>Stränge / MPP-Tracker</span>
          <b className={"text-right " + (plan.mpptBenoetigt > plan.mpptVorhanden ? "text-fehler" : "")}>
            {plan.straengeGesamt} / {plan.mpptBenoetigt} von {plan.mpptVorhanden}
          </b>
          <span>DC/AC-Verhältnis</span>
          <b className="text-right">
            {plan.dcAc !== undefined ? formatZahl(plan.dcAc, 2) : "–"}
          </b>
        </div>

        <div className="mt-3 flex flex-col gap-2">
          {plan.daecher.map((x) => (
            <div key={x.dachId} className="rounded-lg bg-grund p-2">
              <div className="mb-1 text-[14px] font-bold">
                {x.name} · {x.module} Module
              </div>
              {x.straenge.map((s) => (
                <div key={s.nummer} className="flex items-center gap-2 text-[14px]">
                  <span
                    className="flex h-7 w-9 flex-none items-center justify-center rounded text-[12px] font-bold text-white"
                    style={{ background: STRANG_FARBEN[(s.nummer - 1) % STRANG_FARBEN.length] }}
                  >
                    S{s.nummer}
                  </span>
                  <span className="flex-1">
                    {s.module} Module → {s.mppt}
                    <span className="block text-[12px] text-dezent">
                      Voc kalt {formatZahl(s.vocKalt, 0)} V · Vmpp warm{" "}
                      {formatZahl(s.vmppWarm, 0)} V
                    </span>
                  </span>
                </div>
              ))}
              <div className="mt-1">
                <Warnungen liste={x.warnungen} />
              </div>
            </div>
          ))}
          {plan.daecher.length === 0 ? (
            <p className="text-[14px] text-dezent">Noch keine Module eingeplant.</p>
          ) : null}
          <Warnungen liste={plan.warnungen} />
        </div>
      </div>

      <button
        type="button"
        className="text-left text-[14px] font-bold text-akzent"
        onClick={() => setDaten(!daten)}
      >
        {daten ? "▴ " : "▸ "}Wechselrichter- und Moduldaten (
        {e.wrName || `${formatZahl(e.wrLeistungKw)} kW`})
      </button>
      {daten ? (
        <div className="flex flex-col gap-2 rounded-lg bg-grund p-2">
          <Feld label="Wechselrichter (Modell)">
            <input
              className={eingabeKlasse + " px-2 py-2 text-[16px] min-h-11"}
              value={e.wrName}
              placeholder="z. B. Hybrid-WR 10 kW"
              onChange={(ev) => props.aufAenderung({ wrName: ev.target.value })}
            />
          </Feld>
          <div className="grid grid-cols-3 gap-2">
            {zahl("wrAnzahl", "Anzahl WR", "Stk", 1)}
            {zahl("wrLeistungKw", "AC-Leistung", "kW", 10)}
            {zahl("wrMpptAnzahl", "MPPT je WR", "", 2)}
            {zahl("wrMaxDc", "Max. DC", "V", 1000)}
            {zahl("wrMpptMin", "MPP min", "V", 160)}
            {zahl("wrMpptMax", "MPP max", "V", 850)}
            {zahl("wrMaxStrom", "Strom/MPPT", "A", 16)}
          </div>
          <div className="mt-1 text-[13px] font-bold uppercase text-dezent">
            Modul (Datenblatt)
          </div>
          <div className="grid grid-cols-3 gap-2">
            {zahl("modulVoc", "Voc", "V", 39.5)}
            {zahl("modulVmpp", "Vmpp", "V", 33)}
            {zahl("modulIsc", "Isc", "A", 14)}
            {zahl("tkSpannung", "TK Voc", "%/K", -0.27)}
            {zahl("tempMin", "Temp. min", "°C", -10)}
            {zahl("tempMax", "Temp. max", "°C", 70)}
          </div>
          <div className="grid grid-cols-2 gap-2">
            {zahl("kabelweg", "Kabelweg Dach → WR", "m", 15)}
          </div>
          <p className="text-[12px] text-dezent">
            Richtwerte zur Planung – Auslegung mit dem Tool des
            Wechselrichter-Herstellers gegenprüfen.
          </p>
        </div>
      ) : null}
    </section>
  );
}

/** Automatisch berechnete Materialmengen + Übernahme in die Checkliste. */
export function MaterialBerechnungKarte(props: {
  p: Projekt;
  aufSchienenLaenge: (n: number) => void;
  aufUebernehmen: (neu: Projekt["material"]) => void;
  neueId: () => string;
}) {
  const { p } = props;
  const liste = materialBerechnung(p);
  const [fertig, setFertig] = useState(false);

  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-[16px] font-bold uppercase tracking-wide text-dezent">
        Material-Berechnung
      </h2>
      <div className="rounded-xl border-2 border-linie bg-flaeche p-3">
        <div className="mb-2 grid grid-cols-2 items-end gap-2">
          <Feld label="Schienen-Lieferlänge">
            <ZahlEingabe
              klein
              wert={p.montage.schienenLaenge}
              suffix="m"
              aufAenderung={(n) => props.aufSchienenLaenge(n ?? 4.2)}
            />
          </Feld>
          <p className="pb-1 text-[12px] text-dezent">
            Aus Dachplan, Unterkonstruktion und String-Planung.
          </p>
        </div>
        {liste.length === 0 ? (
          <p className="text-[14px] text-dezent">Noch keine Module eingeplant.</p>
        ) : (
          <table className="w-full text-[14px]">
            <tbody>
              {liste.map((x) => (
                <tr key={x.text} className="border-t border-linie">
                  <td className="py-1.5 pr-2">
                    {x.text}
                    {x.hinweis ? (
                      <span className="block text-[12px] text-dezent">{x.hinweis}</span>
                    ) : null}
                  </td>
                  <td className="py-1.5 text-right font-bold whitespace-nowrap">{x.menge}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      {liste.length > 0 ? (
        <GrosserKnopf
          aufKlick={() => {
            props.aufUebernehmen(uebernehmeMengen(p.material, liste, props.neueId));
            setFertig(true);
            setTimeout(() => setFertig(false), 2500);
          }}
        >
          {fertig ? "✓ In Checkliste übernommen" : "Mengen in Material-Checkliste übernehmen"}
        </GrosserKnopf>
      ) : null}
    </section>
  );
}
