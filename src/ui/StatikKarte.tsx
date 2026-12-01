import type { Projekt, Statik } from "../model/types";
import type { ProjektMontage } from "../logic/montage";
import { BEREICH_TEXT, SCHNEELASTZONEN, WINDZONEN, type Bereich } from "../logic/statik";
import { formatZahl } from "../logic/zahlen";
import { ohneBild, useAppZustand } from "../store/store";
import { geheZu } from "./router";
import { Feld, ZahlEingabe, eingabeKlasse } from "./bausteine";

function Auswahl<T extends string | number | boolean>(props: {
  werte: readonly T[];
  wert: T;
  text: (w: T) => string;
  aufWahl: (w: T) => void;
}) {
  return (
    <div className="flex gap-1">
      {props.werte.map((w) => (
        <button
          key={String(w)}
          type="button"
          aria-pressed={props.wert === w}
          className={
            "min-h-11 flex-1 rounded-lg border-2 px-1 text-[14px] font-bold " +
            (props.wert === w
              ? "border-akzent bg-akzent text-white"
              : "border-linie bg-flaeche text-dezent")
          }
          onClick={() => props.aufWahl(w)}
        >
          {props.text(w)}
        </button>
      ))}
    </div>
  );
}

export default function StatikKarte(props: {
  p: Projekt;
  montage: ProjektMontage;
  aufAenderung: (teil: Partial<Statik>, schienenLaenge?: number) => void;
}) {
  const { p, montage } = props;
  const st = p.statik;
  const { systeme } = useAppZustand();
  const k = (n: number) => formatZahl(n, 2);

  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-[16px] font-bold uppercase tracking-wide text-dezent">
        Statik &amp; Lasten
      </h2>
      <div className="flex flex-col gap-3 rounded-xl border-2 border-linie bg-flaeche p-3">
        <Feld label="Montagesystem">
          <select
            className={eingabeKlasse + " px-2 py-2 text-[16px] min-h-11"}
            value={st.system?.id ?? ""}
            onChange={(e) => {
              const sys = systeme.find((x) => x.id === e.target.value);
              props.aufAenderung({ system: sys ? ohneBild(sys) : null }, sys?.schienenLaenge);
            }}
          >
            <option value="">– ohne Statik (Hakenabstand von Hand) –</option>
            {systeme.map((s) => (
              <option key={s.id} value={s.id}>
                {[s.hersteller, s.name].filter(Boolean).join(" · ") || "System ohne Namen"}
              </option>
            ))}
            {st.system && !systeme.some((x) => x.id === st.system!.id) ? (
              <option value={st.system.id}>{st.system.name} (gelöscht, Kopie)</option>
            ) : null}
          </select>
        </Feld>
        {(() => {
          const bild = systeme.find((x) => x.id === st.system?.id)?.bild;
          return bild ? (
            <img
              src={bild}
              alt={st.system?.hakenName || "Dachhaken"}
              className="max-h-40 self-start rounded-lg border-2 border-linie bg-white object-contain"
            />
          ) : null;
        })()}
        {systeme.length === 0 ? (
          <button
            type="button"
            className="text-left text-[14px] font-bold text-akzent"
            onClick={() => geheZu({ name: "systeme" })}
          >
            → Erst ein Montagesystem anlegen (Menü „Montagesysteme“)
          </button>
        ) : null}

        <Feld label="Schneelastzone">
          <Auswahl
            werte={SCHNEELASTZONEN}
            wert={st.schneelastzone}
            text={(w) => w}
            aufWahl={(w) => props.aufAenderung({ schneelastzone: w })}
          />
        </Feld>
        <Feld label="Windzone">
          <Auswahl
            werte={WINDZONEN}
            wert={st.windzone}
            text={(w) => String(w)}
            aufWahl={(w) => props.aufAenderung({ windzone: w })}
          />
        </Feld>
        <Feld label="Lage">
          <Auswahl
            werte={[false, true] as const}
            wert={st.kueste}
            text={(w) => (w ? "Küste / Inseln" : "Binnenland")}
            aufWahl={(w) => props.aufAenderung({ kueste: w })}
          />
        </Feld>
        <div className="grid grid-cols-3 gap-2">
          <Feld label="Höhe über NN">
            <ZahlEingabe klein wert={st.hoeheNN} suffix="m" aufAenderung={(n) => props.aufAenderung({ hoeheNN: n ?? 0 })} />
          </Feld>
          <Feld label="Gebäude-höhe (First)">
            <ZahlEingabe klein wert={st.gebaeudeHoehe} suffix="m" aufAenderung={(n) => props.aufAenderung({ gebaeudeHoehe: n ?? 10 })} />
          </Feld>
          <Feld label="Eigen-gewicht">
            <ZahlEingabe klein wert={st.eigengewicht} suffix="kN/m²" aufAenderung={(n) => props.aufAenderung({ eigengewicht: n ?? 0.15 })} />
          </Feld>
        </div>
        <p className="text-[12px] text-dezent">
          Schnee- und Windzone für den Ort aus den Zonenkarten (DIN EN 1991
          mit nationalem Anhang) bzw. der Zonenabfrage nach Postleitzahl des
          DIBt übernehmen. Eigengewicht: Module + Schienen, meist 0,12–0,18 kN/m².
        </p>

        {st.system ? (
          montage.dach.map(({ d, m }) =>
            m.statik ? (
              <div key={d.id} className="rounded-lg bg-grund p-2 text-[14px]">
                <div className="font-bold">{d.name}</div>
                <div className="text-[12px] text-dezent">
                  Neigung {formatZahl(m.statik.neigung, 0)}° · Schnee Boden s_k {k(m.statik.sk)} · Dach s{" "}
                  {k(m.statik.s)} kN/m² · Winddruck q_p {k(m.statik.qp)} kN/m² · Last je Schiene aus{" "}
                  {k(m.statik.einzugsbreite)} m Breite
                </div>
                <table className="mt-1 w-full text-[13px]">
                  <thead>
                    <tr className="text-left text-[11px] uppercase text-dezent">
                      <th className="py-1">Bereich</th>
                      <th>Druck</th>
                      <th>Sog</th>
                      <th>Schub</th>
                      <th>Haken alle</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(["innen", "rand", "eck"] as Bereich[]).map((b) => {
                      const e = m.statik!.bereiche[b];
                      return (
                        <tr key={b} className="border-t border-linie align-top">
                          <td className="py-1">{BEREICH_TEXT[b]}</td>
                          <td>{k(e.druck)}</td>
                          <td>{k(e.sog)}</td>
                          <td>{k(e.schub)}</td>
                          <td>
                            <b>max. {k(e.maxAbstand)} m</b>
                            <span className="block text-[11px] text-dezent">{e.massgebend}</span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                <div className="mt-1 text-[11px] text-dezent">Lasten in kN/m² (Bemessungswerte)</div>
              </div>
            ) : null,
          )
        ) : (
          <p className="rounded-lg bg-grund p-2 text-[13px] text-dezent">
            Ohne Montagesystem gilt der Hakenabstand, der je Dachfläche von
            Hand eingetragen ist.
          </p>
        )}
        <p className="text-[12px] text-dezent">
          Vereinfachte Berechnung zur Planung (Schnee nach DIN EN 1991-1-3,
          Wind vereinfachtes Verfahren DIN EN 1991-1-4, pauschale
          Druckbeiwerte). Ersetzt nicht den Nachweis des Systemherstellers.
        </p>
      </div>
    </section>
  );
}
