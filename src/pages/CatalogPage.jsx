import { Plus, Search } from "lucide-react";
import { useState } from "react";
import { HabitCard } from "../components/HabitCard";
import { useApp } from "../context/AppContext";

export function CatalogPage({ onOpenHabit }) {
  const { data, addHabit } = useApp();
  const [query, setQuery] = useState("");
  const [cat, setCat] = useState("Semua");
  const [form, setForm] = useState({
    title: "",
    mini: "",
    category: "Kesehatan",
    identity: "",
    frontDoor: "",
    funPivot: "",
    trigger: "",
  });

  const categories = ["Semua", "Kesehatan", "Karya", "Pikiran", "Finansial", "Sosial"];
  const filtered = data.habits.filter((h) => {
    const matchCat = cat === "Semua" || h.category === cat;
    const matchQ = h.title.toLowerCase().includes(query.toLowerCase()) || h.identity.toLowerCase().includes(query.toLowerCase());
    return matchCat && matchQ;
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    addHabit({
      ...form,
      mini: form.mini || "Versi 2 menit",
      identity: form.identity || "Konsisten",
      funPivot: form.funPivot || "Cari versi paling seru",
    });
    setForm({ title: "", mini: "", category: "Kesehatan", identity: "", frontDoor: "", funPivot: "", trigger: "" });
  };

  return (
    <div>
      <h1 style={{ marginBottom: 14 }}>Pustaka Kebiasaan</h1>

      <div className="card" style={{ marginBottom: 18 }}>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 12 }}>
          <div style={{ position: "relative", flex: 1, minWidth: 200 }}>
            <Search size={16} style={{ position: "absolute", left: 12, top: 12, color: "var(--muted)" }} />
            <input className="input" style={{ paddingLeft: 36 }} placeholder="Cari kebiasaan atau identitas..." value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>
          <select className="select" style={{ width: 170 }} value={cat} onChange={(e) => setCat(e.target.value)}>
            {categories.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </div>

        <form onSubmit={handleSubmit} style={{ display: "grid", gap: 10 }}>
          <div className="muted" style={{ fontWeight: 700 }}>
            + Tambah Kebiasaan Baru ke Sistem
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 8 }}>
            <input className="input" placeholder="Tugas normal" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
            <input className="input" placeholder="Versi mini 2–5 menit" value={form.mini} onChange={(e) => setForm({ ...form, mini: e.target.value })} />
            <input className="input" placeholder="Identitas (mis: Penulis)" value={form.identity} onChange={(e) => setForm({ ...form, identity: e.target.value })} />
            <select className="select" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
              {categories
                .filter((c) => c !== "Semua")
                .map((c) => (
                  <option key={c}>{c}</option>
                ))}
            </select>
          </div>
          <input className="input" placeholder="Fun pivot (cara agar terasa menyenangkan)" value={form.funPivot} onChange={(e) => setForm({ ...form, funPivot: e.target.value })} />
          <input className="input" placeholder="Pintu depan / Front Door (aksi 2 menit)" value={form.frontDoor} onChange={(e) => setForm({ ...form, frontDoor: e.target.value })} />
          <button className="btn" type="submit">
            <Plus size={16} /> Simpan ke Pustaka
          </button>
        </form>
      </div>

      <div className="grid-cards">
        {filtered.map((h) => (
          <HabitCard key={h.id} habit={h} onOpen={onOpenHabit} />
        ))}
      </div>
    </div>
  );
}
