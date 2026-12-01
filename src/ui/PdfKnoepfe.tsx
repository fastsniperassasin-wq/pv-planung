import { useState } from "react";
import type { Projekt } from "../model/types";

/** „PDF teilen“ und „PDF speichern“ für den kompakten Anlagenplan. */
export default function PdfKnoepfe(props: { p: Projekt }) {
  const [laeuft, setLaeuft] = useState<"teilen" | "speichern" | null>(null);
  const [meldung, setMeldung] = useState("");

  async function los(art: "teilen" | "speichern") {
    setLaeuft(art);
    setMeldung("");
    try {
      const pdf = await import("../pdf/planPdf");
      const datei = await pdf.erzeugePlanPdf(props.p);
      if (art === "teilen") {
        const geteilt = await pdf.teilePdf(datei);
        if (!geteilt) {
          pdf.speicherePdf(datei);
          setMeldung("Teilen geht auf diesem Gerät nicht – PDF wurde gespeichert.");
        }
      } else {
        pdf.speicherePdf(datei);
        setMeldung(`Gespeichert: ${datei.name}`);
      }
    } catch (e) {
      setMeldung(`PDF konnte nicht erstellt werden: ${(e as Error).message}`);
    } finally {
      setLaeuft(null);
    }
  }

  const knopf =
    "min-h-12 rounded-lg px-3 text-[16px] font-bold disabled:opacity-50 ";
  return (
    <div className="flex flex-col gap-2">
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          className={knopf + "bg-akzent text-white"}
          disabled={laeuft !== null}
          onClick={() => void los("teilen")}
        >
          {laeuft === "teilen" ? "Erstelle …" : "PDF teilen"}
        </button>
        <button
          type="button"
          className={knopf + "border-2 border-akzent bg-flaeche text-akzent"}
          disabled={laeuft !== null}
          onClick={() => void los("speichern")}
        >
          {laeuft === "speichern" ? "Erstelle …" : "PDF speichern"}
        </button>
      </div>
      {meldung ? <p className="text-[13px] text-dezent">{meldung}</p> : null}
    </div>
  );
}
