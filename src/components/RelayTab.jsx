import { useEffect, useMemo, useState } from "react";
import { supabase } from "../api/supabaseClient";

const MODE_META = {
  peak: { label: "Peak", color: "#22c55e", soft: "rgba(34,197,94,0.18)", text: "#86efac", weight: 3 },
  normal: { label: "Medium", color: "#f97316", soft: "rgba(249,115,22,0.18)", text: "#fdba74", weight: 2 },
  low: { label: "Less", color: "#ef4444", soft: "rgba(239,68,68,0.18)", text: "#fca5a5", weight: 1 },
};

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
  const months = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
  return `${Number(d)} ${months[Number(m) - 1]}`;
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

// Algoritma Skor Kustodian:
// Peak = 3 poin | Medium = 2 poin | Less = 1 poin (tetap bernilai karena menjaga rantai tidak putus!)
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

function buildDetailedLetter(dateStr, dayLogs, customNote) {
  const stats = calcKustodianScore(dayLogs);
  const total = stats.total;

  let opening = "";
  if (total === 0) {
    opening = pickDailyVariant(
      [
        `Hai, kamu yang membuka giliran setelah tanggal ${formatShortDateId(dateStr)}. Aku harus jujur tanpa mencari alasan: pada tanggal itu aku tidak menyelesaikan satu misi pun (0 misi). Mungkin badanku lelah, pikiranku penuh, atau aku kalah oleh rasa malas. Tapi tolong jangan ikut merusak harimu hari ini karena kelalaianku. Ambil papan ini kembali—cukup 1 langkah paling ringan hari ini agar rantai kita hidup lagi.`,
        `Selamat datang di giliran berikutnya. Pada ${formatShortDateId(dateStr)}, aku pulang dengan tangan kosong: 0 misi tercatat. Tidak usah berlama-lama menghukum diriku kemarin, karena mengutuk masa lalu tidak akan menghasilkan 1 suara pun hari ini. Fokusmu sekarang hanya satu: hadir lagi dengan langkah terkecil.`,
      ],
      dateStr + "_zero",
    );
  } else {
    const parts = [];
    if (stats.peak > 0) parts.push(`${stats.peak} misi Peak (Hijau)`);
    if (stats.normal > 0) parts.push(`${stats.normal} misi Medium (Oranye)`);
    if (stats.low > 0) parts.push(`${stats.low} misi Less (Merah)`);
    const summaryText = parts.join(", ");

    const detailLines = dayLogs
      .map((log, idx) => {
        const mLabel = (MODE_META[log.mode] || MODE_META.normal).label;
        const noteText = log.note && log.note.trim() ? `dengan catatan: “${log.note.trim()}”` : "tanpa catatan tambahan";
        return `${idx + 1}. ${log.title} dalam mode ${mLabel} ${noteText}`;
      })
      .join("\n");

    const intro =
      total === 1 || stats.low === total
        ? `Hai, rekan satu tim. Pada ${formatShortDateId(dateStr)}, energiku memang terbatas, tapi aku tetap menolak menyerah menjadi nol. Aku berhasil menyelesaikan ${total} misi (${summaryText}) — skor Kustodian: ${stats.score} poin.`
        : `Hai, selamat datang di giliranmu! Pada ${formatShortDateId(dateStr)}, aku sudah berjuang dan berhasil menyelesaikan ${total} misi (${summaryText}) — skor Kustodian: ${stats.score} poin.`;

    opening = `${intro}\n\nIni bukti nyata yang kutinggalkan untukmu:\n${detailLines}`;
  }

  const core = pickDailyVariant(
    [
      "Sekarang giliranmu. Berhenti memikirkan masa depan yang terlalu jauh dan belum tentu terjadi, apalagi menyesali masa lalu yang memang sudah tidak bisa kamu ubah satu detik pun. Satu-satunya tempat di mana kamu benar-benar hidup dan memegang kendali adalah HARI INI.",
      "Lepaskan beban minggu depan dan kubur penyesalan kemarin. Tidak ada gunanya berdebat dengan hari yang sudah lewat atau takut pada hari yang belum datang. Fokusmu sederhana: jaga giliran hari ini dengan penuh tanggung jawab.",
    ],
    dateStr + "_core",
  );

  const closing = "Kalau hari ini berat, jangan lari—cukup turunkan versinya ke Less (2–5 menit). Yang terpenting adalah jangan meninggalkan kekacauan bagi dirimu yang akan bangun besok pagi.";

  const noteLine = customNote && customNote.trim() ? `\n\nPesan tambahan tertulis dari tanggal ${formatShortDateId(dateStr)}:\n“${customNote.trim()}”` : "";

  return `${opening}\n\n${core}\n\n${closing}${noteLine}`;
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

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // State checklist
  const [items, setItems] = useState([]);
  const [newItemText, setNewItemText] = useState("");

  // State serah-terima & tanggal dipilih di Shift Masuk (30 hari terakhir)
  const [allLogsMap, setAllLogsMap] = useState({});
  const [selectedShiftDate, setSelectedShiftDate] = useState(yesterday);
  const [selfCompassion, setSelfCompassion] = useState(false);
  const [conditionInherited, setConditionInherited] = useState("good");
  const [antiIntingNote, setAntiIntingNote] = useState("");
  const [tomorrowNote, setTomorrowNote] = useState("");
  const [relayReady, setRelayReady] = useState(false);
  const [recentLogs, setRecentLogs] = useState([]);

  // Pengelompokan riwayat berdasarkan tanggal (update real-time saat misi selesai)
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

  // Data 30 hari terakhir untuk strip tanggal Shift Masuk
  const last30Days = useMemo(() => {
    return Array.from({ length: 30 }, (_, i) => {
      const dateStr = addDaysStr(today, -(29 - i));
      const dayLogs = logsByDate[dateStr] || [];
      return {
        dateStr,
        label: dateStr.slice(8),
        shortMonth: formatShortDateId(dateStr),
        logs: dayLogs,
        counts: countByMode(dayLogs),
        score: calcKustodianScore(dayLogs).score,
      };
    });
  }, [today, logsByDate]);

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

  const selectedDayLogs = logsByDate[selectedShiftDate] || [];
  const selectedRelayLog = allLogsMap[selectedShiftDate] || null;
  const autoHeavyDay = (logsByDate[yesterday] || []).length === 0 || (logsByDate[yesterday] || []).every((h) => h.mode === "low");

  const loadRelayData = async () => {
    setLoading(true);
    try {
      const [{ data: itemRows }, { data: logRows }] = await Promise.all([
        supabase.from("relay_items").select("*").order("sort_order", { ascending: true }).order("created_at", { ascending: true }),
        supabase.from("relay_logs").select("*").order("relay_date", { ascending: false }).limit(35),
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

      {/* PANEL ALGORITMA ANALISA PERKEMBANGAN KUSTODIAN (REAL-TIME) */}
      <div className="glass-card" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <div>
          <h3 style={{ fontSize: "0.95rem", fontWeight: 700 }}>Analisa Perkembangan Kustodian (Update Otomatis)</h3>
          <p className="muted" style={{ fontSize: "0.75rem" }}>
            Rumus Skor Kustodian: <strong style={{ color: "#22c55e" }}>Peak × 3</strong> + <strong style={{ color: "#f97316" }}>Medium × 2</strong> + <strong style={{ color: "#ef4444" }}>Less × 1</strong> (tetap dihargai agar rantai tidak
            pernah nol).
          </p>
        </div>

        <div className="grid-3">
          {/* Hari Ini vs Kemarin */}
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
              Bukti hari ini: {analytics.sToday.peak}P • {analytics.sToday.normal}M • {analytics.sToday.low}L ({analytics.sToday.total} misi)
            </span>
          </div>

          {/* Kemarin vs 2 Hari Lalu */}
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
              Bukti kemarin: {analytics.sYesterday.peak}P • {analytics.sYesterday.normal}M • {analytics.sYesterday.low}L ({analytics.sYesterday.total} misi)
            </span>
          </div>

          {/* Minggu Ini vs Minggu Lalu */}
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

      {/* FASE 1: SHIFT MASUK + RIWAYAT 30 HARI SURAT KUSTODIAN */}
      <div className="glass-card" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
          <div>
            <h3 style={{ fontSize: "0.95rem", fontWeight: 700 }}>1. Shift Masuk — Arsip 30 Hari Surat Kustodian</h3>
            <p className="muted" style={{ fontSize: "0.76rem" }}>
              Klik tanggal mana pun di bawah untuk membaca surat, jumlah Peak/Medium/Less, dan catatan misi hari itu.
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

        {/* STRIP 30 HARI DENGAN KOTAK WARNA KECIL (PEAK / MEDIUM / LESS) */}
        <div
          style={{
            display: "flex",
            gap: 6,
            overflowX: "auto",
            paddingBottom: 6,
          }}
        >
          {last30Days.map((day) => {
            const isSelected = day.dateStr === selectedShiftDate;
            const isTodayCell = day.dateStr === today;
            const hasLogs = day.logs.length > 0;
            return (
              <button
                key={day.dateStr}
                type="button"
                onClick={() => setSelectedShiftDate(day.dateStr)}
                style={{
                  minWidth: 52,
                  padding: "7px 5px",
                  borderRadius: 10,
                  border: isSelected ? "2px solid #f8fafc" : isTodayCell ? "1px dashed #22c55e" : "1px solid rgba(148,163,184,0.2)",
                  background: isSelected ? "rgba(99,102,241,0.28)" : hasLogs ? "rgba(15,23,42,0.85)" : "rgba(15,23,42,0.4)",
                  color: "#f8fafc",
                  cursor: "pointer",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: 4,
                  flexShrink: 0,
                }}
              >
                <span style={{ fontSize: "0.75rem", fontWeight: 800 }}>{day.label}</span>
                <span style={{ fontSize: "0.58rem", color: "#94a3b8" }}>{isTodayCell ? "Kini" : day.shortMonth.split(" ")[1]}</span>
                <div style={{ display: "flex", gap: 2, minHeight: 8 }}>
                  {day.counts.peak > 0 && <span title={`${day.counts.peak} Peak`} style={{ width: 8, height: 8, borderRadius: 2, background: "#22c55e", display: "inline-block" }} />}
                  {day.counts.normal > 0 && <span title={`${day.counts.normal} Medium`} style={{ width: 8, height: 8, borderRadius: 2, background: "#f97316", display: "inline-block" }} />}
                  {day.counts.low > 0 && <span title={`${day.counts.low} Less`} style={{ width: 8, height: 8, borderRadius: 2, background: "#ef4444", display: "inline-block" }} />}
                  {!hasLogs && <span style={{ width: 6, height: 6, borderRadius: 2, background: "rgba(148,163,184,0.25)", display: "inline-block" }} />}
                </div>
              </button>
            );
          })}
        </div>

        {/* SURAT LENGKAP DARI TANGGAL TERPILIH */}
        <div
          className="sub-box"
          style={{
            background: "linear-gradient(145deg, rgba(99,102,241,0.12), rgba(15,23,42,0.65))",
            borderColor: "rgba(99,102,241,0.35)",
          }}
        >
          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 6 }}>
            <span style={{ fontSize: "0.7rem", fontWeight: 700, color: "#a5b4fc", textTransform: "uppercase" }}>
              Surat Kustodian • {formatShortDateId(selectedShiftDate)} ({selectedShiftDate})
            </span>
            <div style={{ display: "flex", gap: 6 }}>
              {(() => {
                const c = countByMode(selectedDayLogs);
                return (
                  <>
                    <span style={{ fontSize: "0.68rem", fontWeight: 700, color: "#86efac" }}>■ {c.peak} Peak</span>
                    <span style={{ fontSize: "0.68rem", fontWeight: 700, color: "#fdba74" }}>■ {c.normal} Medium</span>
                    <span style={{ fontSize: "0.68rem", fontWeight: 700, color: "#fca5a5" }}>■ {c.low} Less</span>
                  </>
                );
              })()}
            </div>
          </div>
          <p
            style={{
              fontSize: "0.86rem",
              marginTop: 10,
              lineHeight: 1.7,
              color: "#e2e8f0",
              whiteSpace: "pre-line",
            }}
          >
            {buildDetailedLetter(selectedShiftDate, selectedDayLogs, customNoteForSelected)}
          </p>
        </div>

        {/* PROTOKOL ANTI-INTING */}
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

      {/* FASE 2: TATA DAPUR BESOK (CHECKLIST) */}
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

      {/* FASE 3: TUTUP SHIFT & KIRIM ESTAFET */}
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
            <button
              key={log.relay_date}
              type="button"
              onClick={() => setSelectedShiftDate(log.relay_date)}
              className="sub-box"
              style={{ display: "flex", flexDirection: "column", gap: 4, textAlign: "left", width: "100%", cursor: "pointer" }}
            >
              <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 6 }}>
                <strong style={{ fontSize: "0.8rem", color: "#f8fafc" }}>{log.relay_date}</strong>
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
