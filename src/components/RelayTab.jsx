import { useEffect, useMemo, useState } from "react";
import { supabase } from "../api/supabaseClient";

const MODE_META = {
  peak: { label: "Peak", color: "#22c55e", text: "#86efac", soft: "rgba(34,197,94,0.18)", textOnSolid: "#052e16", glow: "0 0 12px rgba(34,197,94,0.65)", weight: 3 },
  normal: { label: "Medium", color: "#f97316", text: "#fdba74", soft: "rgba(249,115,22,0.18)", textOnSolid: "#431407", glow: "0 0 12px rgba(249,115,22,0.65)", weight: 2 },
  low: { label: "Less", color: "#ef4444", text: "#fca5a5", soft: "rgba(239,68,68,0.18)", textOnSolid: "#450a0a", glow: "0 0 12px rgba(239,68,68,0.65)", weight: 1 },
};

const DAY_HEADERS = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
const DAY_NAMES_ID = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const MONTHS_FULL = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];

function getLocalDateStr(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toLocaleDateString("en-CA");
}

function addDaysStr(baseDateStr, offsetDays) {
  const [y, m, d] = baseDateStr.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + offsetDays);
  return dt.toLocaleDateString("en-CA");
}

function formatShortDateId(dateStr) {
  if (!dateStr) return "-";
  const [, m, d] = dateStr.split("-");
  return `${Number(d)} ${MONTHS_SHORT[Number(m) - 1]}`;
}

function formatFullDateId(dateStr) {
  if (!dateStr) return "-";
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  return `${DAY_NAMES_ID[dt.getDay()]}, ${Number(d)} ${MONTHS_FULL[m - 1]} ${y}`;
}

function countByMode(logs = []) {
  return logs.reduce(
    (acc, item) => {
      if (item.mode === "peak") acc.peak += 1;
      else if (item.mode === "low") acc.low += 1;
      else acc.normal += 1;
      return acc;
    },
    { peak: 0, normal: 0, low: 0 },
  );
}

function calcKustodianScore(logs = []) {
  const c = countByMode(logs);
  const score = c.peak * 3 + c.normal * 2 + c.low * 1;
  return { ...c, total: logs.length, score };
}

function pickDailyVariant(arr, seedStr) {
  let hash = 0;
  for (let i = 0; i < seedStr.length; i++) {
    hash = (hash * 31 + seedStr.charCodeAt(i)) % arr.length;
  }
  return arr[Math.abs(hash) % arr.length];
}

function buildLetterParagraphs(dateStr, dayLogs, customNote) {
  const stats = calcKustodianScore(dayLogs);
  const total = stats.total;
  const paragraphs = [];

  if (total === 0) {
    paragraphs.push({
      type: "opening",
      text: pickDailyVariant(
        [
          `Hai, kamu yang membuka giliran setelah ${formatFullDateId(dateStr)}. Aku harus jujur tanpa mencari alasan: pada tanggal itu aku tidak menyelesaikan satu misi pun (0 misi). Mungkin badanku lelah, pikiranku penuh, atau aku kalah oleh rasa malas. Tapi tolong jangan ikut merusak harimu hari ini karena kelalaianku. Ambil papan ini kembali—cukup 1 langkah paling ringan hari ini agar rantai kita hidup lagi.`,
          `Selamat datang di giliran berikutnya. Pada ${formatFullDateId(dateStr)}, aku pulang dengan tangan kosong: 0 misi tercatat. Tidak usah berlama-lama menghukum diriku kemarin, karena mengutuk masa lalu tidak akan menghasilkan 1 suara pun hari ini. Fokusmu sekarang hanya satu: hadir lagi dengan langkah terkecil.`,
        ],
        dateStr + "_zero",
      ),
    });
  } else {
    const parts = [];
    if (stats.peak > 0) parts.push(`${stats.peak} Peak`);
    if (stats.normal > 0) parts.push(`${stats.normal} Medium`);
    if (stats.low > 0) parts.push(`${stats.low} Less`);
    const summaryText = parts.join(", ");

    paragraphs.push({
      type: "opening",
      text:
        total === 1 || stats.low === total
          ? `Hai, rekan satu tim. Pada ${formatFullDateId(dateStr)}, energiku memang terbatas, tapi aku tetap menolak menyerah menjadi nol. Aku berhasil menjaga rantai tetap hidup dengan ${total} misi (${summaryText}) — skor Kustodian: ${stats.score} poin.`
          : `Hai, selamat datang di giliranmu! Pada ${formatFullDateId(dateStr)}, aku sudah berjuang dan berhasil menyelesaikan ${total} misi (${summaryText}) — skor Kustodian: ${stats.score} poin.`,
    });

    paragraphs.push({
      type: "mission_intro",
      text: `Berikut adalah rincian misi beserta jam dan catatan yang benar-benar kutuntaskan pada ${formatFullDateId(dateStr)}:`,
    });

    const missionSentences = dayLogs.map((log, idx) => {
      const mInfo = MODE_META[log.mode] || MODE_META.normal;
      const title = log.title || "Misi Tanpa Judul";
      const identity = log.identity || "Konsisten";
      const category = log.category ? ` (kategori ${log.category})` : "";
      const targetText = String(log.targetDone || log.target_done || "").trim();
      const timeText = String(log.time || log.logged_time || "").trim();
      const noteText = String(log.note || "").trim();

      const timePart = timeText ? ` pada pukul ${timeText}` : "";
      const targetPart = targetText ? ` dengan target “${targetText}”` : "";
      const notePart = noteText ? ` Aku juga meninggalkan catatan: “${noteText}”.` : "";

      return {
        index: idx + 1,
        mode: log.mode || "normal",
        time: timeText || "-",
        text: `Aku menyelesaikan misi “${title}” dalam mode ${mInfo.label}${timePart}${targetPart}, sebagai +1 suara untuk identitas ${identity}${category}.${notePart}`,
      };
    });

    paragraphs.push({
      type: "mission_list",
      items: missionSentences,
    });
  }

  paragraphs.push({
    type: "core",
    text: pickDailyVariant(
      [
        "Sekarang giliranmu. Berhenti memikirkan masa depan yang terlalu jauh dan belum tentu terjadi, apalagi menyesali masa lalu yang memang sudah tidak bisa kamu ubah satu detik pun. Satu-satunya tempat di mana kamu benar-benar hidup dan memegang kendali adalah HARI INI.",
        "Lepaskan beban minggu depan dan kubur penyesalan kemarin. Tidak ada gunanya berdebat dengan hari yang sudah lewat atau takut pada hari yang belum datang. Fokusmu sederhana: jaga giliran hari ini dengan penuh tanggung jawab.",
      ],
      dateStr + "_core",
    ),
  });

  paragraphs.push({
    type: "closing",
    text: "Kalau hari ini berat, jangan lari—cukup turunkan versinya ke Less (2–5 menit). Yang terpenting adalah jangan meninggalkan kekacauan bagi dirimu yang akan bangun besok pagi.",
  });

  if (customNote && customNote.trim()) {
    paragraphs.push({
      type: "note",
      label: `Pesan tertulis dari ${formatFullDateId(dateStr)}:`,
      text: `“${customNote.trim()}”`,
    });
  }

  return paragraphs;
}

