import { useRef, useState } from "react";
import { bildVerkleinern } from "../logic/bild";
import type { Montagesystem } from "../model/types";
import { loescheSystem, neueId, speichereSystem, useAppZustand } from "../store/store";
import { beispielSystem, leeresSystem } from "../logic/statik";
import { K2_HAKEN_VARIANTEN, K2_SCHIENEN, k2System } from "../data/systemVorlagen";
import { formatZahl } from "../logic/zahlen";
import { Feld, GrosserKnopf, ZahlEingabe, eingabeKlasse } from "../ui/bausteine";

function SystemFormular(props: { s: Montagesystem }) {
  const { s } = props;
  const dateiRef = useRef<HTMLInputElement>(null);
  const [bildFehler, setBildFehler] = useState("");
  const setze = (teil: Partial<Montagesystem>) => void speichereSystem({ ...s, ...teil });
  const text = (feld: "hersteller" | "name" | "hakenName" | "schieneName", label: string, platzhalter: string) => (
    <Feld label={label}>
      <input
        className={eingabeKlasse + " px-2 py-2 text-[16px] min-h-11"}
        value={s[feld]}
        placeholder={platzhalter}
        onChange={(e) => setze({ [feld]: e.target.value })}
      />
    </Feld>
  );
  const zahl = (
    feld: "hakenDruck" | "hakenSog" | "hakenSchub" | "schieneMoment" | "schienenLaenge" | "maxHakenabstand" | "maxKragarm" | "schraubenJeHaken",
    label: string,
    suffix: string,
    standard: number,
  ) => (
    <Feld label={label}>
      <ZahlEingabe klein wert={s[feld] ?? 0} suffix={suffix} aufAenderung={(n) => setze({ [feld]: n ?? standard })} />
    </Feld>
  );

  return (
    <div className="flex flex-col gap-2">
      <div className="grid grid-cols-2 gap-2">
        {text("hersteller", "Hersteller", "z. B. Firma XY")}
        {text("name", "System", "z. B. Schienensystem Ziegel")}
      </div>
      <div className="mt-1 text-[13px] font-bold uppercase text-dezent">Dachhaken</div>
      {s.bild ? (
        <img
          src={s.bild}
          alt={s.hakenName || "Dachhaken"}
          className="max-h-48 self-start rounded-lg border-2 border-linie bg-white object-contain"
        />
      ) : null}
      <div className="flex gap-2">
        <button
          type="button"
          className="min-h-11 flex-1 rounded-lg border-2 border-akzent px-3 text-[14px] font-bold text-akzent"
          onClick={() => dateiRef.current?.click()}
        >
          {s.bild ? "Bild ändern" : "📷 Bild hinterlegen"}
        </button>
        {s.bild ? (
          <button
            type="button"
            className="min-h-11 rounded-lg border-2 border-linie px-3 text-[14px] font-bold text-fehler"
            onClick={() => setze({ bild: undefined })}
          >
            Bild entfernen
          </button>
        ) : null}
      </div>
      <input
        ref={dateiRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const datei = e.target.files?.[0];
          e.target.value = "";
          if (!datei) return;
          setBildFehler("");
          bildVerkleinern(datei)
            .then((bild) => setze({ bild }))
            .catch((err: unknown) => setBildFehler(String(err)));
        }}
      />
      {bildFehler ? <p className="text-[13px] text-fehler">{bildFehler}</p> : null}
      {text("hakenName", "Bezeichnung Haken", "z. B. Dachhaken Ziegel verstellbar")}
      <div className="grid grid-cols-3 gap-2">
        {zahl("hakenDruck", "Trag-fähigkeit Druck", "kN", 1.8)}
        {zahl("hakenSog", "Trag-fähigkeit Sog", "kN", 3)}
        {zahl("hakenSchub", "Trag-fähigkeit Schub", "kN", 0)}
      </div>
      <div className="grid grid-cols-3 gap-2">
        {zahl("schraubenJeHaken", "Schrauben je Haken", "", 2)}
      </div>
      <p className="text-[12px] text-dezent">
        Schub = Kraft parallel zur Dachfläche (hangabwärts). Mit Wert wird
        Druck + Schub gemeinsam nachgewiesen; 0 = nicht geprüft.
      </p>
      <div className="mt-1 text-[13px] font-bold uppercase text-dezent">Schiene</div>
      {text("schieneName", "Bezeichnung Schiene", "z. B. Montageschiene 40 mm")}
      <div className="grid grid-cols-2 gap-2">
        {zahl("schieneMoment", "Biegemoment M_Rd", "kNm", 0.9)}
        {zahl("schienenLaenge", "Lieferlänge", "m", 4.2)}
        {zahl("maxHakenabstand", "Max. Haken-abstand (System)", "m", 2)}
        {zahl("maxKragarm", "Max. Überstand am Ende", "m", 0.5)}
      </div>
      <Feld label="Notiz">
        <textarea
          className="min-h-16 w-full rounded-lg border-2 border-linie bg-flaeche px-3 py-2 text-[15px] focus:border-akzent focus:outline-none"
          value={s.notiz}
          placeholder="z. B. Quelle der Werte, Datenblatt-Stand, Lieferant"
          onChange={(e) => setze({ notiz: e.target.value })}
        />
      </Feld>
      <p className="text-[12px] text-dezent">
        Alle Tragfähigkeiten als <b>Bemessungswerte</b> (R_d, bereits durch
        den Sicherheitsbeiwert geteilt) aus Datenblatt oder Typenstatik des
        Herstellers eintragen. Gibt der Hersteller nur charakteristische
        Werte (R_k) an: durch 1,1 bis 1,5 teilen – je nach Angabe im
        Datenblatt.
      </p>
      <button
        type="button"
        className="min-h-11 self-start rounded-lg border-2 border-fehler px-3 text-[14px] font-bold text-fehler"
        onClick={() => {
          if (window.confirm(`Montagesystem „${s.name || "ohne Namen"}“ löschen? Projekte behalten ihre Kopie der Werte.`))
            void loescheSystem(s.id);
        }}
      >
        System löschen
      </button>
    </div>
  );
}

