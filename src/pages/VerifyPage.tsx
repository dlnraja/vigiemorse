import { useEffect, useRef, useState } from "react";
import type { Verification } from "../shared/demoData";
import { deviceId, useVigie } from "../state";

export function VerifyPage() {
  const { backend, here, settings } = useVigie();
  const [step, setStep] = useState(0);
  const [name, setName] = useState(settings.displayName);
  const [phone, setPhone] = useState(settings.phone);
  const [selfie, setSelfie] = useState<"camera" | "simulation">("simulation");
  const [documentKind, setDocumentKind] = useState<"fichier" | "simulation">("simulation");
  const [records, setRecords] = useState<Verification[]>([]);
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (!backend) return;
    void backend.verifications(deviceId()).then(setRecords);
  }, [backend]);

  async function camera() {
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" } });
    if (videoRef.current) videoRef.current.srcObject = stream;
    setSelfie("camera");
  }

  async function submit() {
    if (!backend) return;
    const record = await backend.submitVerification({ deviceId: deviceId(), legalName: name, phone, selfie, document: documentKind, lat: here.lat, lng: here.lng });
    setRecords((current) => [...current, record]);
    setStep(3);
  }

  return (
    <main className="page">
      <p className="kicker">Identité</p>
      <h2>Vérification</h2>
      <p className="lede">Selfie en direct ou simulation, puis pièce d'identité. Les statuts possibles : en attente, vérifié, signalé, banni.</p>
      {step === 0 && (
        <div className="stack">
          <label className="field"><span>Nom</span><input value={name} onChange={(event) => setName(event.target.value)} /></label>
          <label className="field"><span>Téléphone</span><input value={phone} onChange={(event) => setPhone(event.target.value)} /></label>
          <button type="button" className="btn-brass" onClick={() => setStep(1)}>Continuer</button>
        </div>
      )}
      {step === 1 && (
        <div className="stack">
          <video ref={videoRef} autoPlay playsInline muted style={{ width: "100%", borderRadius: "1rem", background: "#000" }} />
          <button type="button" className="btn-brass" onClick={() => void camera().catch(() => setSelfie("simulation"))}>Prendre un selfie</button>
          <button type="button" className="btn-ghost" onClick={() => { setSelfie("simulation"); setStep(2); }}>Simuler le selfie</button>
          {selfie === "camera" && <button type="button" className="btn-safe" onClick={() => setStep(2)}>Selfie conservé sur l'appareil</button>}
        </div>
      )}
      {step === 2 && (
        <div className="stack">
          <label className="field"><span>Pièce d'identité</span><input type="file" accept="image/*" onChange={() => setDocumentKind("fichier")} /></label>
          <button type="button" className="btn-ghost" onClick={() => setDocumentKind("simulation")}>Simuler le document</button>
          <button type="button" className="btn-brass" onClick={() => void submit()}>Envoyer le dossier</button>
        </div>
      )}
      {records.map((record) => (
        <article key={record.id} className="card">
          <div className="spread"><strong>{record.legalName}</strong><span className="pill">{label(record.status)}</span></div>
          <p className="lede">Selfie {record.selfie} · document {record.document}</p>
          <div className="grid-2">
            {(["verified", "reported", "banned", "pending"] as const).map((status) => (
              <button key={status} type="button" className="btn-ghost btn-tiny" onClick={() => void backend?.setVerificationStatus(record.id, status).then(() => backend.verifications(deviceId()).then(setRecords))}>{label(status)}</button>
            ))}
          </div>
        </article>
      ))}
    </main>
  );
}

function label(status: Verification["status"]) {
  if (status === "verified") return "Vérifié";
  if (status === "reported") return "Signalé";
  if (status === "banned") return "Banni";
  return "En attente";
}
