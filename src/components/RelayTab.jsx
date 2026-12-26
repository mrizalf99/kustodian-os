import { useEffect, useState } from "react";
import { supabase } from "../api/supabaseClient";

function getLocalDateStr(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toLocaleDateString("en-CA");
}

function formatMissionList(titles) {
  if (titles.length === 0) return "";
  if (titles.length === 1) return titles[0];
  if (titles.length === 2) return `${titles[0]} dan ${titles[1]}`;
  return `${titles.slice(0, -1).join(", ")}, serta ${titles[titles.length - 1]}`;
}

// Memilih variasi secara konsisten berdasarkan tanggal (berganti otomatis setiap hari)
function pickDailyVariant(arr, seedStr) {
  let hash = 0;
  for (let i = 0; i < seedStr.length; i++) {
    hash = (hash * 31 + seedStr.charCodeAt(i)) % arr.length;
  }
  return arr[Math.abs(hash) % arr.length];
}

function buildYesterdayLetter(yesterdayMissions, customNote, dateSeed = "default") {
  const uniqueTitles = [...new Set(yesterdayMissions.map((m) => m.title))];
  const listText = formatMissionList(uniqueTitles);
  const count = uniqueTitles.length;
  const peakCount = yesterdayMissions.filter((m) => m.mode === "peak").length;
  const lowCount = yesterdayMissions.filter((m) => m.mode === "low").length;

  let openings = [];

  if (count === 0) {
    // Skenario A: Tidak sempat menyelesaikan apa pun kemarin (Anti-Inting & Self-Compassion)
    openings = [
      "Hai, kamu yang bangun hari ini. Maaf ya, di giliranku kemarin aku tidak sempat menyelesaikan satu misi pun. Mungkin harinya terlalu berat, atau tenagaku memang sedang habis. Tolong jangan marah dan jangan ikut merusak harimu karena keadaanku kemarin—aku menyerahkan papan permainan ini padamu untuk dimulai pelan-pelan lagi.",
      "Selamat pagi, rekan satu tim. Kemarin aku benar-benar pulang dengan tangan kosong tanpa satu centang pun. Tapi aku percaya kamu tidak akan menghakimiku. Hari ini kamu tidak perlu menebus semua yang terlewat kemarin sekaligus—cukup 1 langkah paling kecil saja untuk menjaga kita tetap di jalur.",
      "Hai, aku kustodian kemarin. Jujur, kemarin aku tumbang dan tidak berhasil menuntaskan satu misi pun. Tidak apa-apa, manusia bukan mesin. Anggap saja kemarin adalah waktu jeda yang kita butuhkan. Hari ini, gilirannya di tanganmu—mulailah dari yang paling ringan, ya.",
    ];
  } else if (count === 1 || lowCount === yesterdayMissions.length) {
    // Skenario B: Hanya sedikit misi selesai atau semuanya versi ringan (Less)
    openings = [
      `Hai, selamat datang di giliranmu hari ini. Kemarin tenagaku memang terbatas, jadi aku hanya sanggup menyelesaikan ${listText}. Mungkin kelihatannya sedikit, tapi aku sengaja melakukannya supaya rantai kita tidak putus menjadi nol.`,
      `Selamat pagi, kamu yang melanjutkan estafet ini. Maaf ya, kemarin aku tidak sedang di kondisi terbaikku—hanya ${listText} yang berhasil kuamankan. Aku tahu itu belum banyak, tapi setidaknya aku sudah menjaga agar apinya tidak padam untukmu hari ini.`,
      `Hai, giliran kemarin sudah kuselesaikan sebisaku. Aku hanya sempat menuntaskan ${listText}, tapi aku melakukannya dengan penuh usaha agar kamu tidak bangun dengan rasa bersalah dan papan yang benar-benar kosong.`,
    ];
  } else if (peakCount > 0) {
    // Skenario C1: Produktif dengan mode Peak
    openings = [
      `Hai, selamat datang di giliranmu hari ini! Kemarin aku berhasil menuntaskan ${listText}, bahkan sempat berada di mode terbaikku. Aku sengaja merapikan pijakan ini supaya hari ini kamu bisa melangkah dengan lebih ringan.`,
      `Selamat pagi, koki berikutnya. Di giliranku kemarin, aku sudah memasak dan merapikan ${listText} untukmu. Rasanya melelahkan, tapi melihatmu punya awal yang lebih tenang hari ini membuat semuanya terasa sangat layak.`,
    ];
  } else {
    // Skenario C2: Produktif dengan mode Medium / campuran
    openings = [
      `Hai, selamat datang di giliranmu hari ini. Di giliranku kemarin, aku sudah menyelesaikan ${listText}. Mungkin tidak sempurna, tapi aku mengerjakannya supaya hari ini kamu tidak perlu mulai dari nol.`,
      `Selamat pagi, rekan satu tim. Kemarin aku sudah berusaha menjaga ritme dengan menyelesaikan ${listText}. Sekarang, estafetnya kupindahkan ke tanganmu dengan hati yang tenang.`,
    ];
  }

  const cores = [
    "Hari ini, kamu tidak perlu memikirkan masa depan yang masih jauh dan belum tentu terjadi, apalagi menyesali masa lalu yang memang sudah tidak bisa diubah. Cukup fokus pada hari ini saja—satu napas, satu langkah kecil, satu giliran yang ada tepat di depan matamu.",
    "Lepaskan dulu beban minggu depan, dan maafkan apa yang sudah berlalu kemarin. Satu-satunya tempat di mana kamu benar-benar punya kendali adalah hari ini. Tidak usah buru-buru mengejar semuanya sekaligus.",
    "Kamu hanya bertugas menjaga giliran hari ini saja. Biar masa lalu tetap menjadi cerita yang sudah lewat, dan biar masa depan datang pada waktunya. Fokusmu sekarang sederhana: rawat apa yang ada di depanmu hari ini dengan tenang.",
  ];

  const closings = [
    "Aku tidak menuntutmu harus hebat hari ini. Sekadar hadir dan melakukan satu hal kecil saja sudah membuktikan bahwa kita bisa diandalkan. Selamat menjalani giliranmu, ya—aku di sini selalu bangga padamu.",
    "Kalau hari ini terasa berat, tidak masalah untuk memilih versi paling kecil. Yang penting kita tetap melangkah bersama. Terima kasih sudah bangun dan mau berjuang lagi untuk dirimu sendiri hari ini.",
    "Dirimu di masa depan nanti pasti sangat berterima kasih karena hari ini kamu memilih untuk tidak menyerah. Tenang saja, kamu sudah melakukan yang terbaik yang kamu bisa. Semangat untuk giliranmu hari ini!",
  ];

  const opening = pickDailyVariant(openings, dateSeed + "_o");
  const core = pickDailyVariant(cores, dateSeed + "_c");
  const closing = pickDailyVariant(closings, dateSeed + "_e");

  const noteLine = customNote ? `\n\nPesan tambahan dariku kemarin:\n“${customNote}”` : "";

  return `${opening}\n\n${core}\n\n${closing}${noteLine}`;
}

