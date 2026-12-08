/*! Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */
import { useEffect, useRef, useState } from "react";
import { AlertCircle, Check, FileImage, RefreshCw, Upload } from "lucide-react";
import { createWorker, type Worker } from "tesseract.js";
import "@/styles/workspace.css";

export type PrescriptionReviewProps = {
  onConfirmed: (lines: string[]) => void;
};

function cleanLines(text: string) {
  return text
    .split(/\r?\n/)
    .map(line => line.replace(/\s+/g, " ").trim())
    .filter(Boolean);
}

/**
 * Browser-only OCR review. It never calls a server OCR process or saves a
 * medicine; the parent decides what to do with the confirmed lines.
 */
export default function PrescriptionReview({ onConfirmed }: PrescriptionReviewProps) {
  const workerRef = useRef<Worker | null>(null);
  const fileRef = useRef<File | null>(null);
  const [lines, setLines] = useState<string[]>([]);
  const [editorText, setEditorText] = useState("");
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState<"idle" | "reading" | "ready" | "failed">("idle");
  const [error, setError] = useState("");
  const [confirmed, setConfirmed] = useState(false);

  useEffect(() => () => {
    void workerRef.current?.terminate();
    workerRef.current = null;
  }, []);

  const runOcr = async (file: File) => {
    fileRef.current = file;
    setStatus("reading");
    setProgress(0);
    setError("");
    setConfirmed(false);
    setLines([]);
    setEditorText("");
    try {
      if (workerRef.current) await workerRef.current.terminate();
      // The trained data is fetched by Tesseract in the browser on first use.
      // Keeping this explicit makes language coverage deterministic.
      const worker = await createWorker("eng+kan+hin", 1, {
        logger: message => {
          if (typeof message.progress === "number") setProgress(Math.round(message.progress * 100));
        },
      });
      workerRef.current = worker;
      const result = await worker.recognize(file);
      const nextLines = cleanLines(result.data.text);
      if (!nextLines.length) throw new Error("No readable prescription lines were found.");
      setLines(nextLines);
      setEditorText(nextLines.join("\n"));
      setStatus("ready");
      setProgress(100);
    } catch (ocrError) {
      setStatus("failed");
      setError(ocrError instanceof Error ? ocrError.message : "OCR could not read this file.");
    } finally {
      if (workerRef.current) {
        await workerRef.current.terminate().catch(() => undefined);
        workerRef.current = null;
      }
    }
  };

  const selectFile = (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setStatus("failed");
      setError("Choose a clear image file (JPG, PNG, WEBP or HEIC). PDF review is not available here.");
      return;
    }
    void runOcr(file);
  };

  const reviewLines = cleanLines(editorText);
  const confirmLines = () => {
    if (!reviewLines.length) {
      setError("Add at least one readable line before confirming.");
      return;
    }
    setLines(reviewLines);
    setConfirmed(true);
    setError("");
    onConfirmed(reviewLines);
  };

  return (
    <section className="ws-card" aria-labelledby="prescription-review-title">
      <div className="ws-card-head">
        <div><div className="ws-eyebrow">Local browser review</div><h2 id="prescription-review-title">Read a prescription</h2><p>OCR suggests lines only. Review them carefully; nothing is saved automatically.</p></div>
        <FileImage size={24} aria-hidden="true" />
      </div>
      <div className="ws-actions">
        <label className="ws-button ws-button-secondary" htmlFor="prescription-image"><Upload size={17} aria-hidden="true" />Choose prescription image</label>
        <input id="prescription-image" style={{ position: "absolute", width: 1, height: 1, opacity: 0 }} type="file" accept="image/*" onChange={event => selectFile(event.target.files?.[0])} />
        {fileRef.current && status === "failed" ? <button className="ws-button ws-button-secondary" type="button" onClick={() => fileRef.current && void runOcr(fileRef.current)}><RefreshCw size={17} aria-hidden="true" />Retry OCR</button> : null}
      </div>
      {status === "reading" ? <div className="ws-notice" role="status" aria-live="polite"><RefreshCw size={18} aria-hidden="true" /><p>Reading locally… {progress}% . The first run may download language models.</p></div> : null}
      {status === "failed" ? <div className="ws-error" role="alert"><AlertCircle size={20} aria-hidden="true" /><p>{error || "OCR could not read this file."}</p><small>You can retry or type readable lines below. Typed lines remain unconfirmed until you choose “Use these lines”.</small></div> : null}
      {status === "ready" || status === "failed" ? <div className="ws-form" style={{ marginTop: 16 }}>
        <div className="ws-field"><label htmlFor="prescription-lines">Reviewable lines</label><textarea id="prescription-lines" className="ws-textarea" value={editorText} onChange={event => { setEditorText(event.target.value); setConfirmed(false); }} placeholder="One prescription line per row" /><small>{confirmed ? "Confirmed for handoff to the medicine form." : "Unconfirmed draft. Check names, strengths and instructions before handoff."}</small></div>
        <div className="ws-actions"><button className="ws-button ws-button-primary" type="button" onClick={confirmLines} disabled={!reviewLines.length}><Check size={17} aria-hidden="true" />Use these lines</button></div>
      </div> : null}
      {lines.length && !editorText ? <p className="ws-eyebrow">{lines.length} lines detected</p> : null}
    </section>
  );
}