export default function Systeme() {
  const { systeme, projekte } = useAppZustand();
  const [offen, setOffen] = useState<string | null>(null);
  const [k2Schiene, setK2Schiene] = useState("sr50");
  const [k2Haken, setK2Haken] = useState("m-6x80");

  async function neu(beispiel: boolean) {
    const s = beispiel ? beispielSystem(neueId()) : leeresSystem(neueId());
    await speichereSystem(s);
    setOffen(s.id);
  }

  return (
    <div className="flex flex-col gap-3 lg:max-w-3xl">
      <p className="text-[14px] text-dezent">
        Hier die Daten der Montagesysteme hinterlegen. Im Projekt unter
        „Statik &amp; Lasten“ wählen Sie dann das System aus – die App
        rechnet daraus mit Schnee- und Windlast den zulässigen Hakenabstand
        je Dachbereich.
      </p>
      {systeme.length === 0 ? (
        <p className="rounded-lg bg-grund p-3 text-[14px] text-dezent">
          Noch kein Montagesystem angelegt.
        </p>
      ) : null}
      {systeme.map((s) => {
        const genutzt = projekte.filter((p) => p.statik.system?.id === s.id).length;
        return (
          <div key={s.id} className="rounded-xl border-2 border-linie bg-flaeche p-3">
            <button
              type="button"
              className="flex w-full items-center gap-3 text-left"
              aria-expanded={offen === s.id}
              onClick={() => setOffen(offen === s.id ? null : s.id)}
            >
              {s.bild ? (
                <img src={s.bild} alt="" className="h-14 w-14 flex-none rounded-lg border border-linie bg-white object-contain" />
              ) : null}
              <span className="min-w-0 flex-1">
              <div className="text-[16px] font-bold">
                {offen === s.id ? "▴ " : "▸ "}
                {[s.hersteller, s.name].filter(Boolean).join(" · ") || "Neues System"}
              </div>
              <div className="text-[13px] text-dezent">
                Haken {formatZahl(s.hakenDruck)} / {formatZahl(s.hakenSog)} kN · Schiene{" "}
                {formatZahl(s.schieneMoment)} kNm · max. {formatZahl(s.maxHakenabstand)} m
                {genutzt ? ` · in ${genutzt} Projekt${genutzt === 1 ? "" : "en"}` : ""}
              </div>
              </span>
            </button>
            {offen === s.id ? (
              <div className="mt-3 border-t-2 border-linie pt-3">
                <SystemFormular s={s} />
              </div>
            ) : null}
          </div>
        );
      })}
      <GrosserKnopf aufKlick={() => void neu(false)}>+ Neues Montagesystem</GrosserKnopf>
      <div className="mt-2 flex flex-col gap-2 rounded-xl border-2 border-akzent bg-flaeche p-3">
        <div className="text-[15px] font-bold">K2 Systems – Vorlage anlegen</div>
        <Feld label="Schiene">
          <select
            className={eingabeKlasse + " px-2 py-2 text-[16px] min-h-11"}
            value={k2Schiene}
            onChange={(e) => setK2Schiene(e.target.value)}
          >
            {K2_SCHIENEN.map((x) => (
              <option key={x.key} value={x.key}>{x.name}</option>
            ))}
          </select>
        </Feld>
        <Feld label="Dachhaken SingleHook 3S – Befestigung">
          <select
            className={eingabeKlasse + " px-2 py-2 text-[16px] min-h-11"}
            value={k2Haken}
            onChange={(e) => setK2Haken(e.target.value)}
          >
            {K2_HAKEN_VARIANTEN.map((x) => (
              <option key={x.key} value={x.key}>{x.text}</option>
            ))}
          </select>
        </Feld>
        {(() => {
          const v = k2System(k2Schiene, k2Haken);
          const vorhanden = systeme.some((s) => s.hersteller === v.hersteller && s.name === v.name);
          return (
            <>
              <p className="text-[13px] text-dezent">
                Tragfähigkeit je Haken (Bemessung): Druck {formatZahl(v.hakenDruck)} · Sog{" "}
                {formatZahl(v.hakenSog)} · Schub {formatZahl(v.hakenSchub ?? 0)} kN · Schiene{" "}
                {formatZahl(v.schieneMoment)} kNm
              </p>
              <GrosserKnopf
                deaktiviert={vorhanden}
                aufKlick={() => {
                  const s = { ...v, id: neueId() };
                  void speichereSystem(s).then(() => setOffen(s.id));
                }}
              >
                {vorhanden ? "✓ Schon angelegt" : "+ Anlegen"}
              </GrosserKnopf>
            </>
          );
        })()}
        <p className="text-[12px] text-dezent">
          Quelle: ETA-16/0709 vom 09.04.2025 (Tabelle B.1). Für SingleHook 4S,
          3S Light, 3S Long, 1.1 und Vario liegen keine Tragfähigkeiten vor –
          diese bei Bedarf als eigenes System mit Werten aus K2 Base anlegen.
        </p>
      </div>
      <GrosserKnopf art="sekundaer" aufKlick={() => void neu(true)}>
        + Beispielsystem (zum Ausprobieren)
      </GrosserKnopf>
      <p className="text-[12px] text-dezent">
        Die Werte des Beispielsystems sind nur Platzhalter – vor dem Einsatz
        auf der Baustelle durch die Herstellerangaben ersetzen.
      </p>
    </div>
  );
}