export default function RelayTab({ historyLogs = [], yesterdayNoteFallback = "", onNotify = () => {} }) {
  const today = getLocalDateStr(0);
  const yesterday = getLocalDateStr(-1);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // State checklist
  const [items, setItems] = useState([]);
  const [newItemText, setNewItemText] = useState("");

  // State serah-terima
  const [yesterdayLog, setYesterdayLog] = useState(null);
  const [selfCompassion, setSelfCompassion] = useState(false);
  const [conditionInherited, setConditionInherited] = useState("good"); // 'good' | 'heavy'
  const [antiIntingNote, setAntiIntingNote] = useState("");
  const [tomorrowNote, setTomorrowNote] = useState("");
  const [relayReady, setRelayReady] = useState(false);
  const [recentLogs, setRecentLogs] = useState([]);

  // Ambil riwayat misi kemarin
  const yesterdayMissions = historyLogs.filter((h) => (h.logged_date || h.date) === yesterday);
  const autoHeavyDay = yesterdayMissions.length === 0 || yesterdayMissions.every((h) => h.mode === "low");

  const loadRelayData = async () => {
    setLoading(true);
    try {
      const [{ data: itemRows }, { data: logRows }] = await Promise.all([
        supabase.from("relay_items").select("*").order("sort_order", { ascending: true }).order("created_at", { ascending: true }),
        supabase.from("relay_logs").select("*").order("relay_date", { ascending: false }).limit(7),
      ]);

      if (itemRows) setItems(itemRows);

      if (logRows) {
        setRecentLogs(logRows);
        const yLog = logRows.find((l) => l.relay_date === yesterday);
        const tLog = logRows.find((l) => l.relay_date === today);

        setYesterdayLog(yLog || null);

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
    setRecentLogs((prev) => {
      const filtered = prev.filter((l) => l.relay_date !== today);
      return [payload, ...filtered].slice(0, 7);
    });
    onNotify("Giliran selesai! Diri besok pasti merasa terbantu dan dihargai.");
  };

  const doneCount = items.filter((i) => i.is_done).length;
  const totalCount = items.length;
  const progressPct = totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0;

  const customYesterdayNote = yesterdayLog?.note_for_tomorrow || yesterdayNoteFallback || "";

  return (
    <section style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      {/* HEADER */}
      <div className="glass-card" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "space-between",
            alignItems: "flex-start",
            gap: 10,
          }}
        >
          <div>
            <h2 style={{ fontSize: "1.1rem", fontWeight: 700 }}>Estafet Kustodian (Top Chef Relay)</h2>
            <p className="muted">Kamu hanya memegang kendali di giliran hari ini. Tata dapur sebaik mungkin agar pemain besok bisa langsung lanjut tanpa bingung.</p>
          </div>
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            {relayReady && <span className="pill-badge pill-emerald">✓ Estafet Siap</span>}
            <button className="btn btn-dark" onClick={loadRelayData} disabled={loading}>
              {loading ? "Memuat..." : "Sinkron"}
            </button>
          </div>
        </div>

        {/* PRINSIP 3: PERTANYAAN KUSTODIAN */}
        <div
          className="sub-box"
          style={{
            background: "linear-gradient(135deg, rgba(99,102,241,0.16), rgba(34,197,94,0.08))",
            borderColor: "rgba(99,102,241,0.35)",
          }}
        >
          <span
            style={{
              fontSize: "0.7rem",
              fontWeight: 700,
              color: "#a5b4fc",
              textTransform: "uppercase",
            }}
          >
            Pertanyaan Kustodian Hari Ini
          </span>
          <p
            style={{
              fontSize: "0.9rem",
              marginTop: 6,
              lineHeight: 1.55,
              color: "#f8fafc",
              fontWeight: 500,
            }}
          >
            “Bagaimana saya ingin menjalani hari ini — menyiapkan kondisi yang lebih baik bagi orang yang mewarisi hari esok, atau bersikap hedonis dan meninggalkan kekacauan?”
          </p>
        </div>

        {/* PRINSIP 1: SELF-COMPASSION */}
        <label
          className="check-row"
          style={{
            background: selfCompassion ? "rgba(34,197,94,0.12)" : "rgba(255,255,255,0.03)",
            border: selfCompassion ? "1px solid rgba(34,197,94,0.4)" : "1px solid rgba(255,255,255,0.08)",
            borderRadius: 10,
            padding: "10px 12px",
          }}
        >
          <input type="checkbox" checked={selfCompassion} onChange={(e) => setSelfCompassion(e.target.checked)} />
          <span style={{ fontSize: "0.84rem", color: selfCompassion ? "#86efac" : "#e2e8f0" }}>
            <strong>Niat Self-Compassion:</strong> Diri yang bangun besok adalah sosok berharga yang layak kuperjuangkan kenyamanannya hari ini.
          </span>
        </label>
      </div>

      {/* FASE 1: SHIFT MASUK (SURAT DARI KUSTODIAN KEMARIN & ANTI-INTING) */}
      <div className="glass-card" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 8,
          }}
        >
          <h3 style={{ fontSize: "0.95rem", fontWeight: 700 }}>1. Shift Masuk — Surat dari Kustodian Kemarin</h3>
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

        <div
          className="sub-box"
          style={{
            background: "linear-gradient(145deg, rgba(99,102,241,0.12), rgba(15,23,42,0.5))",
            borderColor: "rgba(99,102,241,0.3)",
          }}
        >
          <span
            style={{
              fontSize: "0.7rem",
              fontWeight: 700,
              color: "#a5b4fc",
              textTransform: "uppercase",
            }}
          >
            Surat dari Kustodian Kemarin ({yesterdayLog ? yesterdayLog.relay_date : yesterday})
          </span>
          <p
            style={{
              fontSize: "0.87rem",
              marginTop: 8,
              lineHeight: 1.7,
              color: "#e2e8f0",
              whiteSpace: "pre-line",
            }}
          >
            {buildYesterdayLetter(yesterdayMissions, customYesterdayNote, yesterday)}
          </p>
        </div>

        {/* PRINSIP 4: ANTI-INTING */}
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
            <span
              style={{
                fontSize: "0.72rem",
                fontWeight: 700,
                color: "#fca5a5",
                textTransform: "uppercase",
              }}
            >
              Protokol Anti-Inting (Jangan Ikut Merusak Papan Permainan)
            </span>
            <p className="muted" style={{ fontSize: "0.82rem", color: "#fecaca" }}>
              Mewarisi meja yang berantakan dari kemarin? Tenang, jangan marah dan jangan ikut hancurkan hari ini. Cukup tulis <strong>1 perbaikan kecil</strong> agar besok lebih stabil.
            </p>
            <input className="input" placeholder="Contoh: Rapikan 1 sudut meja & cukup kerjakan versi Less (2 menit) hari ini." value={antiIntingNote} onChange={(e) => setAntiIntingNote(e.target.value)} />
          </div>
        )}
      </div>

      {/* FASE 2: TATA DAPUR BESOK (CHECKLIST) */}
      <div className="glass-card" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 8,
          }}
        >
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
              <label
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  flex: 1,
                  cursor: "pointer",
                }}
              >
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
              <button
                type="button"
                onClick={() => deleteItem(item.id)}
                title="Hapus langkah"
                style={{
                  background: "none",
                  border: "none",
                  color: "#f87171",
                  cursor: "pointer",
                  fontSize: "0.85rem",
                  padding: "2px 6px",
                }}
              >
                ✕
              </button>
            </div>
          ))}
          {!loading && items.length === 0 && (
            <p className="muted" style={{ fontSize: "0.82rem" }}>
              Belum ada checklist. Tambahkan 1 langkah sederhana untuk meringankan diri besok.
            </p>
          )}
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

        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 10,
          }}
        >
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
            <div key={log.relay_date} className="sub-box" style={{ display: "flex", flexDirection: "column", gap: 4 }}>
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: 6,
                }}
              >
                <strong style={{ fontSize: "0.8rem" }}>{log.relay_date}</strong>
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
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
