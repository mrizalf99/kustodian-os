import { createContext, useContext, useEffect, useState } from "react";
import { SEED_DATA } from "../data/seedData";

const AppContext = createContext();

export function AppProvider({ children }) {
  const [data, setData] = useState(() => {
    const saved = localStorage.getItem("kustodian_os_v1");
    return saved ? JSON.parse(saved) : SEED_DATA;
  });

  useEffect(() => {
    localStorage.setItem("kustodian_os_v1", JSON.stringify(data));
  }, [data]);

  const toggleHabit = (id) => {
    setData((prev) => {
      let delta = 0;
      const habits = prev.habits.map((h) => {
        if (h.id !== id) return h;
        const next = !h.done;
        delta = next ? 1 : -1;
        return { ...h, done: next, votes: Math.max(0, h.votes + delta) };
      });
      return { ...prev, habits, totalVotes: Math.max(0, prev.totalVotes + delta) };
    });
  };

  const addHabit = (habit) => {
    setData((prev) => ({
      ...prev,
      habits: [{ ...habit, id: "h" + Date.now(), votes: 0, done: false }, ...prev.habits],
    }));
  };

  const deleteHabit = (id) => {
    setData((prev) => ({ ...prev, habits: prev.habits.filter((h) => h.id !== id) }));
  };

  const resetDay = () => {
    setData((prev) => ({ ...prev, habits: prev.habits.map((h) => ({ ...h, done: false })) }));
  };

  const toggleEnv = (id) => {
    setData((prev) => ({
      ...prev,
      envAudits: prev.envAudits.map((e) => (e.id === id ? { ...e, checked: !e.checked } : e)),
    }));
  };

  const addEnv = (text) => {
    setData((prev) => ({
      ...prev,
      envAudits: [...prev.envAudits, { id: "e" + Date.now(), text, checked: false }],
    }));
  };

  const addWin = (text) => {
    setData((prev) => ({
      ...prev,
      wins: [{ id: "w" + Date.now(), text, date: new Date().toLocaleDateString("id-ID") }, ...prev.wins],
    }));
  };

  const getStage = (v) => {
    if (v >= 25) return { name: "Oak (Kokoh)", next: 50, desc: "Akar identitas sudah kuat dan tahan cuaca buruk." };
    if (v >= 10) return { name: "Sapling (Tumbuh)", next: 25, desc: "Konsistensi harian mulai menumbuhkan momentum." };
    return { name: "Acorn (Benih)", next: 10, desc: "Tahap awal membangun bukti tindakan kecil." };
  };

  return <AppContext.Provider value={{ data, setData, toggleHabit, addHabit, deleteHabit, resetDay, toggleEnv, addEnv, addWin, getStage }}>{children}</AppContext.Provider>;
}

export const useApp = () => useContext(AppContext);
