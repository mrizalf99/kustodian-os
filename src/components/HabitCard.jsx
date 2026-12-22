import { Check, Info, Sparkles } from "lucide-react";
import { useApp } from "../context/AppContext";

export function HabitCard({ habit, onOpen }) {
  const { data, toggleHabit } = useApp();
  const isLow = data.energy === "low";
  const displayTitle = isLow ? habit.mini : habit.title;

  return (
    <div className={`habit-card ${habit.done ? "done" : ""}`}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <span className={`badge ${isLow ? "badge-amber" : ""}`}>{isLow ? "Versi Mini" : habit.category}</span>
        <span className="muted" style={{ fontSize: "0.75rem" }}>
          {habit.votes} Votes
        </span>
      </div>

      <div>
        <h3 style={{ fontSize: "1rem", fontWeight: 700, textDecoration: habit.done ? "line-through" : "none" }}>{displayTitle}</h3>
        <p className="muted" style={{ marginTop: 4 }}>
          Identitas: {habit.identity}
        </p>
      </div>

      <p className="muted" style={{ fontSize: "0.76rem" }}>
        <Sparkles size={12} style={{ marginRight: 4, verticalAlign: "middle" }} />
        {habit.funPivot}
      </p>

      <div style={{ display: "flex", gap: 8, marginTop: "auto" }}>
        <button className={`btn btn-sm ${habit.done ? "btn-green" : ""}`} style={{ flex: 1 }} onClick={() => toggleHabit(habit.id)}>
          <Check size={14} /> {habit.done ? "Selesai" : "Check-in"}
        </button>
        <button className="btn btn-dark btn-sm" onClick={() => onOpen(habit)}>
          <Info size={14} /> Detail
        </button>
      </div>
    </div>
  );
}
