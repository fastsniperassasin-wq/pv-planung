import { useRef, useState } from "react";
import type { Dachflaeche } from "../model/types";
import { aktiveModule, kwp, slotInfos } from "../logic/dach";
import { formatZahl } from "../logic/zahlen";
import { zonenRechtecke, type DachMontage } from "../logic/montage";
import { STRANG_FARBEN } from "../logic/strings";

export type Ansicht = "belegung" | "montage" | "strings";

type Auswahl = { typ: "hindernis" | "frei"; id: string } | null;

/**
 * Maßstabsgetreue Dachansicht: Rastermodule antippen = aus-/einplanen,
 * Hindernisse und freie Module mit dem Finger verschieben.
 */
export default function DachPlaner(props: {
  d: Dachflaeche;
  aufToggle: (index: number) => void;
  aufBewegt: (typ: "hindernis" | "frei", id: string, x: number, y: number) => void;
  aufLoeschen: (typ: "hindernis" | "frei", id: string) => void;
  montage: DachMontage;
  strangVon: Map<string, number>;
}) {
  const { d, montage, strangVon } = props;
  const [ansicht, setAnsicht] = useState<Ansicht>("belegung");
  const bearbeitbar = ansicht === "belegung";
  const svgRef = useRef<SVGSVGElement>(null);
  const [auswahl, setAuswahl] = useState<Auswahl>(null);
  const [tempPos, setTempPos] = useState<{ id: string; x: number; y: number } | null>(null);
  const drag = useRef<{
    typ: "hindernis" | "frei";
    id: string;
    greifX: number;
    greifY: number;
    bewegt: boolean;
    breite: number;
    hoehe: number;
  } | null>(null);

  const info = slotInfos(d);
  const r = info.raster;

  if (!d.breite || !d.hoehe) {
    return (
      <p className="rounded-lg bg-grund p-3 text-center text-[14px] text-dezent">
        Breite und Höhe eintragen – dann erscheint hier die Dachansicht mit
        der Modulbelegung.
      </p>
    );
  }

  const breite = d.breite;
  const hoehe = d.hoehe;

  /** Zeigerposition in Dach-Koordinaten (m). */
  function dachPos(e: React.PointerEvent): { x: number; y: number } {
    const svg = svgRef.current!;
    const rect = svg.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * (breite + 0.2) - 0.1,
      y: ((e.clientY - rect.top) / rect.height) * (hoehe + 0.2) - 0.1,
    };
  }

  function startDrag(
    e: React.PointerEvent,
    typ: "hindernis" | "frei",
    id: string,
    x: number,
    y: number,
    b: number,
    h: number,
  ) {
    e.preventDefault();
    e.stopPropagation();
    (e.target as Element).setPointerCapture(e.pointerId);
    const p = dachPos(e);
    drag.current = { typ, id, greifX: p.x - x, greifY: p.y - y, bewegt: false, breite: b, hoehe: h };
  }

  function bewegDrag(e: React.PointerEvent) {
    const dr = drag.current;
    if (!dr) return;
    const p = dachPos(e);
    // auf 1 cm runden und aufs Dach begrenzen
    const nx = Math.min(Math.max(0, Math.round((p.x - dr.greifX) * 100) / 100), breite - dr.breite);
    const ny = Math.min(Math.max(0, Math.round((p.y - dr.greifY) * 100) / 100), hoehe - dr.hoehe);
    dr.bewegt = true;
    setTempPos({ id: dr.id, x: nx, y: ny });
  }

  function endeDrag() {
    const dr = drag.current;
    drag.current = null;
    if (!dr) return;
    if (dr.bewegt && tempPos && tempPos.id === dr.id) {
      props.aufBewegt(dr.typ, dr.id, tempPos.x, tempPos.y);
    } else {
      // kein Ziehen → auswählen/abwählen
      setAuswahl((a) =>
        a && a.id === dr.id ? null : { typ: dr.typ, id: dr.id },
      );
    }
    setTempPos(null);
  }

  function pos(id: string, x: number, y: number): { x: number; y: number } {
    return tempPos && tempPos.id === id ? tempPos : { x, y };
  }

  const gewaehltesHindernis =
    auswahl?.typ === "hindernis"
      ? d.hindernisse.find((h) => h.id === auswahl.id)
      : undefined;
  const gewaehltesFrei =
    auswahl?.typ === "frei"
      ? d.freieModule.find((f) => f.id === auswahl.id)
      : undefined;

  const modulFuellung = (key: string): string => {
    if (ansicht === "montage") return "rgba(22,54,92,0.35)";
    if (ansicht === "strings") {
      const nr = strangVon.get(key);
      return nr ? STRANG_FARBEN[(nr - 1) % STRANG_FARBEN.length] : "#16365c";
    }
    return "#16365c";
  };
  const modulText = (key: string, x: number, y: number) => {
    if (ansicht !== "strings") return null;
    const nr = strangVon.get(key);
    if (!nr) return null;
    return (
      <text
        x={x + r.modulB / 2}
        y={y + r.modulH / 2 + 0.1}
        textAnchor="middle"
        fontSize={0.3}
        fontWeight="bold"
        fill="#fff"
        style={{ pointerEvents: "none", userSelect: "none" }}
      >
        S{nr}
      </text>
    );
  };

  return (
    <div>
      <div className="mb-2 grid grid-cols-3 gap-1" role="tablist" aria-label="Ansicht der Dachfläche">
        {(
          [
            ["belegung", "Belegung"],
            ["montage", "Montageplan"],
            ["strings", "Strings"],
          ] as const
        ).map(([wert, text]) => (
          <button
            key={wert}
            type="button"
            role="tab"
            aria-selected={ansicht === wert}
            className={
              "min-h-11 rounded-lg border-2 text-[14px] font-bold " +
              (ansicht === wert
                ? "border-tinte bg-tinte text-white"
                : "border-linie bg-flaeche text-dezent")
            }
            onClick={() => {
              setAnsicht(wert);
              setAuswahl(null);
            }}
          >
            {text}
          </button>
        ))}
      </div>
      <svg
        ref={svgRef}
        viewBox={`-0.1 -0.1 ${breite + 0.2} ${hoehe + 0.2}`}
        className="w-full rounded-lg lg:max-h-[70vh]"
        style={{ touchAction: "none", background: "#c7542f" }}
        role="img"
        aria-label={`Dachfläche ${d.name}: ${aktiveModule(d)} Module eingeplant`}
      >
        {/* Dachfläche */}
        <rect x={0} y={0} width={breite} height={hoehe} fill="#d98a66" stroke="#8a3b22" strokeWidth={0.05} />
        {Array.from({ length: Math.max(0, Math.ceil(hoehe / 0.4) - 1) }, (_, i) => (
          <line key={i} x1={0} y1={(i + 1) * 0.4} x2={breite} y2={(i + 1) * 0.4} stroke="#c07050" strokeWidth={0.02} />
        ))}

        {/* Rastermodule */}
        {info.slots.map((s) => (
          <rect
            key={s.index}
            x={s.x}
            y={s.y}
            width={r.modulB}
            height={r.modulH}
            rx={0.02}
            fill={
              s.zustand === "aktiv"
                ? modulFuellung(`s${s.index}`)
                : s.zustand === "abgewaehlt"
                  ? bearbeitbar
                    ? "rgba(255,255,255,0.65)"
                    : "rgba(255,255,255,0.12)"
                  : "rgba(255,255,255,0.15)"
            }
            stroke={s.zustand === "aktiv" ? "#9db8d8" : "#68717f"}
            strokeWidth={s.zustand === "aktiv" ? 0.015 : 0.02}
            strokeDasharray={s.zustand === "aktiv" ? undefined : "0.08 0.06"}
            style={{ cursor: s.zustand === "blockiert" || !bearbeitbar ? "default" : "pointer" }}
            onClick={() => {
              if (bearbeitbar && s.zustand !== "blockiert") props.aufToggle(s.index);
            }}
          />
        ))}
        {info.slots
          .filter((s) => s.zustand === "aktiv")
          .map((s) => <g key={`t${s.index}`}>{modulText(`s${s.index}`, s.x, s.y)}</g>)}

        {/* Hindernisse (ziehbar) */}
        {d.hindernisse.map((h) => {
          const p = pos(h.id, h.x, h.y);
          const gewaehlt = auswahl?.typ === "hindernis" && auswahl.id === h.id;
          return (
            <g key={h.id}>
              <rect
                x={p.x}
                y={p.y}
                width={h.breite}
                height={h.hoehe}
                rx={0.03}
                fill="rgba(241,244,248,0.95)"
                stroke={gewaehlt ? "#d97706" : "#1c2433"}
                strokeWidth={gewaehlt ? 0.05 : 0.03}
                style={{ cursor: "grab", pointerEvents: bearbeitbar ? "auto" : "none" }}
                onPointerDown={(e) => startDrag(e, "hindernis", h.id, p.x, p.y, h.breite, h.hoehe)}
                onPointerMove={bewegDrag}
                onPointerUp={endeDrag}
                onPointerCancel={endeDrag}
              />
              {h.breite >= 0.5 && h.hoehe >= 0.35 ? (
                <text
                  x={p.x + h.breite / 2}
                  y={p.y + h.hoehe / 2 + 0.06}
                  textAnchor="middle"
                  fontSize={0.17}
                  fill="#1c2433"
                  style={{ pointerEvents: "none", userSelect: "none" }}
                >
                  {h.name}
                </text>
              ) : null}
            </g>
          );
        })}

        {/* Freie Module (ziehbar) */}
        {d.freieModule.map((f) => {
          const p = pos(f.id, f.x, f.y);
          const gewaehlt = auswahl?.typ === "frei" && auswahl.id === f.id;
          return (
            <g key={f.id}>
              <rect
                x={p.x}
                y={p.y}
                width={r.modulB}
                height={r.modulH}
                rx={0.02}
                fill={modulFuellung(`f${f.id}`)}
                stroke={gewaehlt ? "#d97706" : "#f0a92e"}
                strokeWidth={gewaehlt ? 0.05 : 0.03}
                style={{ cursor: "grab", pointerEvents: bearbeitbar ? "auto" : "none" }}
                onPointerDown={(e) => startDrag(e, "frei", f.id, p.x, p.y, r.modulB, r.modulH)}
                onPointerMove={bewegDrag}
                onPointerUp={endeDrag}
                onPointerCancel={endeDrag}
              />
              {modulText(`f${f.id}`, p.x, p.y)}
            </g>
          );
        })}

        {/* Montageplan: Sparren, Schienen, Dachhaken */}
        {ansicht === "montage" ? (
          <g style={{ pointerEvents: "none" }}>
            {montage.zonen
              ? (() => {
                  const zr = zonenRechtecke(breite, hoehe, montage.zonen);
                  return (
                    <>
                      {zr.rand.map(([x, y, w, h], i) => (
                        <rect key={`r${i}`} x={x} y={y} width={w} height={h} fill="rgba(220,38,38,0.18)" />
                      ))}
                      {zr.eck.map(([x, y, w, h], i) => (
                        <rect key={`e${i}`} x={x} y={y} width={w} height={h} fill="rgba(220,38,38,0.3)" />
                      ))}
                    </>
                  );
                })()
              : null}
            {montage.sparren.map((x) => (
              <line
                key={`sp${x}`}
                x1={x}
                y1={0}
                x2={x}
                y2={hoehe}
                stroke="#7a3a1e"
                strokeWidth={0.025}
                strokeDasharray="0.12 0.08"
              />
            ))}
            {montage.straenge.map((st, i) =>
              st.schienenY.map((y, j) => (
                <g key={`sch${i}-${j}`}>
                  <line x1={st.x1} y1={y} x2={st.x2} y2={y} stroke="#e5e7eb" strokeWidth={0.06} />
                  {st.haken[j].map((hx) => (
                    <rect
                      key={hx}
                      x={hx - 0.06}
                      y={y - 0.06}
                      width={0.12}
                      height={0.12}
                      fill="#f59e0b"
                      stroke="#1c2433"
                      strokeWidth={0.02}
                    />
                  ))}
                </g>
              )),
            )}
          </g>
        ) : null}
      </svg>

      {gewaehltesHindernis || gewaehltesFrei ? (
        <div className="mt-2 flex items-center justify-between gap-2 rounded-lg border-2 border-sonne bg-sonne-hell p-2">
          <span className="text-[14px] font-semibold">
            {gewaehltesHindernis
              ? `${gewaehltesHindernis.name} · ${formatZahl(gewaehltesHindernis.x)} / ${formatZahl(gewaehltesHindernis.y)} m`
              : "Freies Modul (mit Rand-Markierung)"}
            <span className="block text-[12px] font-normal text-dezent">
              Zum Verschieben einfach ziehen
            </span>
          </span>
          <button
            type="button"
            className="min-h-11 flex-none rounded-lg border-2 border-fehler px-3 text-[14px] font-bold text-fehler"
            onClick={() => {
              props.aufLoeschen(auswahl!.typ, auswahl!.id);
              setAuswahl(null);
            }}
          >
            Löschen
          </button>
        </div>
      ) : null}

      <div className="mt-2 flex items-center justify-between gap-2">
        <span className="text-[14px] text-dezent">
          {ansicht === "belegung" ? (
            <>Raster {r.spalten} × {r.zeilen} · Modul antippen = aus-/einplanen</>
          ) : ansicht === "montage" ? (
            <>
              <span className="text-[#b45309]">■</span> {montage.haken} Dachhaken ·
              ━ Schiene · ┆ Sparren
              {montage.zonen ? <> · <span className="text-fehler">▨</span> Rand/Eck</> : null}
            </>
          ) : (
            <>Farben = Stränge (S1, S2 …), Verschaltung in Schlangenlinie</>
          )}
        </span>
        <span className="flex-none rounded-full bg-sonne-hell px-3 py-1 text-[14px] font-bold text-sonne">
          {aktiveModule(d)} Module · {formatZahl(kwp(d))} kWp
        </span>
      </div>
    </div>
  );
}
