import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useVigie } from "../state";

export function CamouflagePage() {
  const { settings } = useVigie();
  const navigate = useNavigate();
  const timer = useRef(0);
  function holdStart() {
    timer.current = window.setTimeout(() => navigate("/"), 1600);
  }
  function holdEnd() {
    window.clearTimeout(timer.current);
  }
  return settings.camouflage === "weather" ? <Weather onHoldStart={holdStart} onHoldEnd={holdEnd} /> : <Calculator onHoldStart={holdStart} onHoldEnd={holdEnd} />;
}

function Calculator({ onHoldStart, onHoldEnd }: { onHoldStart: () => void; onHoldEnd: () => void }) {
  const [value, setValue] = useState("0");
  const [acc, setAcc] = useState<number | null>(null);
  const [op, setOp] = useState<string | null>(null);
  const [fresh, setFresh] = useState(true);

  function digit(d: string) {
    setValue((current) => (fresh || current === "0" ? d : current + d).slice(0, 12));
    setFresh(false);
  }
  function apply(nextOp: string) {
    const number = Number(value);
    if (acc == null || !op) setAcc(number);
    else {
      const result = compute(acc, number, op);
      setAcc(result);
      setValue(String(result));
    }
    setOp(nextOp);
    setFresh(true);
  }
  return (
    <main className="calc" data-testid="camouflage-screen">
      <p onPointerDown={onHoldStart} onPointerUp={onHoldEnd} onPointerLeave={onHoldEnd} style={{ marginTop: 0 }}>Calcul</p>
      <div className="screen">{value}</div>
      <div className="keys">
        {["C", "±", "%", "÷", "7", "8", "9", "×", "4", "5", "6", "−", "1", "2", "3", "+", "0", ",", "="].map((key) => (
          <button key={key} type="button" className={"÷×−+= ".includes(key) ? "op" : ""} style={key === "0" ? { gridColumn: "span 2" } : undefined} onClick={() => {
            if (key === "C") { setValue("0"); setAcc(null); setOp(null); setFresh(true); }
            else if (key === ",") setValue((current) => current.includes(".") ? current : `${current}.`);
            else if (key === "±") setValue((current) => String(Number(current) * -1));
            else if (key === "%") setValue((current) => String(Number(current) / 100));
            else if ("÷×−+".includes(key)) apply(key);
            else if (key === "=") { apply("="); setOp(null); }
            else digit(key);
          }}>{key}</button>
        ))}
      </div>
    </main>
  );
}

function compute(a: number, b: number, op: string) {
  if (op === "+") return a + b;
  if (op === "−") return a - b;
  if (op === "×") return a * b;
  if (op === "÷") return b === 0 ? 0 : a / b;
  return b;
}

function Weather({ onHoldStart, onHoldEnd }: { onHoldStart: () => void; onHoldEnd: () => void }) {
  return (
    <main className="weather" data-testid="camouflage-screen">
      <p>Maintenant</p>
      <h1 onPointerDown={onHoldStart} onPointerUp={onHoldEnd} onPointerLeave={onHoldEnd}>Paris</h1>
      <p style={{ fontSize: "4rem", margin: 0 }}>11°</p>
      <p>Couvert · vent 14 km/h</p>
      <p>Dernières données disponibles hors ligne.</p>
    </main>
  );
}
