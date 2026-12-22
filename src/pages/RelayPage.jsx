import { Pause, Play, RotateCcw } from "lucide-react";
import { useEffect, useState } from "react";
import { useApp } from "../context/AppContext";

export function RelayPage() {
  const { data, setData } = useApp();
  const [sec, setSec] = useState(300);
  const [run, setRun] = useState(false);

  useEffect(() => {
    if (!run) return;
    const t = setInterval(() => {
      setSec((s) => (s <= 1 ? (setRun(false), 0) : s - 1));
    }, 1000);
    return () => clearInterval(t);
  }, [run]);

  const fmt = (s) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;

  return (
    <div>
      <h1 style={{ marginBottom: 14 }}>Estafet Kustodian (Mode 5 Menit)</h1>
      <div className="card" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 16, marginBottom: 16 }}>
        <div>
          <span className="badge badge-amber">Timer Ketidaknyamanan Awal</span>
          <div style={{ fontSize: "3rem", fontWeight: 800, fontVariantNumeric: "tabular-nums", marginTop: 6 }}>{fmt(sec)}</div>
          <p className="muted">Tahan 5 menit pertama ketidaknyamanan—setelah itu otak akan mulai mengikuti.</p>
        </div>
        <div style={{ display: "flex", gap: 10 }}>
          <button className="btn" onClick={() => setRun(!run)}>
            {run ? (
              <>
                <Pause size={16} /> Jeda
              </>
            ) : (
              <>
                <Play size={16} /> Mulai
              </>
            )}
          </button>
          <button
            className="btn btn-dark"
            onClick={() => {
              setRun(false);
              setSec(300);
            }}
          >
            <RotateCcw size={16} /> Reset
          </button>
        </div>
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <h3 style={{ marginBottom: 6 }}>Catatan Estafet untuk "Diri Besok"</h3>
        <p className="muted" style={{ marginBottom: 10 }}>
          Anda adalah kustodian hari ini. Jangan mewariskan kekacauan ke pemain berikutnya besok pagi.
        </p>
        <textarea className="textarea" rows={4} value={data.relayNote} onChange={(e) => setData({ ...data, relayNote: e.target.value })} />
      </div>

      <div className="card">
        <h3 style={{ marginBottom: 6 }}>Apa yang Saya Latih Hari Ini?</h3>
        <p className="muted" style={{ marginBottom: 10 }}>
          Setiap pengulangan melatih otak Anda. Pastikan Anda melatih hal yang benar.
        </p>
        <input className="input" value={data.practiceLog} onChange={(e) => setData({ ...data, practiceLog: e.target.value })} />
      </div>
    </div>
  );
}
