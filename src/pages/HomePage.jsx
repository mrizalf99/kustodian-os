import { Compass, RefreshCw } from "lucide-react";
import { HabitCard } from "../components/HabitCard";
import { useApp } from "../context/AppContext";

export function HomePage({ onOpenHabit }) {
  const { data, setData, resetDay, getStage } = useApp();
  const stage = getStage(data.totalVotes);
  const doneCount = data.habits.filter((h) => h.done).length;

  return (
    <div>
      <section className="hero">
        <div>
          <span className="badge badge-green">Tahap: {stage.name}</span>
          <h1>Sistem Harian Anda</h1>
          <p>
            <Compass size={14} style={{ marginRight: 6, verticalAlign: "middle" }} />
            Visi 10 Tahun: {data.vision10y}
          </p>
          <div className="energy-pills" style={{ marginTop: 16 }}>
            {[
              ["peak", "Energi Peak"],
              ["normal", "Normal"],
              ["low", "Low / Darurat 5 Menit"],
            ].map(([k, label]) => (
              <button key={k} className={`pill-btn ${data.energy === k ? "active" : ""}`} onClick={() => setData({ ...data, energy: k })}>
                {label}
              </button>
            ))}
          </div>
        </div>
        <button className="btn btn-dark" onClick={resetDay}>
          <RefreshCw size={15} /> Reset Centang Hari Baru
        </button>
      </section>

      <div className="stats-grid">
        <div className="card">
          <div className="muted">Selesai Hari Ini</div>
          <div className="stat-val">
            {doneCount}/{data.habits.length}
          </div>
        </div>
        <div className="card">
          <div className="muted">Total Identity Votes</div>
          <div className="stat-val">{data.totalVotes}</div>
        </div>
        <div className="card">
          <div className="muted">Mode Aktif</div>
          <div className="stat-val" style={{ textTransform: "uppercase", fontSize: "1.2rem" }}>
            {data.energy}
          </div>
        </div>
      </div>

      <div className="section-head">
        <h2>Prioritas Hari Ini</h2>
        <span className="muted">Geser ke samping →</span>
      </div>
      <div className="row-scroll">
        {data.habits.map((h) => (
          <HabitCard key={h.id} habit={h} onOpen={onOpenHabit} />
        ))}
      </div>

      <div className="section-head">
        <h2>Fokus Bangkit Cepat (Tanpa Angka Nol)</h2>
      </div>
      <div className="card">
        <p className="muted">
          Jika hari ini terasa berat, aktifkan <b>Low / Darurat 5 Menit</b>. Kurangi cakupannya, tetapi tetap pertahankan jadwalnya agar arah (trajectory) Anda tetap naik.
        </p>
      </div>
    </div>
  );
}