function getDeltaBadge(current, previous) {
  const diff = current - previous;
  if (diff > 0) return { label: `+${diff} poin (Naik)`, color: "#22c55e", bg: "rgba(34,197,94,0.16)", text: "#86efac" };
  if (diff < 0) return { label: `${diff} poin (Turun)`, color: "#ef4444", bg: "rgba(239,68,68,0.16)", text: "#fca5a5" };
  return { label: "0 poin (Stabil)", color: "#f97316", bg: "rgba(249,115,22,0.16)", text: "#fdba74" };
}

export default function RelayTab({ historyLogs = [], yesterdayNoteFallback = "", onNotify = () => {} }) {
  const today = getLocalDateStr(0);
  const yesterday = getLocalDateStr(-1);
  const twoDaysAgo = getLocalDateStr(-2);
  const now = new Date();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [items, setItems] = useState([]);
  const [newItemText, setNewItemText] = useState("");

  // Navigasi kalender lengkap (Bulan, Tahun, Tanggal, Jam)
  const [viewYear, setViewYear] = useState(now.getFullYear());
  const [viewMonth, setViewMonth] = useState(now.getMonth());
  const [selectedShiftDate, setSelectedShiftDate] = useState(yesterday);
  const [selectedModeFilter, setSelectedModeFilter] = useState("all"); // all | peak | normal | low

  const [allLogsMap, setAllLogsMap] = useState({});
  const [selfCompassion, setSelfCompassion] = useState(false);
  const [conditionInherited, setConditionInherited] = useState("good");
  const [antiIntingNote, setAntiIntingNote] = useState("");
  const [tomorrowNote, setTomorrowNote] = useState("");
  const [relayReady, setRelayReady] = useState(false);
  const [recentLogs, setRecentLogs] = useState([]);

  // Pengelompokan riwayat berdasarkan tanggal (update real-time)
  const logsByDate = useMemo(() => {
    const map = {};
    historyLogs.forEach((h) => {
      const d = h.logged_date || h.date;
      if (!d) return;
      if (!map[d]) map[d] = [];
      map[d].push(h);
    });
    return map;
  }, [historyLogs]);

  // Pilihan tahun yang tersedia di dropdown
  const yearOptions = useMemo(() => {
    const years = new Set([now.getFullYear() - 1, now.getFullYear(), now.getFullYear() + 1]);
    Object.keys(logsByDate).forEach((d) => {
      const y = Number(d.slice(0, 4));
      if (y) years.add(y);
    });
    return Array.from(years).sort((a, b) => a - b);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [logsByDate]);

  // Grid kalender bulanan penuh sesuai Bulan & Tahun yang dipilih
  const monthCalendarCells = useMemo(() => {
    const firstDayJs = new Date(viewYear, viewMonth, 1).getDay();
    const mondayOffset = (firstDayJs + 6) % 7;
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells = [];

    for (let i = 0; i < mondayOffset; i += 1) cells.push(null);

    for (let day = 1; day <= daysInMonth; day += 1) {
      const mm = String(viewMonth + 1).padStart(2, "0");
      const dd = String(day).padStart(2, "0");
      const dateStr = `${viewYear}-${mm}-${dd}`;
      const dayLogs = logsByDate[dateStr] || [];
      const counts = countByMode(dayLogs);
      const relayEntry = allLogsMap[dateStr];
      cells.push({
        day,
        dateStr,
        logs: dayLogs,
        counts,
        score: calcKustodianScore(dayLogs).score,
        hasRelayNote: Boolean(relayEntry?.note_for_tomorrow?.trim()),
      });
    }

    return cells;
  }, [viewYear, viewMonth, logsByDate, allLogsMap]);

  // Statistik bulan yang sedang dilihat
  const monthStats = useMemo(() => {
    const prefix = `${viewYear}-${String(viewMonth + 1).padStart(2, "0")}`;
    const logs = [];
    let activeDays = 0;
    Object.entries(logsByDate).forEach(([dateStr, dayLogs]) => {
      if (dateStr.startsWith(prefix) && dayLogs.length > 0) {
        activeDays += 1;
        logs.push(...dayLogs);
      }
    });
    return { ...calcKustodianScore(logs), activeDays };
  }, [viewYear, viewMonth, logsByDate]);

  const goPrevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const jumpToDate = (dateStr) => {
    const [y, m] = dateStr.split("-").map(Number);
    setViewYear(y);
    setViewMonth(m - 1);
    setSelectedShiftDate(dateStr);
  };

  // Algoritma Analisa Perbandingan (Real-time)
  const analytics = useMemo(() => {
    const sToday = calcKustodianScore(logsByDate[today] || []);
    const sYesterday = calcKustodianScore(logsByDate[yesterday] || []);
    const sTwoDaysAgo = calcKustodianScore(logsByDate[twoDaysAgo] || []);

    const thisWeekLogs = [];
    const lastWeekLogs = [];
    let thisWeekActiveDays = 0;
    let lastWeekActiveDays = 0;

    for (let i = 0; i < 7; i++) {
      const dThis = addDaysStr(today, -i);
      const dLast = addDaysStr(today, -(i + 7));
      const lThis = logsByDate[dThis] || [];
      const lLast = logsByDate[dLast] || [];
      if (lThis.length > 0) thisWeekActiveDays += 1;
      if (lLast.length > 0) lastWeekActiveDays += 1;
      thisWeekLogs.push(...lThis);
      lastWeekLogs.push(...lLast);
    }

    const sThisWeek = calcKustodianScore(thisWeekLogs);
    const sLastWeek = calcKustodianScore(lastWeekLogs);

    const pctWeek = sLastWeek.score === 0 ? (sThisWeek.score > 0 ? 100 : 0) : Math.round(((sThisWeek.score - sLastWeek.score) / sLastWeek.score) * 100);

    return {
      sToday,
      sYesterday,
      sTwoDaysAgo,
      sThisWeek,
      sLastWeek,
      thisWeekActiveDays,
      lastWeekActiveDays,
      pctWeek,
    };
  }, [logsByDate, today, yesterday, twoDaysAgo]);

  const rawSelectedDayLogs = logsByDate[selectedShiftDate] || [];
  const selectedDayLogs = useMemo(() => {
    const filtered = selectedModeFilter === "all" ? rawSelectedDayLogs : rawSelectedDayLogs.filter((l) => (l.mode || "normal") === selectedModeFilter);
    return [...filtered].sort((a, b) => String(a.time || a.logged_time || "").localeCompare(String(b.time || b.logged_time || "")));
  }, [rawSelectedDayLogs, selectedModeFilter]);

  const selectedRelayLog = allLogsMap[selectedShiftDate] || null;
  const autoHeavyDay = (logsByDate[yesterday] || []).length === 0 || (logsByDate[yesterday] || []).every((h) => h.mode === "low");

  const loadRelayData = async () => {
    setLoading(true);
    try {
      const [{ data: itemRows }, { data: logRows }] = await Promise.all([
        supabase.from("relay_items").select("*").order("sort_order", { ascending: true }).order("created_at", { ascending: true }),
        supabase.from("relay_logs").select("*").order("relay_date", { ascending: false }).limit(60),
      ]);

      if (itemRows) setItems(itemRows);

      if (logRows) {
        setRecentLogs(logRows.slice(0, 7));
        const rMap = {};
        logRows.forEach((l) => {
          rMap[l.relay_date] = l;
        });
        setAllLogsMap(rMap);

        const tLog = rMap[today];
        if (tLog) {
          setTomorrowNote(tLog.note_for_tomorrow || "");
          setAntiIntingNote(tLog.anti_inting_note || "");
          setSelfCompassion(!!tLog.self_compassion_checked);
          setConditionInherited(tLog.condition_inherited || (autoHeavyDay ? "heavy" : "good"));
          setRelayReady(true);
        } else {
          setConditionInherited(autoHeavyDay ? "heavy" : "good");
        }
      }
    } catch {
      onNotify("Gagal memuat data Estafet dari Supabase.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRelayData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toggleItem = async (item) => {
    const nextDone = !item.is_done;
    setItems((prev) => prev.map((x) => (x.id === item.id ? { ...x, is_done: nextDone } : x)));
    const { error } = await supabase.from("relay_items").update({ is_done: nextDone }).eq("id", item.id);
    if (error) {
      setItems((prev) => prev.map((x) => (x.id === item.id ? { ...x, is_done: !nextDone } : x)));
      onNotify("Gagal mengubah status checklist.");
    }
  };

  const addItem = async (e) => {
    e.preventDefault();
    const text = newItemText.trim();
    if (!text) return;

    const newItem = {
      id: "r_" + Date.now(),
      text,
      is_done: false,
      sort_order: items.length + 1,
    };

    setItems((prev) => [...prev, newItem]);
    setNewItemText("");

    const { error } = await supabase.from("relay_items").insert([newItem]);
    if (error) {
      setItems((prev) => prev.filter((x) => x.id !== newItem.id));
      onNotify("Gagal menambahkan checklist ke Supabase.");
    } else {
      onNotify("Langkah estafet ditambahkan.");
    }
  };

  const deleteItem = async (id) => {
    const backup = items;
    setItems((prev) => prev.filter((x) => x.id !== id));
    const { error } = await supabase.from("relay_items").delete().eq("id", id);
    if (error) {
      setItems(backup);
      onNotify("Gagal menghapus checklist.");
    }
  };

  const resetChecklistForNewDay = async () => {
    setItems((prev) => prev.map((x) => ({ ...x, is_done: false })));
    const { error } = await supabase.from("relay_items").update({ is_done: false }).neq("id", "");
    if (!error) onNotify("Checklist direset untuk giliran hari ini.");
  };

  const submitHandover = async () => {
    setSaving(true);
    const doneCount = items.filter((i) => i.is_done).length;
    const totalCount = items.length;

    const payload = {
      id: "relay_" + today,
      relay_date: today,
      note_for_tomorrow: tomorrowNote.trim() || "Posisi hari ini sudah kutata sebisaku. Besok tinggal lanjut 1 langkah kecil saja!",
      condition_inherited: conditionInherited,
      anti_inting_note: antiIntingNote.trim(),
      self_compassion_checked: selfCompassion,
      checklist_done: doneCount,
      checklist_total: totalCount,
      updated_at: new Date().toISOString(),
    };

    const { error } = await supabase.from("relay_logs").upsert(payload, { onConflict: "relay_date" });
    setSaving(false);

    if (error) {
      onNotify("Gagal menyimpan Estafet ke Supabase.");
      return;
    }

    setRelayReady(true);
    setAllLogsMap((prev) => ({ ...prev, [today]: payload }));
    setRecentLogs((prev) => [payload, ...prev.filter((l) => l.relay_date !== today)].slice(0, 7));
    onNotify("Giliran selesai! Diri besok pasti merasa terbantu dan dihargai.");
  };

  const doneCount = items.filter((i) => i.is_done).length;
  const totalCount = items.length;
  const progressPct = totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0;

  const customNoteForSelected = selectedRelayLog?.note_for_tomorrow || (selectedShiftDate === yesterday ? yesterdayNoteFallback : "");

  const letterParagraphs = useMemo(() => buildLetterParagraphs(selectedShiftDate, selectedDayLogs, customNoteForSelected), [selectedShiftDate, selectedDayLogs, customNoteForSelected]);

  const selectedCounts = countByMode(rawSelectedDayLogs);
  const bTodayVsY = getDeltaBadge(analytics.sToday.score, analytics.sYesterday.score);
  const bYVsTwo = getDeltaBadge(analytics.sYesterday.score, analytics.sTwoDaysAgo.score);
  const bWeek = getDeltaBadge(analytics.sThisWeek.score, analytics.sLastWeek.score);

  return (
    <section style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      {/* HEADER + CERAMAH PEDAS PERTANYAAN KUSTODIAN & SELF-COMPASSION */}
      <div className="glass-card" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "flex-start", gap: 10 }}>
          <div>
            <h2 style={{ fontSize: "1.1rem", fontWeight: 700 }}>Estafet Kustodian (Top Chef Relay)</h2>
            <p className="muted">Satu-satunya waktu yang benar-benar milikmu adalah giliran hari ini.</p>
          </div>
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            {relayReady && <span className="pill-badge pill-emerald">✓ Estafet Siap</span>}
            <button className="btn btn-dark" onClick={loadRelayData} disabled={loading}>
              {loading ? "Memuat..." : "Sinkron"}
            </button>
          </div>
        </div>

        {/* CERAMAH PANJANG & PEDAS TANPA FILTER */}
        <div
          className="sub-box"
          style={{
            background: "linear-gradient(145deg, rgba(239,68,68,0.12), rgba(15,23,42,0.85))",
            borderColor: "rgba(248,113,113,0.4)",
            display: "flex",
            flexDirection: "column",
            gap: 10,
          }}
        >
          <span style={{ fontSize: "0.72rem", fontWeight: 800, color: "#fca5a5", textTransform: "uppercase", letterSpacing: "0.08em" }}>Tamparan Kesadaran — Pertanyaan Kustodian Hari Ini</span>

          <p style={{ fontSize: "0.94rem", lineHeight: 1.65, color: "#f8fafc", fontWeight: 700 }}>
            “Mau sampai kapan kamu terus hidup seperti penumpang gelap di hidupmu sendiri — menghabiskan kesenangan hari ini lalu melempar semua sampah dan kekacauannya ke orang yang bangun besok pagi?”
          </p>

          <div style={{ fontSize: "0.84rem", lineHeight: 1.72, color: "#e2e8f0", display: "flex", flexDirection: "column", gap: 8 }}>
            <p>
              Dengar baik-baik: <strong>masa lalu sudah mati.</strong> Kamu mau menangis darah, menyesal sampai pagi, atau menyalahkan keadaan kemarin — satu detik pun tidak akan pernah bisa kamu putar ulang. Dan{" "}
              <strong>masa depan yang jauh itu baru khayalan.</strong> Mengkhawatirkan tahun depan sambil menunda hal kecil di depan matamu hari ini bukan tanda kamu bijak, itu cuma cara otakmu kabur dari kerja nyata sekarang.
            </p>
            <p>
              Yang nyata dan bisa kamu pegang <strong>cuma HARI INI.</strong> Orang yang bangun besok pagi di tubuhmu adalah manusia yang sama berharganya denganmu — dialah yang akan menanggung akibat dari setiap keputusanmu detik ini.
              Kalau hari ini kamu bersikap hedonis, malas merapikan meja, begadang tanpa alasan, dan meninggalkan tugas berantakan, artinya kamu sedang <strong>mengkhianati rekan timmu sendiri.</strong> Sebaliknya, setiap 1 langkah kecil
              yang kamu bereskan hari ini adalah bukti konkret bahwa kamu masih punya rasa hormat pada hidupmu.
            </p>
            <p>
              Dan di sinilah <strong>Self-Compassion (Rasa Sayang pada Diri)</strong> jadi hal paling krusial — bukan alasan murahan untuk bermalas-malasan! Manusia hanya mau berkorban, disiplin, dan menahan rasa tidak nyaman demi seseorang
              yang benar-benar mereka cintai. Kalau kamu membenci dirimu sendiri, kamu akan menghancurkan hari ini dan membiarkan dirimu besok menderita. Tapi saat kamu punya <em>self-compassion</em> yang sejati, kamu berkata:{" "}
              <em>“Aku peduli pada diriku yang bangun besok. Dia layak bangun dengan pikiran yang lebih ringan, dapur yang lebih rapi, dan pijakan yang sudah kuperjuangkan hari ini.”</em>
            </p>
          </div>
        </div>

        {/* NIAT SELF-COMPASSION */}
        <label
          className="check-row"
          style={{
            background: selfCompassion ? "rgba(34,197,94,0.12)" : "rgba(255,255,255,0.03)",
            border: selfCompassion ? "1px solid rgba(34,197,94,0.45)" : "1px solid rgba(255,255,255,0.08)",
            borderRadius: 10,
            padding: "10px 12px",
          }}
        >
          <input type="checkbox" checked={selfCompassion} onChange={(e) => setSelfCompassion(e.target.checked)} />
          <span style={{ fontSize: "0.84rem", color: selfCompassion ? "#86efac" : "#e2e8f0" }}>
            <strong>Niat Self-Compassion Hari Ini:</strong> Diri yang bangun besok bukan musuh dan bukan tempat sampah. Dia sosok berharga yang layak kuperjuangkan kenyamanannya hari ini — mulai dari hal terkecil yang bisa kutuntaskan
            sekarang.
          </span>
        </label>
      </div>

      {/* PANEL ALGORITMA ANALISA */}
      <div className="glass-card" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <div>
          <h3 style={{ fontSize: "0.95rem", fontWeight: 700 }}>Analisa Perkembangan Kustodian (Update Otomatis)</h3>
          <p className="muted" style={{ fontSize: "0.75rem" }}>
            Rumus Skor: <strong style={{ color: "#22c55e" }}>Peak × 3</strong> + <strong style={{ color: "#f97316" }}>Medium × 2</strong> + <strong style={{ color: "#ef4444" }}>Less × 1</strong>.
          </p>
        </div>

        <div className="grid-3">
          <div className="sub-box" style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <span className="muted" style={{ fontSize: "0.7rem", fontWeight: 700, textTransform: "uppercase" }}>
              Hari Ini vs Kemarin
            </span>
            <div style={{ display: "flex", alignItems: "baseline", gap: 6 }}>
              <strong style={{ fontSize: "1.35rem", color: "#f8fafc" }}>{analytics.sToday.score}</strong>
              <span className="muted" style={{ fontSize: "0.78rem" }}>
                vs {analytics.sYesterday.score} poin
              </span>
            </div>
            <span className="pill-badge" style={{ alignSelf: "flex-start", background: bTodayVsY.bg, color: bTodayVsY.text, border: `1px solid ${bTodayVsY.color}55` }}>
              {bTodayVsY.label}
            </span>
            <span className="muted" style={{ fontSize: "0.72rem" }}>
              {analytics.sToday.peak}P • {analytics.sToday.normal}M • {analytics.sToday.low}L ({analytics.sToday.total} misi)
            </span>
          </div>

          <div className="sub-box" style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <span className="muted" style={{ fontSize: "0.7rem", fontWeight: 700, textTransform: "uppercase" }}>
              Kemarin vs Lusa
            </span>
            <div style={{ display: "flex", alignItems: "baseline", gap: 6 }}>
              <strong style={{ fontSize: "1.35rem", color: "#f8fafc" }}>{analytics.sYesterday.score}</strong>
              <span className="muted" style={{ fontSize: "0.78rem" }}>
                vs {analytics.sTwoDaysAgo.score} poin
              </span>
            </div>
            <span className="pill-badge" style={{ alignSelf: "flex-start", background: bYVsTwo.bg, color: bYVsTwo.text, border: `1px solid ${bYVsTwo.color}55` }}>
              {bYVsTwo.label}
            </span>
            <span className="muted" style={{ fontSize: "0.72rem" }}>
              {analytics.sYesterday.peak}P • {analytics.sYesterday.normal}M • {analytics.sYesterday.low}L ({analytics.sYesterday.total} misi)
            </span>
          </div>

          <div className="sub-box" style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <span className="muted" style={{ fontSize: "0.7rem", fontWeight: 700, textTransform: "uppercase" }}>
              7 Hari Ini vs 7 Hari Lalu
            </span>
            <div style={{ display: "flex", alignItems: "baseline", gap: 6 }}>
              <strong style={{ fontSize: "1.35rem", color: "#f8fafc" }}>{analytics.sThisWeek.score}</strong>
              <span className="muted" style={{ fontSize: "0.78rem" }}>
                vs {analytics.sLastWeek.score} poin
              </span>
            </div>
            <span className="pill-badge" style={{ alignSelf: "flex-start", background: bWeek.bg, color: bWeek.text, border: `1px solid ${bWeek.color}55` }}>
              {analytics.pctWeek >= 0 ? `+${analytics.pctWeek}%` : `${analytics.pctWeek}%`} mingguan
            </span>
            <span className="muted" style={{ fontSize: "0.72rem" }}>
              Aktif {analytics.thisWeekActiveDays}/7 hari (lalu {analytics.lastWeekActiveDays}/7 hari)
            </span>
          </div>
        </div>
      </div>

      {/* FASE 1: SHIFT MASUK — KALENDER BULAN/TAHUN/HARI/JAM LENGKAP */}
      <div className="glass-card" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
          <div>
            <h3 style={{ fontSize: "0.95rem", fontWeight: 700 }}>1. Shift Masuk — Kalender &amp; Arsip Surat Kustodian</h3>
            <p className="muted" style={{ fontSize: "0.76rem" }}>
              Pilih bulan, tahun, dan tanggal untuk melihat Surat Kustodian lengkap beserta hari, jam, dan warna mode.
            </p>
          </div>
          <div style={{ display: "flex", gap: 6 }}>
            <button
              type="button"
              className={`pill-badge ${conditionInherited === "good" ? "pill-emerald" : "pill-indigo"}`}
              style={{ cursor: "pointer", border: "none", opacity: conditionInherited === "good" ? 1 : 0.55 }}
              onClick={() => setConditionInherited("good")}
            >
              Warisan Stabil
            </button>
            <button
              type="button"
              className={`pill-badge ${conditionInherited === "heavy" ? "pill-amber" : "pill-indigo"}`}
              style={{ cursor: "pointer", border: "none", opacity: conditionInherited === "heavy" ? 1 : 0.55 }}
              onClick={() => setConditionInherited("heavy")}
            >
              Warisan Berat
            </button>
          </div>
        </div>

        {/* KONTROL PILIHAN BULAN, TAHUN & QUICK JUMP */}
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 8,
            padding: "10px 12px",
            borderRadius: 12,
            background: "rgba(2,6,23,0.48)",
            border: "1px solid rgba(129,140,248,0.28)",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
            <button type="button" className="btn btn-dark" onClick={goPrevMonth} style={{ padding: "6px 10px", fontSize: "0.8rem" }} title="Bulan sebelumnya">
              ‹
            </button>

            <select className="input" value={viewMonth} onChange={(e) => setViewMonth(Number(e.target.value))} style={{ padding: "6px 10px", fontSize: "0.8rem", width: "auto", minWidth: 118 }}>
              {MONTHS_FULL.map((mName, idx) => (
                <option key={mName} value={idx}>
                  {mName}
                </option>
              ))}
            </select>

            <select className="input" value={viewYear} onChange={(e) => setViewYear(Number(e.target.value))} style={{ padding: "6px 10px", fontSize: "0.8rem", width: "auto", minWidth: 82 }}>
              {yearOptions.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>

            <button type="button" className="btn btn-dark" onClick={goNextMonth} style={{ padding: "6px 10px", fontSize: "0.8rem" }} title="Bulan berikutnya">
              ›
            </button>
          </div>

          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            <button type="button" className="btn btn-dark" style={{ padding: "5px 9px", fontSize: "0.72rem" }} onClick={() => jumpToDate(yesterday)}>
              Kemarin
            </button>
            <button type="button" className="btn btn-emerald-soft" style={{ padding: "5px 9px", fontSize: "0.72rem" }} onClick={() => jumpToDate(today)}>
              Hari Ini
            </button>
          </div>
        </div>

        {/* LEGENDA WARNA + RINGKASAN BULAN INI */}
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 8, fontSize: "0.72rem", color: "#cbd5e1" }}>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "center" }}>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
              <span style={{ width: 10, height: 10, borderRadius: 3, background: MODE_META.peak.color, boxShadow: MODE_META.peak.glow }} />
              Peak ({monthStats.peak})
            </span>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
              <span style={{ width: 10, height: 10, borderRadius: 3, background: MODE_META.normal.color, boxShadow: MODE_META.normal.glow }} />
              Medium ({monthStats.normal})
            </span>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
              <span style={{ width: 10, height: 10, borderRadius: 3, background: MODE_META.low.color, boxShadow: MODE_META.low.glow }} />
              Less ({monthStats.low})
            </span>
          </div>
          <span className="muted" style={{ fontSize: "0.72rem" }}>
            {monthStats.activeDays} hari aktif • {monthStats.score} poin di {MONTHS_SHORT[viewMonth]} {viewYear}
          </span>
        </div>

        {/* KALENDER 7 KOLOM PENUH DENGAN WARNA MERAH/ORANYE/HIJAU */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(7, minmax(0, 1fr))",
            gap: 6,
            textAlign: "center",
          }}
        >
          {DAY_HEADERS.map((h) => (
            <div key={h} style={{ fontSize: "0.65rem", fontWeight: 700, color: "var(--muted)", paddingBottom: 2 }}>
              {h}
            </div>
          ))}

          {monthCalendarCells.map((cell, idx) => {
            if (!cell) return <div key={`empty_${idx}`} />;

            const isSelected = cell.dateStr === selectedShiftDate;
            const isTodayCell = cell.dateStr === today;
            const hasLogs = cell.logs.length > 0;
            const { peak, normal, low } = cell.counts;

            const activeModes = [
              peak > 0 ? { key: "peak", color: MODE_META.peak.color, count: peak } : null,
              normal > 0 ? { key: "normal", color: MODE_META.normal.color, count: normal } : null,
              low > 0 ? { key: "low", color: MODE_META.low.color, count: low } : null,
            ].filter(Boolean);

            let cellBg = "rgba(30,41,59,0.48)";
            if (activeModes.length === 1) {
              cellBg = activeModes[0].color;
            } else if (activeModes.length > 1) {
              const step = 100 / activeModes.length;
              const stops = activeModes.flatMap((m, i) => [`${m.color} ${i * step}%`, `${m.color} ${(i + 1) * step}%`]);
              cellBg = `linear-gradient(135deg, ${stops.join(", ")})`;
            }

            return (
              <button
                key={cell.dateStr}
                type="button"
                onClick={() => setSelectedShiftDate(cell.dateStr)}
                title={hasLogs ? `${formatFullDateId(cell.dateStr)}: ${peak} Peak, ${normal} Medium, ${low} Less` : `${formatFullDateId(cell.dateStr)}: belum ada misi`}
                style={{
                  aspectRatio: "1 / 1",
                  minHeight: 40,
                  padding: "4px 2px",
                  borderRadius: 10,
                  border: isSelected ? "2px solid #ffffff" : hasLogs ? "1.5px solid rgba(255,255,255,0.28)" : isTodayCell ? "1.5px dashed #4ade80" : "1px solid rgba(148,163,184,0.14)",
                  background: cellBg,
                  boxShadow: isSelected ? "0 0 14px rgba(129,140,248,0.65)" : activeModes.length > 0 ? MODE_META[activeModes[0].key].glow : "none",
                  color: hasLogs ? "#052e16" : isTodayCell ? "#4ade80" : "#94a3b8",
                  cursor: "pointer",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 2,
                }}
              >
                <span style={{ fontSize: "0.8rem", fontWeight: 900, lineHeight: 1, textShadow: activeModes.length > 1 ? "0 1px 2px rgba(255,255,255,0.45)" : "none" }}>{cell.day}</span>
                {hasLogs ? (
                  <div style={{ display: "flex", gap: 2, alignItems: "center" }}>
                    {peak > 0 && <span style={{ width: 5, height: 5, borderRadius: "50%", background: "#052e16", border: "1px solid #86efac" }} />}
                    {normal > 0 && <span style={{ width: 5, height: 5, borderRadius: "50%", background: "#431407", border: "1px solid #fdba74" }} />}
                    {low > 0 && <span style={{ width: 5, height: 5, borderRadius: "50%", background: "#450a0a", border: "1px solid #fca5a5" }} />}
                  </div>
                ) : (
                  cell.hasRelayNote && <span style={{ width: 5, height: 5, borderRadius: "50%", background: "#a5b4fc" }} />
                )}
              </button>
            );
          })}
        </div>

        {/* FILTER MODE UNTUK TANGGAL TERPILIH */}
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
          <span style={{ fontSize: "0.78rem", color: "#e2e8f0", fontWeight: 700 }}>{formatFullDateId(selectedShiftDate)}</span>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
            {[
              { id: "all", label: `Semua (${rawSelectedDayLogs.length})` },
              { id: "peak", label: `Peak (${selectedCounts.peak})` },
              { id: "normal", label: `Medium (${selectedCounts.normal})` },
              { id: "low", label: `Less (${selectedCounts.low})` },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setSelectedModeFilter(f.id)}
                className="pill-badge"
                style={{
                  cursor: "pointer",
                  border: selectedModeFilter === f.id ? "1px solid #a5b4fc" : "1px solid rgba(148,163,184,0.2)",
                  background: selectedModeFilter === f.id ? "rgba(99,102,241,0.3)" : "rgba(15,23,42,0.5)",
                  color: selectedModeFilter === f.id ? "#e0e7ff" : "#94a3b8",
                }}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {/* SURAT KUSTODIAN MODERN — DETAIL MISI, JAM & CATATAN MENYATU SEBAGAI PARAGRAF */}
        <article
          className="sub-box"
          style={{
            background: "linear-gradient(155deg, rgba(30,41,59,0.92) 0%, rgba(15,23,42,0.96) 65%, rgba(49,46,129,0.24) 100%)",
            borderColor: "rgba(129,140,248,0.38)",
            borderRadius: 16,
            padding: "20px 22px",
            boxShadow: "0 12px 32px rgba(2,6,23,0.45)",
            display: "flex",
            flexDirection: "column",
            gap: 14,
          }}
        >
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 8,
              paddingBottom: 12,
              borderBottom: "1px solid rgba(148,163,184,0.18)",
            }}
          >
            <span style={{ fontSize: "0.72rem", fontWeight: 800, color: "#a5b4fc", textTransform: "uppercase", letterSpacing: "0.08em" }}>
              Surat Kustodian • {formatShortDateId(selectedShiftDate)} ({selectedShiftDate})
            </span>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <span style={{ fontSize: "0.7rem", fontWeight: 700, color: "#86efac" }}>■ {selectedCounts.peak} Peak</span>
              <span style={{ fontSize: "0.7rem", fontWeight: 700, color: "#fdba74" }}>■ {selectedCounts.normal} Medium</span>
              <span style={{ fontSize: "0.7rem", fontWeight: 700, color: "#fca5a5" }}>■ {selectedCounts.low} Less</span>
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 12, fontSize: "0.89rem", lineHeight: 1.78, color: "#e2e8f0" }}>
            {letterParagraphs.map((block, idx) => {
              if (block.type === "mission_list") {
                return (
                  <ol
                    key={`missions_${idx}`}
                    style={{
                      margin: 0,
                      paddingLeft: 20,
                      display: "flex",
                      flexDirection: "column",
                      gap: 10,
                      borderLeft: "2.5px solid rgba(129,140,248,0.45)",
                      marginLeft: 2,
                    }}
                  >
                    {block.items.map((item) => (
                      <li key={item.index} style={{ color: "#e2e8f0", paddingLeft: 4, lineHeight: 1.72 }}>
                        {item.text}
                      </li>
                    ))}
                  </ol>
                );
              }

              if (block.type === "note") {
                return (
                  <div
                    key={`note_${idx}`}
                    style={{
                      marginTop: 4,
                      paddingTop: 12,
                      borderTop: "1px dashed rgba(148,163,184,0.22)",
                      display: "flex",
                      flexDirection: "column",
                      gap: 4,
                    }}
                  >
                    <span style={{ fontSize: "0.76rem", fontWeight: 700, color: "#94a3b8" }}>{block.label}</span>
                    <p style={{ margin: 0, color: "#f1f5f9", fontStyle: "italic", lineHeight: 1.7 }}>{block.text}</p>
                  </div>
                );
              }

              return (
                <p
                  key={`${block.type}_${idx}`}
                  style={{
                    margin: 0,
                    color: block.type === "mission_intro" ? "#cbd5e1" : "#e2e8f0",
                    fontWeight: block.type === "mission_intro" ? 600 : 400,
                  }}
                >
                  {block.text}
                </p>
              );
            })}
          </div>
        </article>

        {conditionInherited === "heavy" && (
          <div
            className="sub-box"
            style={{
              background: "rgba(239,68,68,0.08)",
              borderColor: "rgba(239,68,68,0.35)",
              display: "flex",
              flexDirection: "column",
              gap: 8,
            }}
          >
            <span style={{ fontSize: "0.72rem", fontWeight: 700, color: "#fca5a5", textTransform: "uppercase" }}>Protokol Anti-Inting (Jangan Ikut Merusak Papan Permainan)</span>
            <p className="muted" style={{ fontSize: "0.82rem", color: "#fecaca" }}>
              Mewarisi meja yang berantakan dari kemarin? Tenang, jangan marah dan jangan ikut hancurkan hari ini. Tulis <strong>1 perbaikan kecil</strong> agar besok lebih stabil.
            </p>
            <input className="input" placeholder="Contoh: Rapikan 1 sudut meja & cukup kerjakan versi Less (2 menit) hari ini." value={antiIntingNote} onChange={(e) => setAntiIntingNote(e.target.value)} />
          </div>
        )}
      </div>

      {/* FASE 2: TATA DAPUR BESOK */}
      <div className="glass-card" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
          <div>
            <h3 style={{ fontSize: "0.95rem", fontWeight: 700 }}>
              2. Tata Dapur untuk Koki Berikutnya ({doneCount}/{totalCount})
            </h3>
            <p className="muted" style={{ fontSize: "0.78rem" }}>
              Persiapan kecil hari ini mengurangi friksi bagi pemain yang spawn besok pagi.
            </p>
          </div>
          <button className="btn btn-dark" style={{ fontSize: "0.72rem" }} onClick={resetChecklistForNewDay}>
            Reset Centang
          </button>
        </div>

        <div className="progress-track">
          <div className="progress-fill" style={{ width: `${Math.max(4, progressPct)}%` }} />
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          {items.map((item) => (
            <div key={item.id} className="check-row" style={{ justifyContent: "space-between", gap: 8 }}>
              <label style={{ display: "flex", alignItems: "center", gap: 10, flex: 1, cursor: "pointer" }}>
                <input type="checkbox" checked={!!item.is_done} onChange={() => toggleItem(item)} />
                <span
                  style={{
                    textDecoration: item.is_done ? "line-through" : "none",
                    color: item.is_done ? "var(--muted)" : "#e2e8f0",
                    fontSize: "0.86rem",
                  }}
                >
                  {item.text}
                </span>
              </label>
              <button type="button" onClick={() => deleteItem(item.id)} title="Hapus langkah" style={{ background: "none", border: "none", color: "#f87171", cursor: "pointer", fontSize: "0.85rem", padding: "2px 6px" }}>
                ✕
              </button>
            </div>
          ))}
        </div>

        <form onSubmit={addItem} style={{ display: "flex", gap: 8, marginTop: 4 }}>
          <input className="input" placeholder="Tambah persiapan besok (mis: siapkan botol minum di samping kasur)..." value={newItemText} onChange={(e) => setNewItemText(e.target.value)} />
          <button type="submit" className="btn btn-emerald">
            +
          </button>
        </form>
      </div>

      {/* FASE 3: TUTUP SHIFT */}
      <div className="glass-card" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <div>
          <h3 style={{ fontSize: "0.95rem", fontWeight: 700 }}>3. Tutup Shift — Kirim Estafet ke Pemain Besok</h3>
          <p className="muted" style={{ fontSize: "0.78rem" }}>
            Berikan arahan posisi terakhir yang jelas supaya besok tidak perlu menebak-nebak dari nol.
          </p>
        </div>

        <textarea
          className="textarea"
          rows={3}
          placeholder="Contoh: Posisi terakhir belajar kanji sampai bab 3. Besok tinggal buka halaman 45 dan mulai 3 menit saja!"
          value={tomorrowNote}
          onChange={(e) => setTomorrowNote(e.target.value)}
        />

        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
          <span className="muted" style={{ fontSize: "0.75rem" }}>
            Tanggung jawab penuh atas giliran hari ini ({today}) saja.
          </span>
          <button className="btn btn-indigo" onClick={submitHandover} disabled={saving}>
            {saving ? "Menyimpan..." : relayReady ? "Perbarui Estafet Hari Ini" : "Kirim Estafet & Tutup Shift"}
          </button>
        </div>
      </div>

      {/* RIWAYAT SINGKAT ESTAFET */}
      {recentLogs.length > 0 && (
        <div className="glass-card" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <h3 style={{ fontSize: "0.9rem", fontWeight: 700 }}>Riwayat Serah-Terima Terakhir</h3>
          {recentLogs.map((log) => (
            <button key={log.relay_date} type="button" onClick={() => jumpToDate(log.relay_date)} className="sub-box" style={{ display: "flex", flexDirection: "column", gap: 4, textAlign: "left", width: "100%", cursor: "pointer" }}>
              <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 6 }}>
                <strong style={{ fontSize: "0.8rem", color: "#f8fafc" }}>{formatFullDateId(log.relay_date)}</strong>
                <div style={{ display: "flex", gap: 6 }}>
                  <span className={`pill-badge ${log.condition_inherited === "heavy" ? "pill-amber" : "pill-emerald"}`}>{log.condition_inherited === "heavy" ? "Anti-Inting" : "Stabil"}</span>
                  <span className="pill-badge pill-indigo">
                    {log.checklist_done}/{log.checklist_total} siap
                  </span>
                </div>
              </div>
              <p className="muted" style={{ fontSize: "0.78rem", color: "#cbd5e1" }}>
                “{log.note_for_tomorrow}”
              </p>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
