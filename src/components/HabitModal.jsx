import { Trash2, X } from "lucide-react";
import { useApp } from "../context/AppContext";

export function HabitModal({ habit, onClose }) {
  const { deleteHabit } = useApp();
  if (!habit) return null;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
          <span className="badge">{habit.category}</span>
          <button className="btn btn-dark btn-sm" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <h2 style={{ marginBottom: 6 }}>{habit.title}</h2>
        <p className="muted" style={{ marginBottom: 16 }}>
          Suara Identitas terkumpul: <b>{habit.votes}</b> ({habit.identity})
        </p>

        <div className="card" style={{ marginBottom: 10 }}>
          <div className="muted" style={{ fontWeight: 700, marginBottom: 4 }}>
            Versi Hari Berat / 2-Minute Rule
          </div>
          <div>{habit.mini}</div>
        </div>
        <div className="card" style={{ marginBottom: 10 }}>
          <div className="muted" style={{ fontWeight: 700, marginBottom: 4 }}>
            Pintu Depan (Front Door)
          </div>
          <div>{habit.frontDoor || "Mulai dari langkah fisik terkecil selama 2 menit."}</div>
        </div>
        <div className="card" style={{ marginBottom: 10 }}>
          <div className="muted" style={{ fontWeight: 700, marginBottom: 4 }}>
            Fun Pivot (Grit is Fit)
          </div>
          <div>{habit.funPivot}</div>
        </div>
        <div className="card" style={{ marginBottom: 16 }}>
          <div className="muted" style={{ fontWeight: 700, marginBottom: 4 }}>
            Pemicu / Jadwal
          </div>
          <div>{habit.trigger || "Belum diatur"}</div>
        </div>

        <button
          className="btn btn-dark"
          style={{ width: "100%", color: "#fda4af" }}
          onClick={() => {
            deleteHabit(habit.id);
            onClose();
          }}
        >
          <Trash2 size={15} /> Hapus Kebiasaan Ini
        </button>
      </div>
    </div>
  );
}
