import { CheckSquare, Plus, Square } from "lucide-react";
import { useState } from "react";
import { useApp } from "../context/AppContext";

export function EnvironmentPage() {
  const { data, toggleEnv, addEnv } = useApp();
  const [text, setText] = useState("");

  return (
    <div>
      <h1 style={{ marginBottom: 14 }}>Desain Lingkungan & Friksi</h1>
      <div className="card" style={{ marginBottom: 16 }}>
        <p className="muted" style={{ marginBottom: 12 }}>
          Lingkungan fisik dan sosial bekerja seperti gravitasi. Tambah sedikit friksi (misalnya 30 detik menjauhkan HP) untuk kebiasaan buruk, dan permudah jalan untuk kebiasaan baik.
        </p>
        <div style={{ display: "flex", gap: 8 }}>
          <input className="input" placeholder="Tambah aturan lingkungan / friksi baru..." value={text} onChange={(e) => setText(e.target.value)} />
          <button
            className="btn"
            onClick={() => {
              if (text.trim()) {
                addEnv(text.trim());
                setText("");
              }
            }}
          >
            <Plus size={16} />
          </button>
        </div>
      </div>

      <div className="card">
        {data.envAudits.map((e) => (
          <div
            key={e.id}
            onClick={() => toggleEnv(e.id)}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 12,
              padding: "12px 0",
              borderBottom: "1px solid var(--border)",
              cursor: "pointer",
            }}
          >
            {e.checked ? <CheckSquare size={20} color="#10b981" /> : <Square size={20} color="#64748b" />}
            <span style={{ textDecoration: e.checked ? "line-through" : "none", color: e.checked ? "var(--muted)" : "#fff" }}>{e.text}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
