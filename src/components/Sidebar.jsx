import { Grid, Home, ShieldCheck, Timer, Trophy } from "lucide-react";

const ITEMS = [
  { id: "home", label: "Beranda", icon: Home },
  { id: "catalog", label: "Pustaka Kebiasaan", icon: Grid },
  { id: "relay", label: "Estafet Kustodian", icon: Timer },
  { id: "env", label: "Lingkungan & Friksi", icon: ShieldCheck },
  { id: "wins", label: "Kemenangan & Level", icon: Trophy },
];

export function Sidebar({ page, setPage }) {
  return (
    <aside className="sidebar">
      <div className="logo">
        KUSTODIAN<span>OS</span>
      </div>
      {ITEMS.map(({ id, label, icon: Icon }) => (
        <button key={id} className={`nav-item ${page === id ? "active" : ""}`} onClick={() => setPage(id)}>
          <Icon size={18} /> {label}
        </button>
      ))}
    </aside>
  );
}

export function BottomNav({ page, setPage }) {
  return (
    <nav className="bottom-nav">
      {ITEMS.map(({ id, label, icon: Icon }) => (
        <button key={id} className={`bnav-btn ${page === id ? "active" : ""}`} onClick={() => setPage(id)}>
          <Icon size={19} />
          <span>{label.split(" ")[0]}</span>
        </button>
      ))}
    </nav>
  );
}
