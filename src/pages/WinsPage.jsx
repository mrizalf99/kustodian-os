import { Plus, Trophy } from "lucide-react";
import { useState } from "react";
import { useApp } from "../context/AppContext";

export function WinsPage() {
  const { data, addWin, getStage } = useApp();
  const [win, setWin] = useState("");
  const stage = getStage(data.totalVotes);
  const pct = Math.min(100, Math.round((data.totalVotes / stage.next) * 100));

  return (
    <div>
      <h1 style={{ marginBottom: 14 }}>Kemenangan & Level Identitas</h1>
      <div className="card" style={{ marginBottom: 16 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
          <div>
            <span className="badge badge-green">Progress Pertumbuhan</span>
            <h2 style={{ marginTop: 6 }}>{stage.name}</h2>
            <p className="muted">{stage.desc}</p>
          </div>
          <div style={{ fontSize: "2rem", fontWeight: 800 }}>{data.totalVotes}</div>
        </div>
        <div style={{ height: 10, background: "var(--bg)", borderRadius: 99, overflow: "hidden", marginTop: 12 }}>
          <div style={{ width: `${pct}%`, height: "100%", background: "var(--green)" }} />
        </div>
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <h3 style={{ marginBottom: 8 }}>Catat Kemenangan Kecil (Emphasize the Wins)</h3>
        <div style={{ display: "flex", gap: 8 }}>
          <input className="input" placeholder="Apa kemajuan kecil yang berhasil Anda lakukan?" value={win} onChange={(e) => setWin(e.target.value)} />
          <button
            className="btn"
            onClick={() => {
              if (win.trim()) {
                addWin(win.trim());
                setWin("");
              }
            }}
          >
            <Plus size={16} />
          </button>
        </div>
      </div>

      <div className="grid-cards">
        {data.wins.map((w) => (
          <div className="card" key={w.id}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
              <Trophy size={16} color="#f59e0b" />
              <span className="muted" style={{ fontSize: "0.75rem" }}>
                {w.date}
              </span>
            </div>
            <div>{w.text}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
