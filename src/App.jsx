import { useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "./api/supabaseClient";
import MissionDetailModal from "./components/MissionDetailModal";
import { DEFAULT_STATE } from "./data/seedData";

const STORAGE_KEY = "kustodian_anti_gagal_react_v2";
const ARTICLES_STORAGE_KEY = "kustodian_uploaded_articles_v1";

const MODE_LABELS = {
  peak: { label: "Peak", badge: "pill-emerald", desc: "Versi Penuh", color: "#6ee7b7", border: "rgba(52,211,153,0.4)" },
  normal: { label: "Medium", badge: "pill-indigo", desc: "Versi Standar", color: "#a5b4fc", border: "rgba(129,140,248,0.4)" },
  low: { label: "Less", badge: "pill-amber", desc: "Versi Mikro", color: "#fcd34d", border: "rgba(251,191,36,0.4)" },
};

const REPEAT_OPTIONS = {
  daily: { label: "Repeat Terus (Harian)", short: "Repeat Harian", badge: "pill-emerald" },
  once_today: { label: "1 Hari 1 Kali", short: "1x Saja", badge: "pill-amber" },
  by_date: { label: "Sesuai Tanggal", short: "Terjadwal", badge: "pill-indigo" },
};

const CATEGORIES = ["Kesehatan", "Karya", "Pikiran", "Finansial", "Sosial", "Lainnya"];

const MONTH_NAMES = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
const DAY_HEADERS = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];

const ACCENT_PALETTES = {
  emerald: {
    main: "#34d399",
    light: "#6ee7b7",
    bg1: "rgba(16,185,129,0.28)",
    bg2: "rgba(16,185,129,0.58)",
    bg3: "rgba(52,211,153,0.88)",
    border: "rgba(52,211,153,0.55)",
    glow: "0 0 12px rgba(52,211,153,0.45)",
    textOnHigh: "#062119",
  },
  indigo: {
    main: "#818cf8",
    light: "#a5b4fc",
    bg1: "rgba(99,102,241,0.28)",
    bg2: "rgba(99,102,241,0.58)",
    bg3: "rgba(129,140,248,0.88)",
    border: "rgba(129,140,248,0.55)",
    glow: "0 0 12px rgba(129,140,248,0.45)",
    textOnHigh: "#0f172a",
  },
  amber: {
    main: "#fbbf24",
    light: "#fcd34d",
    bg1: "rgba(245,158,11,0.28)",
    bg2: "rgba(245,158,11,0.58)",
    bg3: "rgba(251,191,36,0.88)",
    border: "rgba(251,191,36,0.55)",
    glow: "0 0 12px rgba(251,191,36,0.45)",
    textOnHigh: "#1e1b0a",
  },
};

// Style khusus agar kata & angka "SUARA" selalu menjadi fokus utama
const SUARA_HERO_NUM_STYLE = {
  fontSize: "clamp(2rem, 6vw, 2.85rem)",
  fontWeight: 900,
  lineHeight: 1,
  letterSpacing: "-0.03em",
  background: "linear-gradient(135deg, #6ee7b7 0%, #34d399 45%, #a5b4fc 100%)",
  WebkitBackgroundClip: "text",
  WebkitTextFillColor: "transparent",
};

const SUARA_HERO_LABEL_STYLE = {
  fontSize: "0.78rem",
  fontWeight: 800,
  letterSpacing: "0.14em",
  textTransform: "uppercase",
  color: "#6ee7b7",
};

const SUARA_CARD_BADGE_STYLE = {
  display: "inline-flex",
  alignItems: "baseline",
  gap: 5,
  padding: "5px 11px",
  borderRadius: 12,
  background: "linear-gradient(135deg, rgba(16,185,129,0.2), rgba(99,102,241,0.14))",
  border: "1px solid rgba(52,211,153,0.4)",
  flexShrink: 0,
};

const INTERACTIVE_CARD_STYLE = {
  cursor: "pointer",
  transition: "border-color 0.2s ease, transform 0.15s ease, background 0.2s ease",
};

// Format YYYY-MM-DD sesuai zona waktu lokal perangkat (WIB)
function getLocalDateStr(dateObj = new Date()) {
  return dateObj.toLocaleDateString("en-CA");
}

function addDays(dateStr, delta) {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + delta);
  return getLocalDateStr(dt);
}

function formatDateId(dateStr) {
  if (!dateStr) return "-";
  const [y, m, d] = dateStr.split("-").map(Number);
  if (!y || !m || !d) return dateStr;
  return `${d} ${MONTH_NAMES[m - 1]} ${y}`;
}

// Hitung statistik konsistensi & peta tanggal dari daftar history_logs
function computeHabitStats(logs = []) {
  const dateCounts = {};
  logs.forEach((item) => {
    if (!item?.date) return;
    dateCounts[item.date] = (dateCounts[item.date] || 0) + (item.suara || 1);
  });

  const sortedDates = Object.keys(dateCounts).sort();
  const activeDays = sortedDates.length;
  const todayStr = getLocalDateStr();
  const yesterdayStr = addDays(todayStr, -1);

  // Streak saat ini (dihitung dari hari ini, atau kemarin jika hari ini belum selesai)
  let currentStreak = 0;
  if (dateCounts[todayStr] || dateCounts[yesterdayStr]) {
    let cursor = dateCounts[todayStr] ? todayStr : yesterdayStr;
    while (dateCounts[cursor]) {
      currentStreak += 1;
      cursor = addDays(cursor, -1);
    }
  }

  // Streak terpanjang
  let longestStreak = 0;
  let running = 0;
  let prev = null;
  sortedDates.forEach((d) => {
    if (prev && addDays(prev, 1) === d) {
      running += 1;
    } else {
      running = 1;
    }
    if (running > longestStreak) longestStreak = running;
    prev = d;
  });

  // Konsistensi 30 hari terakhir
  let activeLast30 = 0;
  for (let i = 0; i < 30; i += 1) {
    if (dateCounts[addDays(todayStr, -i)]) activeLast30 += 1;
  }
  const rate30 = Math.round((activeLast30 / 30) * 100);

  return {
    dateCounts,
    activeDays,
    currentStreak,
    longestStreak,
    activeLast30,
    rate30,
  };
}

// Cek apakah sebuah misi aktif untuk tanggal hari ini
function isMissionForToday(mission, todayStr) {
  const type = mission.repeatType || "daily";
  if (type === "daily") return true;
  if (type === "by_date") return mission.targetDate === todayStr;
  if (type === "once_today") return !mission.targetDate || mission.targetDate === todayStr;
  return true;
}

// Normalisasi objek JSON misi ke format KUSTODIAN
function normalizeImportedMission(raw, index, defaultEnergy) {
  const todayStr = getLocalDateStr();
  const title = String(raw?.title || raw?.judul || raw?.name || "").trim();
  if (!title) return null;

  const rawRepeat = String(raw?.repeatType || raw?.repeat_type || raw?.schedule || "daily").toLowerCase();
  const repeatType = ["daily", "once_today", "by_date"].includes(rawRepeat) ? rawRepeat : "daily";
  const rawDate = String(raw?.targetDate || raw?.target_date || raw?.date || "").trim();
  const targetDate = repeatType === "by_date" ? rawDate || todayStr : repeatType === "once_today" ? rawDate || todayStr : "";

  const full = String(raw?.full || raw?.full_mode || raw?.peak || raw?.versi_penuh || title).trim();
  const standard = String(raw?.standard || raw?.standard_mode || raw?.medium || raw?.versi_standar || full).trim();
  const micro = String(raw?.micro || raw?.micro_mode || raw?.less || raw?.versi_mikro || "Lakukan 2 menit saja").trim();
  const rawCategory = String(raw?.category || raw?.kategori || "Lainnya").trim();
  const category = CATEGORIES.find((c) => c.toLowerCase() === rawCategory.toLowerCase()) || "Lainnya";
  const rawMode = String(raw?.selectedMode || raw?.selected_mode || defaultEnergy || "normal").toLowerCase();
  const selectedMode = ["peak", "normal", "low"].includes(rawMode) ? rawMode : "normal";

  return {
    id: `m_${Date.now()}_${index}_${Math.floor(Math.random() * 1000)}`,
    title,
    identity: String(raw?.identity || raw?.identitas || "Konsisten").trim() || "Konsisten",
    category,
    full,
    standard,
    micro,
    fun: String(raw?.fun || raw?.fun_pivot || raw?.funPivot || "").trim(),
    suara: 0, // Paksa mulai dari 0 agar selalu sinkron dengan history_logs
    selectedMode,
    doneToday: false,
    status: "Belum",
    isDeleted: false,
    deletedAt: null,
    repeatType,
    targetDate,
  };
}

// Konversi baris Supabase -> format state React
function mapMissionFromDb(row) {
  return {
    id: row.id,
    title: row.title || "",
    identity: row.identity || "Konsisten",
    category: row.category || "Lainnya",
    full: row.full_mode || row.title || "",
    standard: row.standard_mode || row.full_mode || row.title || "",
    micro: row.micro_mode || "Lakukan 2 menit saja",
    fun: row.fun_pivot || "",
    suara: row.suara || 0,
    selectedMode: row.selected_mode || "normal",
    doneToday: Boolean(row.done_today),
    status: row.done_today ? (row.selected_mode === "low" ? "Versi Mikro" : "Selesai") : "Belum",
    isDeleted: Boolean(row.is_deleted),
    deletedAt: row.deleted_at || null,
    repeatType: row.repeat_type || "daily",
    targetDate: row.target_date || "",
  };
}

function mapHistoryFromDb(row) {
  const modeKey = row.mode || "normal";
  const modeInfo = MODE_LABELS[modeKey] || MODE_LABELS.normal;
  return {
    id: row.id,
    missionId: row.mission_id,
    title: row.title || "",
    identity: row.identity || "Konsisten",
    category: row.category || "Lainnya",
    mode: modeKey,
    modeLabel: modeInfo.label,
    targetDone: row.target_done || "",
    suara: row.suara || 1,
    date: row.logged_date || "",
    time: row.logged_time || "",
  };
}

function mapArticleFromDb(row) {
  return {
    id: row.id,
    title: row.title || row.file_name || "Artikel",
    fileName: row.file_name || "artikel.html",
    uploadedAt: row.created_at
      ? new Date(row.created_at).toLocaleDateString("id-ID", {
          day: "numeric",
          month: "short",
          year: "numeric",
        })
      : "",
    html: row.html_content || "",
  };
}

// CSS tema gelap + scrollbar minimalis yang otomatis disuntikkan ke setiap artikel HTML yang diupload
const DARK_THEME_OVERRIDE = `
<style id="kustodian-dark-override">
  :root {
    color-scheme: dark !important;
    --background: #0f172a !important;
    --surface-container-low: #1e293b !important;
    --surface-container: #1e293b !important;
    --surface-container-high: #334155 !important;
    --on-surface: #f1f5f9 !important;
    --on-surface-variant: #94a3b8 !important;
    --outline: #475569 !important;
    --outline-variant: #334155 !important;
    --primary: #10b981 !important;
    --on-primary: #062119 !important;
    --primary-container: #064e3b !important;
    --on-primary-container: #d1fae5 !important;
    --secondary: #60a5fa !important;
    --tertiary: #fb923c !important;
    --error: #f87171 !important;
    --on-error: #450a0a !important;
  }
  html, body {
    background-color: #0f172a !important;
    color: #e2e8f0 !important;
    max-width: 100vw !important;
    overflow-x: hidden !important;
  }
  body, main, article, section, header, footer {
    border-color: #334155 !important;
  }
  h1, h2, h3, h4, h5, h6, strong, b {
    color: #f8fafc !important;
  }
  p, li, td, th, figcaption, blockquote {
    color: #cbd5e1 !important;
  }
  a {
    color: #34d399 !important;
  }
  input[type="text"],
  input[type="number"],
  select,
  textarea {
    background-color: #0b1220 !important;
    color: #f1f5f9 !important;
    border-color: #475569 !important;
  }
  .control-panel,
  .vote-log-item,
  .stage-btn,
  .tab-chip {
    background-color: #1e293b !important;
    color: #e2e8f0 !important;
    border-color: #334155 !important;
  }
  .tab-chip[aria-pressed="true"],
  .btn:not(.btn-secondary):not(.btn-accent) {
    background-color: #10b981 !important;
    color: #062119 !important;
    border-color: #10b981 !important;
  }
  .gridline {
    stroke: #334155 !important;
  }
  .baseline,
  .anno-leader {
    stroke: #94a3b8 !important;
  }
  .axis-tick,
  .label-context {
    fill: #94a3b8 !important;
  }
  .anno-text {
    fill: #e2e8f0 !important;
  }

  /* Scrollbar minimalis di dalam iframe artikel */
  * {
    scrollbar-width: thin !important;
    scrollbar-color: rgba(148, 163, 184, 0.25) transparent !important;
  }
  *::-webkit-scrollbar {
    width: 6px !important;
    height: 6px !important;
  }
  *::-webkit-scrollbar-track {
    background: transparent !important;
  }
  *::-webkit-scrollbar-thumb {
    background: rgba(148, 163, 184, 0.25) !important;
    border-radius: 999px !important;
  }
  *::-webkit-scrollbar-thumb:hover {
    background: rgba(52, 211, 153, 0.55) !important;
  }
  *::-webkit-scrollbar-button {
    display: none !important;
    width: 0 !important;
    height: 0 !important;
  }
  *::-webkit-scrollbar-corner {
    background: transparent !important;
  }
</style>
`;

function injectDarkTheme(rawHtml) {
  if (rawHtml.includes('id="kustodian-dark-override"')) return rawHtml;
  if (/<\/head>/i.test(rawHtml)) {
    return rawHtml.replace(/<\/head>/i, `${DARK_THEME_OVERRIDE}\n</head>`);
  }
  return `${DARK_THEME_OVERRIDE}\n${rawHtml}`;
}

function extractTitle(rawHtml, fileName) {
  const match = rawHtml.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  if (match && match[1].trim()) return match[1].trim();
  return fileName
    .replace(/\.(html|htm)$/i, "")
    .replace(/[_-]+/g, " ")
    .trim();
}

/* ---------- KOMPONEN IKON SVG MODERN (ZERO DEPENDENCY) ---------- */
function Icon({ name, size = 18, strokeWidth = 1.9, className = "" }) {
  const props = {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth,
    strokeLinecap: "round",
    strokeLinejoin: "round",
    className,
    style: { flexShrink: 0 },
  };

  switch (name) {
    case "home":
      return (
        <svg {...props}>
          <path d="M3 10.5 12 3l9 7.5" />
          <path d="M5 9.5V20a1 1 0 0 0 1 1h4.5v-6h3v6H18a1 1 0 0 0 1-1V9.5" />
        </svg>
      );
    case "target":
      return (
        <svg {...props}>
          <circle cx="12" cy="12" r="9" />
          <circle cx="12" cy="12" r="5" />
          <circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none" />
        </svg>
      );
    case "history":
      return (
        <svg {...props}>
          <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
          <path d="M3 3v5h5" />
          <path d="M12 7v5l3.5 2" />
        </svg>
      );
    case "relay":
      return (
        <svg {...props}>
          <path d="M17 2l4 4-4 4" />
          <path d="M3 11v-1a4 4 0 0 1 4-4h14" />
          <path d="M7 22l-4-4 4-4" />
          <path d="M21 13v1a4 4 0 0 1-4 4H3" />
        </svg>
      );
    case "debugger":
      return (
        <svg {...props}>
          <path d="M9 3h6" />
          <path d="M10 3v6l-5.2 9.1A2 2 0 0 0 6.5 21h11a2 2 0 0 0 1.7-2.9L14 9V3" />
          <path d="M7.5 15h9" />
        </svg>
      );
    case "identity":
      return (
        <svg {...props}>
          <path d="M12 2l2.4 7.4L22 12l-7.6 2.6L12 22l-2.4-7.4L2 12l7.6-2.6L12 2z" />
        </svg>
      );
    case "more":
      return (
        <svg {...props}>
          <rect x="4" y="4" width="6" height="6" rx="1.5" />
          <rect x="14" y="4" width="6" height="6" rx="1.5" />
          <rect x="4" y="14" width="6" height="6" rx="1.5" />
          <rect x="14" y="14" width="6" height="6" rx="1.5" />
        </svg>
      );
    case "upload":
      return (
        <svg {...props}>
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
          <polyline points="17 8 12 3 7 8" />
          <line x1="12" y1="3" x2="12" y2="15" />
        </svg>
      );
    case "calendar":
      return (
        <svg {...props}>
          <rect x="3" y="4" width="18" height="18" rx="2" />
          <path d="M16 2v4M8 2v4M3 10h18" />
        </svg>
      );
    case "chevron-left":
      return (
        <svg {...props}>
          <path d="m15 18-6-6 6-6" />
        </svg>
      );
    case "chevron-right":
      return (
        <svg {...props}>
          <path d="m9 18 6-6-6-6" />
        </svg>
      );
    case "arrow-left":
      return (
        <svg {...props}>
          <path d="M19 12H5" />
          <path d="m12 19-7-7 7-7" />
        </svg>
      );
    case "maximize":
      return (
        <svg {...props}>
          <path d="M8 3H5a2 2 0 0 0-2 2v3" />
          <path d="M21 8V5a2 2 0 0 0-2-2h-3" />
          <path d="M3 16v3a2 2 0 0 0 2 2h3" />
          <path d="M16 21h3a2 2 0 0 0 2-2v-3" />
        </svg>
      );
    case "minimize":
      return (
        <svg {...props}>
          <path d="M8 3v3a2 2 0 0 1-2 2H3" />
          <path d="M21 8h-3a2 2 0 0 1-2-2V3" />
          <path d="M3 16h3a2 2 0 0 1 2 2v3" />
          <path d="M16 21v-3a2 2 0 0 1 2-2h3" />
        </svg>
      );
    case "trash":
      return (
        <svg {...props}>
          <path d="M3 6h18" />
          <path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2" />
          <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
          <path d="M10 11v6M14 11v6" />
        </svg>
      );
    case "edit":
      return (
        <svg {...props}>
          <path d="M12 20h9" />
          <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5z" />
        </svg>
      );
    case "restore":
      return (
        <svg {...props}>
          <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
          <path d="M3 3v5h5" />
        </svg>
      );
    case "alert":
      return (
        <svg {...props}>
          <path d="M12 9v4" />
          <path d="M12 17h.01" />
          <path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" />
        </svg>
      );
    case "zap":
      return (
        <svg {...props}>
          <path d="M13 2 3 14h7l-1 8 10-12h-7l1-8z" />
        </svg>
      );
    case "activity":
      return (
        <svg {...props}>
          <path d="M22 12h-4l-3 7-6-14-3 7H2" />
        </svg>
      );
    case "battery-low":
      return (
        <svg {...props}>
          <rect x="2" y="7" width="16" height="10" rx="2" />
          <path d="M22 11v2" />
          <path d="M6 10v4" />
        </svg>
      );
    case "shield":
      return (
        <svg {...props}>
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
        </svg>
      );
    case "compass":
      return (
        <svg {...props}>
          <circle cx="12" cy="12" r="9" />
          <polygon points="16.2 7.8 14.1 14.1 7.8 16.2 9.9 9.9 16.2 7.8" />
        </svg>
      );
    case "clock":
      return (
        <svg {...props}>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v5l3 2" />
        </svg>
      );
    case "sparkles":
      return (
        <svg {...props}>
          <path d="M12 3l1.5 4.5L18 9l-4.5 1.5L12 15l-1.5-4.5L6 9l4.5-1.5L12 3z" />
          <path d="M19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8L19 16z" />
        </svg>
      );
    case "users":
      return (
        <svg {...props}>
          <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
          <path d="M16 3.13a4 4 0 0 1 0 7.75" />
        </svg>
      );
    case "check":
      return (
        <svg {...props}>
          <path d="M20 6 9 17l-5-5" />
        </svg>
      );
    case "plus":
      return (
        <svg {...props}>
          <path d="M12 5v14M5 12h14" />
        </svg>
      );
    default:
      return null;
  }
}

function OakSvg({ total }) {
  if (total >= 20) {
    return (
      <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="#34d399" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 22v-7" />
        <path d="M12 15c-4.5 0-8-3-8-7 0-2.5 2-4.5 4.5-4.5 1 0 2 .3 2.8.9A4.5 4.5 0 0 1 15.5 3.5C18 3.5 20 5.5 20 8c0 4-3.5 7-8 7Z" />
      </svg>
    );
  }
  if (total >= 10) {
    return (
      <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="#6ee7b7" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 22v-9" />
        <path d="M12 13C12 8.5 8.5 5 4 5c0 4.5 3.5 8 8 8Z" />
        <path d="M12 13c0-4.5 3.5-8 8-8 0 4.5-3.5 8-8 8Z" />
      </svg>
    );
  }
  return (
    <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="#fbbf24" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 3c-1.5 1-2 2.5-2 3.5h4c0-1-.5-2.5-2-3.5Z" />
      <path d="M6 9a6 6 0 0 1 12 0c0 4.5-3 8.5-6 11-3-2.5-6-6.5-6-11Z" />
      <path d="M6 9h12" />
    </svg>
  );
}

/* ---------- MINI STRIP 7 HARI TERAKHIR (UNTUK KARTU MISI & IDENTITAS) ---------- */
function MiniHabitStrip({ logs, accent = "emerald" }) {
  const palette = ACCENT_PALETTES[accent] || ACCENT_PALETTES.emerald;
  const stats = useMemo(() => computeHabitStats(logs), [logs]);
  const todayStr = getLocalDateStr();
  const last7 = Array.from({ length: 7 }, (_, idx) => {
    const dStr = addDays(todayStr, idx - 6);
    return {
      date: dStr,
      count: stats.dateCounts[dStr] || 0,
      isToday: dStr === todayStr,
    };
  });

  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, width: "100%" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
        {last7.map((d) => {
          const active = d.count > 0;
          return (
            <span
              key={d.date}
              title={`${formatDateId(d.date)}: ${d.count} suara`}
              style={{
                width: 11,
                height: 11,
                borderRadius: 3,
                background: d.count >= 3 ? palette.bg3 : d.count === 2 ? palette.bg2 : active ? palette.bg1 : "rgba(148,163,184,0.12)",
                border: active ? `1px solid ${palette.border}` : d.isToday ? "1px dashed rgba(248,250,252,0.45)" : "1px solid rgba(148,163,184,0.16)",
                boxShadow: active ? `0 0 6px ${palette.bg2}` : "none",
                display: "inline-block",
              }}
            />
          );
        })}
      </div>
      <span style={{ fontSize: "0.68rem", color: stats.currentStreak > 0 ? palette.light : "var(--muted)", fontWeight: 600 }}>{stats.currentStreak > 0 ? `Streak ${stats.currentStreak} hari` : "7 hari terakhir"}</span>
    </div>
  );
}

/* ---------- PELACAK HABIT KALENDER BULANAN (DI DALAM MODAL) ---------- */
function HabitTrackerGrid({ logs, accent = "emerald" }) {
  const palette = ACCENT_PALETTES[accent] || ACCENT_PALETTES.emerald;
  const stats = useMemo(() => computeHabitStats(logs), [logs]);
  const todayStr = getLocalDateStr();
  const now = new Date();

  const [viewYear, setViewYear] = useState(now.getFullYear());
  const [viewMonth, setViewMonth] = useState(now.getMonth()); // 0..11
  const [selectedDate, setSelectedDate] = useState(todayStr);

  const firstDayJs = new Date(viewYear, viewMonth, 1).getDay(); // 0=Min, 1=Sen, ...
  const mondayOffset = (firstDayJs + 6) % 7;
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

  const cells = [];
  for (let i = 0; i < mondayOffset; i += 1) cells.push(null);
  for (let day = 1; day <= daysInMonth; day += 1) {
    const mm = String(viewMonth + 1).padStart(2, "0");
    const dd = String(day).padStart(2, "0");
    const dateStr = `${viewYear}-${mm}-${dd}`;
    cells.push({ day, dateStr, count: stats.dateCounts[dateStr] || 0 });
  }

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

  const selectedCount = stats.dateCounts[selectedDate] || 0;

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: 12,
        padding: "14px",
        borderRadius: 14,
        background: "rgba(2,6,23,0.45)",
        border: `1px solid ${palette.border}`,
      }}
    >
      {/* Header Pelacak */}
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <span style={{ color: palette.light, display: "inline-flex" }}>
            <Icon name="calendar" size={15} />
          </span>
          <span style={{ fontSize: "0.74rem", fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.08em", color: "#f8fafc" }}>Pelacak Konsistensi</span>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <button type="button" className="icon-action-btn" onClick={goPrevMonth} title="Bulan sebelumnya" style={{ width: 28, height: 28 }}>
            <Icon name="chevron-left" size={14} />
          </button>
          <span style={{ fontSize: "0.8rem", fontWeight: 700, color: "#e2e8f0", minWidth: 112, textAlign: "center" }}>
            {MONTH_NAMES[viewMonth]} {viewYear}
          </span>
          <button type="button" className="icon-action-btn" onClick={goNextMonth} title="Bulan berikutnya" style={{ width: 28, height: 28 }}>
            <Icon name="chevron-right" size={14} />
          </button>
        </div>
      </div>

      {/* 4 Kartu Statistik Konsistensi */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(95px, 1fr))", gap: 8 }}>
        <div style={{ padding: "8px 10px", borderRadius: 10, background: "rgba(15,23,42,0.8)", border: "1px solid rgba(148,163,184,0.16)" }}>
          <div style={{ fontSize: "0.62rem", color: "var(--muted)", textTransform: "uppercase", fontWeight: 700 }}>Streak Kini</div>
          <div style={{ fontSize: "1.15rem", fontWeight: 900, color: palette.light, marginTop: 2 }}>
            {stats.currentStreak} <span style={{ fontSize: "0.68rem", fontWeight: 600, color: "#cbd5e1" }}>hari</span>
          </div>
        </div>
        <div style={{ padding: "8px 10px", borderRadius: 10, background: "rgba(15,23,42,0.8)", border: "1px solid rgba(148,163,184,0.16)" }}>
          <div style={{ fontSize: "0.62rem", color: "var(--muted)", textTransform: "uppercase", fontWeight: 700 }}>Terpanjang</div>
          <div style={{ fontSize: "1.15rem", fontWeight: 900, color: "#f8fafc", marginTop: 2 }}>
            {stats.longestStreak} <span style={{ fontSize: "0.68rem", fontWeight: 600, color: "#cbd5e1" }}>hari</span>
          </div>
        </div>
        <div style={{ padding: "8px 10px", borderRadius: 10, background: "rgba(15,23,42,0.8)", border: "1px solid rgba(148,163,184,0.16)" }}>
          <div style={{ fontSize: "0.62rem", color: "var(--muted)", textTransform: "uppercase", fontWeight: 700 }}>Hari Aktif</div>
          <div style={{ fontSize: "1.15rem", fontWeight: 900, color: "#f8fafc", marginTop: 2 }}>
            {stats.activeDays} <span style={{ fontSize: "0.68rem", fontWeight: 600, color: "#cbd5e1" }}>total</span>
          </div>
        </div>
        <div style={{ padding: "8px 10px", borderRadius: 10, background: "rgba(15,23,42,0.8)", border: "1px solid rgba(148,163,184,0.16)" }}>
          <div style={{ fontSize: "0.62rem", color: "var(--muted)", textTransform: "uppercase", fontWeight: 700 }}>30 Hari</div>
          <div style={{ fontSize: "1.15rem", fontWeight: 900, color: palette.light, marginTop: 2 }}>{stats.rate30}%</div>
        </div>
      </div>

      {/* Header Hari */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 5, textAlign: "center" }}>
        {DAY_HEADERS.map((h) => (
          <div key={h} style={{ fontSize: "0.65rem", fontWeight: 700, color: "var(--muted)", paddingBottom: 2 }}>
            {h}
          </div>
        ))}

        {cells.map((cell, idx) => {
          if (!cell) return <div key={`empty_${idx}`} />;
          const active = cell.count > 0;
          const isToday = cell.dateStr === todayStr;
          const isSelected = cell.dateStr === selectedDate;
          const bg = cell.count >= 3 ? palette.bg3 : cell.count === 2 ? palette.bg2 : active ? palette.bg1 : "rgba(30,41,59,0.55)";
          const textColor = cell.count >= 3 ? palette.textOnHigh : active ? "#f8fafc" : "#64748b";

          return (
            <button
              key={cell.dateStr}
              type="button"
              onClick={() => setSelectedDate(cell.dateStr)}
              title={`${formatDateId(cell.dateStr)}: ${cell.count} suara`}
              style={{
                aspectRatio: "1 / 1",
                minHeight: 32,
                borderRadius: 8,
                border: isSelected ? "2px solid #f8fafc" : active ? `1px solid ${palette.border}` : isToday ? `1px dashed ${palette.light}` : "1px solid rgba(148,163,184,0.12)",
                background: bg,
                boxShadow: active ? palette.glow : "none",
                color: textColor,
                fontSize: "0.75rem",
                fontWeight: active || isToday ? 800 : 500,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                cursor: "pointer",
                padding: 0,
                transition: "transform 0.12s ease, box-shadow 0.2s ease",
              }}
            >
              <span>{cell.day}</span>
              {cell.count > 1 && <span style={{ fontSize: "0.52rem", lineHeight: 1, opacity: 0.9 }}>{cell.count}x</span>}
            </button>
          );
        })}
      </div>

      {/* Info Tanggal Terpilih */}
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 8,
          fontSize: "0.75rem",
          paddingTop: 6,
          borderTop: "1px solid rgba(148,163,184,0.14)",
        }}
      >
        <span style={{ color: "#e2e8f0" }}>
          <strong>{formatDateId(selectedDate)}</strong>: {selectedCount > 0 ? <span style={{ color: palette.light, fontWeight: 700 }}>{selectedCount} suara terselesaikan</span> : <span className="muted">Belum ada catatan selesai</span>}
        </span>
        <span className="muted" style={{ fontSize: "0.68rem" }}>
          {stats.activeLast30}/30 hari aktif bulan ini
        </span>
      </div>
    </div>
  );
}

/* ---------- KOMPONEN DETAIL MISI RINGKAS DI DALAM MODAL ---------- */
function MissionSpecGrid({ mission }) {
  if (!mission) return null;
  const rInfo = REPEAT_OPTIONS[mission.repeatType || "daily"] || REPEAT_OPTIONS.daily;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
        <span className="pill-badge pill-indigo" style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
          <Icon name="identity" size={11} /> {mission.identity}
        </span>
        {mission.category && <span className="pill-badge pill-category">{mission.category}</span>}
        <span className={`pill-badge ${rInfo.badge}`} style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
          <Icon name={mission.repeatType === "by_date" ? "calendar" : "relay"} size={11} />
          {mission.repeatType === "by_date" && mission.targetDate ? mission.targetDate : rInfo.label}
        </span>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 8 }}>
        <div style={{ padding: "8px 10px", borderRadius: 10, background: "rgba(16,185,129,0.08)", border: "1px solid rgba(52,211,153,0.2)" }}>
          <div style={{ fontSize: "0.65rem", fontWeight: 700, color: "#6ee7b7", textTransform: "uppercase", letterSpacing: "0.06em" }}>Peak (Penuh)</div>
          <div style={{ fontSize: "0.78rem", color: "#e2e8f0", marginTop: 2 }}>{mission.full || "-"}</div>
        </div>
        <div style={{ padding: "8px 10px", borderRadius: 10, background: "rgba(99,102,241,0.08)", border: "1px solid rgba(129,140,248,0.2)" }}>
          <div style={{ fontSize: "0.65rem", fontWeight: 700, color: "#a5b4fc", textTransform: "uppercase", letterSpacing: "0.06em" }}>Medium (Standar)</div>
          <div style={{ fontSize: "0.78rem", color: "#e2e8f0", marginTop: 2 }}>{mission.standard || "-"}</div>
        </div>
        <div style={{ padding: "8px 10px", borderRadius: 10, background: "rgba(245,158,11,0.08)", border: "1px solid rgba(251,191,36,0.2)" }}>
          <div style={{ fontSize: "0.65rem", fontWeight: 700, color: "#fcd34d", textTransform: "uppercase", letterSpacing: "0.06em" }}>Less (Mikro)</div>
          <div style={{ fontSize: "0.78rem", color: "#e2e8f0", marginTop: 2 }}>{mission.micro || "-"}</div>
        </div>
      </div>

      {mission.fun && (
        <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: "0.76rem", color: "#c7d2fe", padding: "6px 10px", borderRadius: 10, background: "rgba(99,102,241,0.08)" }}>
          <Icon name="sparkles" size={13} />
          <span>Fun Pivot: {mission.fun}</span>
        </div>
      )}
    </div>
  );
}

export default function App() {
  const [state, setState] = useState(() => {
    const today = getLocalDateStr();
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : DEFAULT_STATE;
      const isNewDay = parsed.lastResetDate && parsed.lastResetDate !== today;

      const missions = (parsed.missions || DEFAULT_STATE.missions).map((m) => {
        const repeatType = m.repeatType || "daily";
        if (isNewDay && repeatType === "daily" && (m.doneToday || m.status === "Selesai" || m.status === "Versi Mikro")) {
          return { ...m, repeatType, doneToday: false, status: "Belum" };
        }
        return { ...m, repeatType, targetDate: m.targetDate || "" };
      });

      return {
        ...DEFAULT_STATE,
        ...parsed,
        missions,
        trash: parsed.trash || [],
        history: parsed.history || [],
        lastResetDate: today,
      };
    } catch {
      return { ...DEFAULT_STATE, trash: [], history: [], lastResetDate: today };
    }
  });

  const [tab, setTab] = useState("home");
  const [missionFilter, setMissionFilter] = useState("today"); // today | done | all
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [toast, setToast] = useState("");
  const [showSystem, setShowSystem] = useState(true);
  const [syncStatus, setSyncStatus] = useState("loading"); // loading | synced | error

  // Modals
  const [timerModal, setTimerModal] = useState(null);
  const [timerLeft, setTimerLeft] = useState(180);
  const [timerRun, setTimerRun] = useState(false);

  const [funModal, setFunModal] = useState(null);
  const [funInput, setFunInput] = useState("");

  const [editModal, setEditModal] = useState(null);
  const [deleteConfirm, setDeleteConfirm] = useState(null);
  const [detailModal, setDetailModal] = useState(null);

  // Modal Drill-Down Detail Suara + Pelacak Habit (Mode Peak/Medium/Less, Rincian Misi, Identitas)
  const [suaraDrawer, setSuaraDrawer] = useState(null); // { type: 'mode'|'mission'|'identity', key, prev? }

  const [addOpen, setAddOpen] = useState(false);
  const [newMission, setNewMission] = useState({
    title: "",
    identity: "",
    category: "Lainnya",
    full: "",
    standard: "",
    micro: "",
    fun: "",
    repeatType: "daily",
    targetDate: getLocalDateStr(),
  });

  const [tomorrowNote, setTomorrowNote] = useState("");
  const [triggerForm, setTriggerForm] = useState({ cue: "", old: "", solution: "" });
  const [tribeInput, setTribeInput] = useState("");

  const missionJsonInputRef = useRef(null);
  const articleInputRef = useRef(null);
  const [articles, setArticles] = useState(() => {
    try {
      const saved = localStorage.getItem(ARTICLES_STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [activeArticle, setActiveArticle] = useState(null);
  const [articleFullscreen, setArticleFullscreen] = useState(false);

  const notify = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(""), 3200);
  };

  useEffect(() => {
    try {
      localStorage.setItem(ARTICLES_STORAGE_KEY, JSON.stringify(articles));
    } catch {
      notify("Penyimpanan browser penuh. Hapus beberapa artikel lama.");
    }
  }, [articles]);

  useEffect(() => {
    if (!activeArticle && !suaraDrawer) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [activeArticle, suaraDrawer]);

  const openArticleReader = (article) => {
    setActiveArticle(article);
    setArticleFullscreen(window.innerWidth <= 768);
  };

  const closeArticleReader = () => {
    setActiveArticle(null);
    setArticleFullscreen(false);
  };

  // Import Misi dari File JSON (1 objek atau array banyak misi)
  const handleImportMissionJson = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const parsed = JSON.parse(String(reader.result || ""));
        const list = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.missions) ? parsed.missions : [parsed];

        const normalized = list.map((item, idx) => normalizeImportedMission(item, idx, state.energy)).filter(Boolean);

        if (normalized.length === 0) {
          notify("File JSON tidak berisi misi valid (minimal harus ada field 'title').");
          return;
        }

        setState((prev) => ({
          ...prev,
          missions: [...prev.missions, ...normalized],
        }));

        const dbPayload = normalized.map((m) => ({
          id: m.id,
          title: m.title,
          identity: m.identity,
          category: m.category,
          full_mode: m.full,
          standard_mode: m.standard,
          micro_mode: m.micro,
          fun_pivot: m.fun,
          suara: 0,
          selected_mode: m.selectedMode,
          done_today: false,
          is_deleted: false,
          repeat_type: m.repeatType,
          target_date: m.repeatType === "daily" ? null : m.targetDate || getLocalDateStr(),
        }));

        const { error } = await supabase.from("missions").insert(dbPayload);
        if (error) {
          console.error("Gagal import misi JSON ke Supabase:", error);
          notify(`${normalized.length} misi masuk lokal, gagal sync Supabase: ${error.message}`);
          setSyncStatus("error");
          return;
        }

        setSyncStatus("synced");
        notify(`Berhasil mengimpor ${normalized.length} misi dari JSON ke Supabase!`);
      } catch (err) {
        console.error("Error parsing JSON:", err);
        notify("Format file JSON tidak valid. Pastikan sintaks JSON benar.");
      }
    };
    reader.onerror = () => notify("Gagal membaca file JSON.");
    reader.readAsText(file);
    e.target.value = "";
  };

  const handleUploadArticle = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!/\.html?$/i.test(file.name)) {
      notify("Format harus file .html atau .htm");
      e.target.value = "";
      return;
    }

    const reader = new FileReader();
    reader.onload = async () => {
      const rawHtml = String(reader.result || "");
      const themedHtml = injectDarkTheme(rawHtml);
      const newArticle = {
        id: "art_" + Date.now(),
        title: extractTitle(rawHtml, file.name),
        fileName: file.name,
        uploadedAt: new Date().toLocaleDateString("id-ID", {
          day: "numeric",
          month: "short",
          year: "numeric",
        }),
        html: themedHtml,
      };

      setArticles((prev) => [newArticle, ...prev]);
      openArticleReader(newArticle);

      const { error } = await supabase.from("articles").insert({
        id: newArticle.id,
        title: newArticle.title,
        file_name: newArticle.fileName,
        html_content: newArticle.html,
      });

      if (error) {
        console.error("Gagal simpan artikel ke Supabase:", error);
        notify("Tersimpan lokal, gagal kirim artikel ke Supabase.");
        return;
      }

      notify(`Artikel "${newArticle.title}" tersimpan di Supabase (Mode Gelap)!`);
    };
    reader.onerror = () => notify("Gagal membaca file HTML.");
    reader.readAsText(file);
    e.target.value = "";
  };

  const handleDeleteArticle = async (id, e) => {
    e.stopPropagation();
    setArticles((prev) => prev.filter((item) => item.id !== id));
    if (activeArticle?.id === id) closeArticleReader();

    const { error } = await supabase.from("articles").delete().eq("id", id);
    if (error) {
      console.error("Gagal hapus artikel di Supabase:", error);
      notify("Gagal menghapus artikel di Supabase.");
      return;
    }

    notify("Artikel dihapus dari Supabase.");
  };

  const loadFromSupabase = async () => {
    try {
      const [missionsRes, historyRes, articlesRes] = await Promise.all([
        supabase.from("missions").select("*").order("created_at", { ascending: true }),
        supabase.from("history_logs").select("*").order("created_at", { ascending: false }).limit(1000),
        supabase.from("articles").select("*").order("created_at", { ascending: false }),
      ]);

      if (missionsRes.error) throw missionsRes.error;
      if (historyRes.error) throw historyRes.error;
      if (articlesRes.error) throw articlesRes.error;

      const allMissions = (missionsRes.data || []).map(mapMissionFromDb);
      const trashMissions = allMissions.filter((m) => m.isDeleted);
      const mappedHistory = (historyRes.data || []).map(mapHistoryFromDb);
      const mappedArticles = (articlesRes.data || []).map(mapArticleFromDb);

      // Sinkronisasi reset harian berbasis history_logs (anti nyangkut lintas hari/perangkat)
      const currentToday = getLocalDateStr();
      const doneTodayIds = new Set(mappedHistory.filter((h) => h.date === currentToday).map((h) => h.missionId));

      const idsToReset = [];
      const activeMissions = allMissions
        .filter((m) => !m.isDeleted)
        .map((m) => {
          const isDaily = (m.repeatType || "daily") === "daily";
          if (isDaily && m.doneToday && !doneTodayIds.has(m.id)) {
            idsToReset.push(m.id);
            return { ...m, doneToday: false, status: "Belum" };
          }
          return m;
        });

      if (idsToReset.length > 0) {
        supabase
          .from("missions")
          .update({ done_today: false })
          .in("id", idsToReset)
          .then(({ error }) => {
            if (error) console.error("Gagal auto-reset misi harian di Supabase:", error);
          });
      }

      setState((prev) => ({
        ...prev,
        missions: activeMissions,
        trash: trashMissions,
        history: mappedHistory,
        lastResetDate: currentToday,
      }));
      setArticles(mappedArticles);
      setSyncStatus("synced");
    } catch (err) {
      console.error("Gagal memuat dari Supabase:", err);
      setSyncStatus("error");
      notify("Gagal sinkron Supabase: " + (err?.message || "cek koneksi/env"));
    }
  };

  useEffect(() => {
    loadFromSupabase();
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {}
  }, [state]);

  // Auto-reset tiap pergantian hari (hanya mereset misi tipe 'daily')
  useEffect(() => {
    const checkDailyReset = () => {
      const today = getLocalDateStr();
      setState((prev) => {
        if (prev.lastResetDate === today) return prev;
        const resetMissions = prev.missions.map((m) => ((m.repeatType || "daily") === "daily" && (m.doneToday || m.status === "Selesai" || m.status === "Versi Mikro") ? { ...m, doneToday: false, status: "Belum" } : m));

        supabase
          .from("missions")
          .update({ done_today: false })
          .eq("done_today", true)
          .eq("repeat_type", "daily")
          .then(({ error }) => {
            if (error) console.error("Gagal reset harian di Supabase:", error);
          });

        setToast("Hari baru! Misi repeat harian siap dikerjakan kembali.");
        setTimeout(() => setToast(""), 3000);
        return { ...prev, missions: resetMissions, lastResetDate: today };
      });
    };

    const interval = setInterval(checkDailyReset, 60 * 1000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (!timerRun || !timerModal) return;
    const t = setInterval(() => {
      setTimerLeft((s) => {
        if (s <= 1) {
          setTimerRun(false);
          setTimerModal(null);
          notify("Hambatan awal berhasil dilewati! Momentum sudah terbentuk.");
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [timerRun, timerModal]);

  const historyList = state.history || [];
  const trashList = state.trash || [];

  // SATU-SATUNYA SUMBER KEBENARAN: semua riwayat & angka suara dihitung langsung dari history_logs
  const getMissionLogs = (mission) => historyList.filter((item) => item.missionId === mission.id || item.title === mission.title);

  const getMissionSuara = (mission) => getMissionLogs(mission).reduce((sum, item) => sum + (item.suara || 1), 0);

  // Total suara global dihitung langsung dari history_logs
  const totalSuara = historyList.reduce((sum, item) => sum + (item.suara || 1), 0);
  const stage = totalSuara >= 20 ? "Oak (Pohon Ek Kokoh)" : totalSuara >= 10 ? "Sapling (Tunas Ek)" : "Acorn (Biji Ek)";
  const pct = totalSuara >= 20 ? 100 : totalSuara >= 10 ? Math.min(100, ((totalSuara - 10) / 10) * 100) : Math.min(100, (totalSuara / 10) * 100);

  const openTimer = (title, seconds, subtitle) => {
    setTimerRun(false);
    setTimerLeft(seconds);
    setTimerModal({ title, seconds, subtitle });
  };

  const fmtTime = (s) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;

  const setMissionMode = async (id, mode) => {
    setState((prev) => ({
      ...prev,
      missions: prev.missions.map((m) => (m.id === id ? { ...m, selectedMode: mode } : m)),
    }));

    const { error } = await supabase.from("missions").update({ selected_mode: mode }).eq("id", id);
    if (error) console.error("Gagal ubah mode di Supabase:", error);
  };

  const completeMission = async (id) => {
    const target = state.missions.find((m) => m.id === id);
    if (!target) return;

    const repeatType = target.repeatType || "daily";
    if (repeatType === "once_today" && target.doneToday) {
      notify("Misi ini bertipe 1 Hari 1 Kali dan sudah selesai.");
      return;
    }

    const currentMode = target.selectedMode || state.energy || "normal";
    const modeInfo = MODE_LABELS[currentMode] || MODE_LABELS.normal;
    const targetDone = currentMode === "peak" ? target.full : currentMode === "low" ? target.micro : target.standard || target.full;

    const now = new Date();
    const dateStr = getLocalDateStr(now);
    const timeStr = now.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });

    // Hitung suara baru dari history_logs agar kolom missions.suara tetap sejajar
    const nextSuara = getMissionSuara(target) + 1;
    const nextStatus = currentMode === "low" ? "Versi Mikro" : "Selesai";

    const logEntry = {
      id: "log_" + Date.now(),
      missionId: target.id,
      title: target.title,
      identity: target.identity,
      category: target.category || "Lainnya",
      mode: currentMode,
      modeLabel: modeInfo.label,
      targetDone,
      suara: 1,
      date: dateStr,
      time: timeStr,
    };

    setState((prev) => ({
      ...prev,
      missions: prev.missions.map((m) => (m.id === id ? { ...m, suara: nextSuara, status: nextStatus, doneToday: true } : m)),
      history: [logEntry, ...(prev.history || [])],
      lastResetDate: dateStr,
    }));

    const [updateRes, logRes] = await Promise.all([
      supabase
        .from("missions")
        .update({
          suara: nextSuara,
          done_today: true,
          selected_mode: currentMode,
        })
        .eq("id", target.id),
      supabase.from("history_logs").insert({
        id: logEntry.id,
        mission_id: target.id,
        title: target.title,
        identity: target.identity,
        category: target.category || "Lainnya",
        mode: currentMode,
        target_done: targetDone,
        suara: 1,
        logged_date: dateStr,
        logged_time: timeStr,
      }),
    ]);

    if (updateRes.error || logRes.error) {
      console.error("Gagal simpan selesai ke Supabase:", updateRes.error || logRes.error);
      notify("Tersimpan lokal, tapi gagal kirim ke Supabase!");
      setSyncStatus("error");
      return;
    }

    setSyncStatus("synced");
    notify(`+1 SUARA (${modeInfo.label}) untuk "${target.identity}" tersimpan!`);
  };

  const submitMission = async (e) => {
    e.preventDefault();
    if (!newMission.title.trim()) return;

    const todayStr = getLocalDateStr();
    const repeatType = newMission.repeatType || "daily";
    const targetDate = repeatType === "by_date" ? newMission.targetDate || todayStr : repeatType === "once_today" ? todayStr : null;

    const newItem = {
      id: "m_" + Date.now(),
      title: newMission.title.trim(),
      identity: newMission.identity.trim() || "Konsisten",
      category: newMission.category || "Lainnya",
      full: newMission.full.trim() || newMission.title.trim(),
      standard: newMission.standard.trim() || newMission.full.trim() || newMission.title.trim(),
      micro: newMission.micro.trim() || "Lakukan 2 menit saja",
      fun: newMission.fun.trim(),
      suara: 0,
      selectedMode: state.energy || "normal",
      status: "Belum",
      doneToday: false,
      repeatType,
      targetDate: targetDate || "",
    };

    setState((prev) => ({ ...prev, missions: [...prev.missions, newItem] }));
    setNewMission({
      title: "",
      identity: "",
      category: "Lainnya",
      full: "",
      standard: "",
      micro: "",
      fun: "",
      repeatType: "daily",
      targetDate: todayStr,
    });
    setAddOpen(false);

    const { error } = await supabase.from("missions").insert({
      id: newItem.id,
      title: newItem.title,
      identity: newItem.identity,
      category: newItem.category,
      full_mode: newItem.full,
      standard_mode: newItem.standard,
      micro_mode: newItem.micro,
      fun_pivot: newItem.fun,
      suara: 0,
      selected_mode: newItem.selectedMode,
      done_today: false,
      is_deleted: false,
      repeat_type: newItem.repeatType,
      target_date: targetDate,
    });

    if (error) {
      console.error("Gagal tambah misi ke Supabase:", error);
      notify("Gagal simpan misi ke Supabase: " + error.message);
      setSyncStatus("error");
      return;
    }

    setSyncStatus("synced");
    notify("Misi baru berhasil disimpan ke Supabase!");
  };

  const openEditMission = (m) => {
    setEditModal({
      id: m.id,
      title: m.title || "",
      identity: m.identity || "",
      category: m.category || "Lainnya",
      full: m.full || "",
      standard: m.standard || m.full || "",
      micro: m.micro || "",
      fun: m.fun || "",
      repeatType: m.repeatType || "daily",
      targetDate: m.targetDate || getLocalDateStr(),
    });
  };

  const submitEditMission = async (e) => {
    e.preventDefault();
    if (!editModal || !editModal.title.trim()) return;

    const repeatType = editModal.repeatType || "daily";
    const targetDate = repeatType === "by_date" ? editModal.targetDate || getLocalDateStr() : repeatType === "once_today" ? editModal.targetDate || getLocalDateStr() : null;

    const updated = {
      title: editModal.title.trim(),
      identity: editModal.identity.trim() || "Konsisten",
      category: editModal.category || "Lainnya",
      full: editModal.full.trim() || editModal.title.trim(),
      standard: editModal.standard.trim() || editModal.full.trim() || editModal.title.trim(),
      micro: editModal.micro.trim() || "Lakukan 2 menit saja",
      fun: editModal.fun.trim(),
      repeatType,
      targetDate: targetDate || "",
    };

    setState((prev) => ({
      ...prev,
      missions: prev.missions.map((m) => (m.id === editModal.id ? { ...m, ...updated } : m)),
    }));
    const editId = editModal.id;
    setEditModal(null);

    const { error } = await supabase
      .from("missions")
      .update({
        title: updated.title,
        identity: updated.identity,
        category: updated.category,
        full_mode: updated.full,
        standard_mode: updated.standard,
        micro_mode: updated.micro,
        fun_pivot: updated.fun,
        repeat_type: updated.repeatType,
        target_date: targetDate,
      })
      .eq("id", editId);

    if (error) {
      console.error("Gagal edit misi di Supabase:", error);
      notify("Gagal perbarui di Supabase: " + error.message);
      setSyncStatus("error");
      return;
    }

    setSyncStatus("synced");
    notify("Perubahan misi tersimpan di Supabase!");
  };

  const moveMissionToTrash = async (mission) => {
    const deletedAt = new Date().toLocaleString("id-ID", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });

    setState((prev) => ({
      ...prev,
      missions: prev.missions.filter((m) => m.id !== mission.id),
      trash: [{ ...mission, isDeleted: true, deletedAt }, ...(prev.trash || [])],
    }));
    setDeleteConfirm(null);

    const { error } = await supabase.from("missions").update({ is_deleted: true, deleted_at: deletedAt }).eq("id", mission.id);

    if (error) {
      console.error("Gagal pindah ke sampah di Supabase:", error);
      notify("Gagal sinkron sampah ke Supabase.");
      return;
    }

    notify(`"${mission.title}" dipindahkan ke Tempat Sampah.`);
  };

  const restoreMission = async (id) => {
    const item = (state.trash || []).find((t) => t.id === id);
    if (!item) return;

    setState((prev) => ({
      ...prev,
      trash: (prev.trash || []).filter((t) => t.id !== id),
      missions: [...prev.missions, { ...item, isDeleted: false, deletedAt: null }],
    }));

    const { error } = await supabase.from("missions").update({ is_deleted: false, deleted_at: null }).eq("id", id);

    if (error) {
      console.error("Gagal pulihkan misi di Supabase:", error);
      notify("Gagal pulihkan di Supabase.");
      return;
    }

    notify(`"${item.title}" berhasil dipulihkan ke Daftar Misi!`);
  };

  const deletePermanently = async (mission) => {
    setState((prev) => ({
      ...prev,
      trash: (prev.trash || []).filter((t) => t.id !== mission.id),
    }));
    setDeleteConfirm(null);

    const { error } = await supabase.from("missions").delete().eq("id", mission.id);
    if (error) {
      console.error("Gagal hapus permanen di Supabase:", error);
      notify("Gagal hapus permanen di Supabase.");
      return;
    }

    notify(`"${mission.title}" telah dihapus secara permanen.`);
  };

  const editVision = () => {
    const v = window.prompt("Edit Visi 10 Tahun kamu:", state.vision);
    if (v && v.trim()) setState((prev) => ({ ...prev, vision: v.trim() }));
  };

  // Helper untuk mencocokkan misi dari daftar aktif maupun tempat sampah
  const findMissionByLog = (log) => state.missions.find((m) => m.id === log.missionId || m.title === log.title) || (state.trash || []).find((m) => m.id === log.missionId || m.title === log.title) || null;

  // Kumpulkan semua identitas dari misi aktif + seluruh riwayat aksi (history_logs)
  const identityMap = {};
  state.missions.forEach((m) => {
    const key = m.identity || "Konsisten";
    if (!(key in identityMap)) identityMap[key] = 0;
  });
  historyList.forEach((item) => {
    const key = item.identity || "Konsisten";
    identityMap[key] = (identityMap[key] || 0) + (item.suara || 1);
  });
  const allIdentities = Object.entries(identityMap).sort((a, b) => b[1] - a[1]);

  const modeStats = historyList.reduce(
    (acc, item) => {
      acc[item.mode] = (acc[item.mode] || 0) + (item.suara || 1);
      return acc;
    },
    { peak: 0, normal: 0, low: 0 },
  );

  // Rincian suara per misi dihitung langsung dari history_logs
  const missionBreakdownMap = {};
  state.missions.forEach((m) => {
    const realSuara = getMissionSuara(m);
    if (realSuara > 0) {
      missionBreakdownMap[m.title] = { id: m.id, identity: m.identity, category: m.category, suara: realSuara };
    }
  });
  const missionBreakdown = Object.entries(missionBreakdownMap).sort((a, b) => b[1].suara - a[1].suara);

  const todayStr = getLocalDateStr();
  const missionsToday = state.missions.filter((m) => !m.doneToday && isMissionForToday(m, todayStr));
  const missionsDone = state.missions.filter((m) => m.doneToday);
  const displayedMissions = missionFilter === "today" ? missionsToday : missionFilter === "done" ? missionsDone : state.missions;

  // Data dinamis untuk modal detail suara + pelacak habit (Mode / Misi / Identitas)
  const openSuaraDrawer = (type, key, pushHistory = false) => {
    setSuaraDrawer((prev) => ({
      type,
      key,
      prev: pushHistory && prev ? { type: prev.type, key: prev.key, prev: prev.prev } : null,
    }));
  };

  const suaraDrawerContent = (() => {
    if (!suaraDrawer) return null;

    if (suaraDrawer.type === "mode") {
      const modeKey = suaraDrawer.key;
      const modeInfo = MODE_LABELS[modeKey] || MODE_LABELS.normal;
      const logs = historyList.filter((item) => item.mode === modeKey);
      const totalModeSuara = logs.reduce((sum, item) => sum + (item.suara || 1), 0);
      return {
        badge: modeInfo.badge,
        accent: modeKey === "peak" ? "emerald" : modeKey === "low" ? "amber" : "indigo",
        eyebrow: `Mode ${modeInfo.label}`,
        title: `Detail ${modeInfo.desc}`,
        totalSuara: totalModeSuara,
        countLabel: `${logs.length} catatan aksi`,
        color: modeInfo.color,
        logs,
        mission: null,
        identityMissions: null,
      };
    }

    if (suaraDrawer.type === "mission") {
      const mission = state.missions.find((m) => m.id === suaraDrawer.key || m.title === suaraDrawer.key) || (state.trash || []).find((m) => m.id === suaraDrawer.key || m.title === suaraDrawer.key) || null;
      const logs = historyList.filter((item) => (mission && item.missionId === mission.id) || item.title === (mission?.title || suaraDrawer.key));
      return {
        badge: "pill-emerald",
        accent: "emerald",
        eyebrow: "Asal-Usul Suara & Habit Misi",
        title: mission?.title || suaraDrawer.key,
        totalSuara: logs.reduce((s, i) => s + (i.suara || 1), 0),
        countLabel: `${logs.length} riwayat terekam`,
        color: "#6ee7b7",
        logs,
        mission,
        identityMissions: null,
      };
    }

    if (suaraDrawer.type === "identity") {
      const idName = suaraDrawer.key;
      const identityMissions = state.missions.filter((m) => (m.identity || "Konsisten") === idName).sort((a, b) => getMissionSuara(b) - getMissionSuara(a));
      const logs = historyList.filter((item) => (item.identity || "Konsisten") === idName);
      const totalIdSuara = logs.reduce((sum, item) => sum + (item.suara || 1), 0);
      return {
        badge: "pill-indigo",
        accent: "indigo",
        eyebrow: `Identitas • Lv. ${Math.floor(totalIdSuara / 5) + 1}`,
        title: idName,
        totalSuara: totalIdSuara,
        countLabel: `${identityMissions.length} misi aktif • ${logs.length} riwayat`,
        color: "#a5b4fc",
        logs,
        mission: null,
        identityMissions,
      };
    }

    return null;
  })();

  const PRIMARY_NAV = [
    { id: "home", icon: "home", label: "Home" },
    { id: "misi", icon: "target", label: "Misi" },
    { id: "riwayat", icon: "history", label: "Riwayat" },
    { id: "identitas", icon: "identity", label: "Identitas" },
  ];

  const MORE_NAV = [
    { id: "estafet", icon: "relay", label: "Estafet", desc: "Checklist & catatan untuk diri besok" },
    { id: "debugger", icon: "debugger", label: "Debugger", desc: "Pemicu, aturan friksi & tribe pendukung" },
    {
      id: "sampah",
      icon: "trash",
      label: trashList.length > 0 ? `Sampah (${trashList.length})` : "Sampah",
      desc: "Misi yang dihapus sementara & pemulihan",
    },
  ];

  const isMoreTabActive = MORE_NAV.some((item) => item.id === tab);

  return (
    <div className="app-container">
      {/* HOME */}
      {tab === "home" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <header className="glass-card">
            <div className="header-top">
              <div className="brand-row">
                <div className="oak-badge">
                  <OakSvg total={totalSuara} />
                </div>
                <div className="brand-info">
                  <div className="brand-title-row">
                    <span className="brand-title">KUSTODIAN</span>
                    <span className="pill-badge pill-emerald">ANTI-GAGAL</span>
                    <span className="pill-badge pill-indigo">Tahap: {stage}</span>
                    <span className={`pill-badge ${syncStatus === "synced" ? "pill-emerald" : syncStatus === "error" ? "pill-amber" : "pill-indigo"}`}>
                      {syncStatus === "synced" ? "Supabase Terhubung" : syncStatus === "error" ? "Offline / Cek Env" : "Menyinkronkan..."}
                    </span>
                  </div>
                  <p className="muted" style={{ fontStyle: "italic" }}>
                    “Sempurna di tahap ini, namun terprogram untuk terus bertumbuh.”
                  </p>

                  {/* HERO TOTAL SUARA */}
                  <div
                    style={{
                      marginTop: 10,
                      padding: "12px 14px",
                      borderRadius: 14,
                      background: "linear-gradient(135deg, rgba(16,185,129,0.16) 0%, rgba(99,102,241,0.14) 100%)",
                      border: "1px solid rgba(52,211,153,0.38)",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
                      <div style={{ display: "flex", alignItems: "baseline", gap: 10 }}>
                        <span style={SUARA_HERO_NUM_STYLE}>{totalSuara}</span>
                        <div>
                          <div style={SUARA_HERO_LABEL_STYLE}>SUARA IDENTITAS</div>
                          <div className="muted" style={{ fontSize: "0.72rem" }}>
                            Bukti nyata konsistensimu
                          </div>
                        </div>
                      </div>
                      <span className="pill-badge pill-emerald" style={{ fontSize: "0.72rem" }}>
                        {Math.round(pct)}% ke tahap berikutnya
                      </span>
                    </div>
                    <div className="progress-track" style={{ marginTop: 10, height: 8 }}>
                      <div className="progress-fill" style={{ width: `${Math.max(8, pct)}%` }} />
                    </div>
                  </div>
                </div>
              </div>

              <div className="energy-box">
                <div className="energy-head">
                  <span style={{ color: "var(--muted)", fontWeight: 700, textTransform: "uppercase" }}>Kondisi Energi Hari Ini</span>
                  <span style={{ fontWeight: 600, color: state.energy === "peak" ? "#6ee7b7" : state.energy === "low" ? "#fcd34d" : "#a5b4fc" }}>
                    {state.energy === "peak" ? "Peak (Versi Penuh)" : state.energy === "low" ? "Less (Versi Mikro)" : "Medium (Standar)"}
                  </span>
                </div>
                <div className="energy-grid">
                  <button className={`energy-btn ${state.energy === "peak" ? "active-peak" : ""}`} onClick={() => setState((p) => ({ ...p, energy: "peak" }))}>
                    <Icon name="zap" size={16} />
                    <span>Peak</span>
                  </button>
                  <button className={`energy-btn ${state.energy === "normal" ? "active-normal" : ""}`} onClick={() => setState((p) => ({ ...p, energy: "normal" }))}>
                    <Icon name="activity" size={16} />
                    <span>Medium</span>
                  </button>
                  <button className={`energy-btn ${state.energy === "low" ? "active-low" : ""}`} onClick={() => setState((p) => ({ ...p, energy: "low" }))}>
                    <Icon name="battery-low" size={16} />
                    <span>Less</span>
                  </button>
                </div>
              </div>
            </div>

            {state.energy === "low" && (
              <div className="banner-low">
                <Icon name="shield" size={18} />
                <span>
                  <strong>Reduce the Scope, Stick to the Schedule:</strong> Semua tugas otomatis menyusut menjadi versi mikro 2–5 menit. Tetap hadir di hari yang berat jauh lebih berharga.
                </span>
              </div>
            )}

            <div className="compass-grid">
              <div className="sub-box">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: "0.7rem", fontWeight: 700, color: "#a5b4fc", textTransform: "uppercase" }}>
                    <Icon name="compass" size={14} /> Visi 10 Tahun
                  </span>
                  <button onClick={editVision} style={{ background: "none", border: "none", color: "var(--muted)", fontSize: "0.72rem", textDecoration: "underline", cursor: "pointer" }}>
                    Edit
                  </button>
                </div>
                <p className="muted" style={{ color: "#e2e8f0" }}>
                  {state.vision}
                </p>
              </div>
              <div className="sub-box">
                <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: "0.7rem", fontWeight: 700, color: "#fcd34d", textTransform: "uppercase", marginBottom: 4 }}>
                  <Icon name="clock" size={14} /> Fokus 1 Jam Ke Depan
                </span>
                <p className="muted" style={{ color: "#cbd5e1" }}>
                  “Apa <strong>1 aksi kecil</strong> dalam 1 jam ke depan yang akan membuat diri saya 10 tahun lagi berterima kasih?”
                </p>
              </div>
            </div>
          </header>

          {/* PUSTAKA ARTIKEL INTERAKTIF */}
          <section className="glass-card" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
              <div>
                <h2 style={{ fontSize: "1.05rem", fontWeight: 700 }}>Pustaka Artikel &amp; Simulasi</h2>
                <p className="muted">Upload file HTML — tema gelap diterapkan otomatis dan tersimpan di Supabase.</p>
              </div>
              <button type="button" className="btn btn-emerald" style={{ display: "inline-flex", alignItems: "center", gap: 6 }} onClick={() => articleInputRef.current?.click()}>
                <Icon name="plus" size={15} /> Upload Artikel (.html)
              </button>
              <input ref={articleInputRef} type="file" accept=".html,.htm" onChange={handleUploadArticle} style={{ display: "none" }} />
            </div>

            {articles.length === 0 ? (
              <button
                type="button"
                className="sub-box"
                onClick={() => articleInputRef.current?.click()}
                style={{
                  border: "1px dashed rgba(148,163,184,0.4)",
                  textAlign: "center",
                  padding: "24px 16px",
                  cursor: "pointer",
                  color: "var(--muted)",
                  width: "100%",
                }}
              >
                Belum ada artikel. Klik di sini untuk mengunggah file <strong>.html</strong>
              </button>
            ) : (
              <div className="grid-2">
                {articles.map((art) => (
                  <div
                    key={art.id}
                    className="sub-box"
                    role="button"
                    tabIndex={0}
                    onClick={() => openArticleReader(art)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") openArticleReader(art);
                    }}
                    style={{
                      cursor: "pointer",
                      display: "flex",
                      flexDirection: "column",
                      justifyContent: "space-between",
                      gap: 10,
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                      <span className="pill-badge pill-emerald">Mode Gelap</span>
                      <button type="button" className="icon-action-btn danger" title="Hapus artikel" onClick={(e) => handleDeleteArticle(art.id, e)}>
                        <Icon name="trash" size={15} />
                      </button>
                    </div>
                    <strong style={{ fontSize: "0.95rem", color: "#f8fafc", lineHeight: 1.35 }}>{art.title}</strong>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.75rem" }}>
                      <span className="muted">Diunggah {art.uploadedAt}</span>
                      <span style={{ color: "#6ee7b7", fontWeight: 700 }}>Baca →</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 1: MISI HARI INI */}
      {tab === "misi" && (
        <section style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
            <div>
              <h2 style={{ fontSize: "1.1rem", fontWeight: 700 }}>Daftar Misi Anti-Gagal</h2>
              <p className="muted">
                Setiap aksi memberi <strong style={{ color: "#6ee7b7", fontSize: "0.95rem", letterSpacing: "0.04em" }}>+1 SUARA</strong> untuk identitasmu. Hari ini: <strong>{todayStr}</strong>
              </p>
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              <button className="btn btn-dark" onClick={loadFromSupabase} style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                <Icon name="restore" size={15} /> Sinkron
              </button>
              <button
                type="button"
                className="btn btn-indigo-soft"
                onClick={() => missionJsonInputRef.current?.click()}
                style={{ display: "inline-flex", alignItems: "center", gap: 6 }}
                title="Upload file .json berisi 1 atau banyak misi sesuai template KUSTODIAN"
              >
                <Icon name="upload" size={15} /> Import JSON
              </button>
              <input ref={missionJsonInputRef} type="file" accept=".json,application/json" onChange={handleImportMissionJson} style={{ display: "none" }} />
              <button
                className="btn btn-emerald"
                style={{ display: "inline-flex", alignItems: "center", gap: 6 }}
                onClick={() => {
                  setNewMission((prev) => ({ ...prev, targetDate: getLocalDateStr() }));
                  setAddOpen(true);
                }}
              >
                <Icon name="plus" size={15} /> Tambah Misi Baru
              </button>
            </div>
          </div>

          {/* Sub-Tab Filter: Hari Ini / Sudah Selesai / Semua & Jadwal */}
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            <button type="button" className={`btn ${missionFilter === "today" ? "btn-emerald" : "btn-dark"}`} onClick={() => setMissionFilter("today")} style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
              <Icon name="target" size={14} /> Hari Ini ({missionsToday.length})
            </button>
            <button type="button" className={`btn ${missionFilter === "done" ? "btn-indigo" : "btn-dark"}`} onClick={() => setMissionFilter("done")} style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
              <Icon name="check" size={14} /> Sudah Selesai ({missionsDone.length})
            </button>
            <button type="button" className={`btn ${missionFilter === "all" ? "btn-amber" : "btn-dark"}`} onClick={() => setMissionFilter("all")} style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
              <Icon name="calendar" size={14} /> Semua &amp; Jadwal ({state.missions.length})
            </button>
          </div>

          {displayedMissions.length === 0 ? (
            <div className="glass-card" style={{ textAlign: "center", padding: "28px 16px" }}>
              <p className="muted" style={{ fontSize: "0.9rem" }}>
                {missionFilter === "today" ? "Semua misi hari ini sudah selesai atau belum ada misi terjadwal untuk hari ini." : missionFilter === "done" ? "Belum ada misi yang diselesaikan." : "Belum ada misi aktif."}
              </p>
            </div>
          ) : (
            <div className="grid-2">
              {displayedMissions.map((m) => {
                const mode = m.selectedMode || state.energy || "normal";
                const target = mode === "peak" ? m.full : mode === "low" ? m.micro : m.standard || m.full;
                const rType = m.repeatType || "daily";
                const rInfo = REPEAT_OPTIONS[rType] || REPEAT_OPTIONS.daily;
                const isOnceAndDone = rType === "once_today" && m.doneToday;
                const missionLogs = getMissionLogs(m);
                const missionSuara = missionLogs.reduce((sum, item) => sum + (item.suara || 1), 0);

                return (
                  <div key={m.id} className={`glass-card mission-card ${m.doneToday ? "done" : ""}`}>
                    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10 }}>
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 6, marginBottom: 6 }}>
                            <span className="pill-badge pill-indigo" style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                              <Icon name="identity" size={12} /> {m.identity}
                            </span>
                            {m.category && <span className="pill-badge pill-category">{m.category}</span>}
                            <span className={`pill-badge ${rInfo.badge}`} style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                              <Icon name={rType === "by_date" ? "calendar" : rType === "once_today" ? "check" : "relay"} size={11} />
                              {rType === "by_date" && m.targetDate ? m.targetDate : rInfo.short}
                            </span>
                          </div>
                          <h3 className={`mission-title mission-clickable ${m.doneToday ? "done" : ""}`} onClick={() => setDetailModal(m)} title="Klik untuk melihat detail, teori, dan 3 grafik lintasan">
                            {m.title}
                          </h3>
                        </div>

                        <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 6 }}>
                          {/* BADGE SUARA BISA DIKLIK UNTUK DETAIL + PELACAK HABIT */}
                          <button type="button" onClick={() => openSuaraDrawer("mission", m.id)} title="Klik untuk melihat pelacak habit & riwayat suara misi ini" style={{ ...SUARA_CARD_BADGE_STYLE, cursor: "pointer" }}>
                            <span style={{ fontSize: "1.35rem", fontWeight: 900, lineHeight: 1, color: "#6ee7b7" }}>{missionSuara}</span>
                            <span style={{ fontSize: "0.66rem", fontWeight: 800, letterSpacing: "0.08em", textTransform: "uppercase", color: "#d1fae5" }}>SUARA</span>
                          </button>
                          <div className="mission-icon-actions">
                            <button type="button" className="icon-action-btn" title="Edit semua detail misi" onClick={() => openEditMission(m)}>
                              <Icon name="edit" size={15} />
                            </button>
                            <button type="button" className="icon-action-btn danger" title="Pindahkan ke Tempat Sampah" onClick={() => setDeleteConfirm({ mission: m, permanent: false })}>
                              <Icon name="trash" size={15} />
                            </button>
                          </div>
                        </div>
                      </div>

                      {/* Mini Pelacak 7 Hari Terakhir (Klik untuk buka kalender penuh) */}
                      <button
                        type="button"
                        onClick={() => openSuaraDrawer("mission", m.id)}
                        title="Klik untuk membuka kalender pelacak habit bulanan"
                        style={{
                          background: "rgba(15,23,42,0.5)",
                          border: "1px solid rgba(148,163,184,0.14)",
                          borderRadius: 9,
                          padding: "6px 9px",
                          cursor: "pointer",
                          width: "100%",
                        }}
                      >
                        <MiniHabitStrip logs={missionLogs} accent="emerald" />
                      </button>

                      <div className="mission-mode-group">
                        <button type="button" className={`mission-mode-btn ${mode === "peak" ? "active-peak" : ""}`} onClick={() => setMissionMode(m.id, "peak")}>
                          <Icon name="zap" size={13} /> Peak
                        </button>
                        <button type="button" className={`mission-mode-btn ${mode === "normal" ? "active-normal" : ""}`} onClick={() => setMissionMode(m.id, "normal")}>
                          <Icon name="activity" size={13} /> Medium
                        </button>
                        <button type="button" className={`mission-mode-btn ${mode === "low" ? "active-low" : ""}`} onClick={() => setMissionMode(m.id, "low")}>
                          <Icon name="battery-low" size={13} /> Less
                        </button>
                      </div>

                      <div className="sub-box" style={{ fontSize: "0.84rem", color: "#e2e8f0" }}>
                        {target}
                      </div>

                      {m.fun && (
                        <p className="muted" style={{ display: "flex", alignItems: "center", gap: 6, color: "#c7d2fe", fontSize: "0.75rem" }}>
                          <Icon name="sparkles" size={13} /> Fun Pivot: {m.fun}
                        </p>
                      )}
                    </div>

                    <div className="mission-actions">
                      <button
                        className="btn btn-amber-soft"
                        style={{ display: "inline-flex", alignItems: "center", gap: 6 }}
                        onClick={() => openTimer(m.title, 180, "Bersedialah tidak nyaman selama 3 menit pertama, sisanya akan mengalir.")}
                      >
                        <Icon name="clock" size={14} /> Start 3m
                      </button>
                      <button
                        className="btn btn-indigo-soft"
                        style={{ display: "inline-flex", alignItems: "center", gap: 6 }}
                        onClick={() => {
                          setFunModal(m);
                          setFunInput(m.fun || "");
                        }}
                      >
                        <Icon name="sparkles" size={14} /> Bikin Seru!
                      </button>
                      <button
                        disabled={isOnceAndDone}
                        className={`btn ${m.doneToday ? "btn-emerald-soft" : "btn-emerald"}`}
                        style={{
                          marginLeft: "auto",
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 6,
                          opacity: isOnceAndDone ? 0.6 : 1,
                          cursor: isOnceAndDone ? "not-allowed" : "pointer",
                        }}
                        onClick={() => completeMission(m.id)}
                      >
                        {isOnceAndDone ? (
                          <>
                            <Icon name="check" size={14} /> Tuntas (1x)
                          </>
                        ) : m.doneToday ? (
                          <>
                            <Icon name="check" size={14} /> Selesai (+1 SUARA)
                          </>
                        ) : (
                          "Selesai (+1 SUARA)"
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* TAB 2: RIWAYAT */}
      {tab === "riwayat" && (
        <section style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div className="glass-card" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
              <div>
                <div style={{ display: "flex", alignItems: "baseline", gap: 10, flexWrap: "wrap" }}>
                  <span style={SUARA_HERO_NUM_STYLE}>{totalSuara}</span>
                  <span style={{ fontSize: "1.05rem", fontWeight: 800, letterSpacing: "0.08em", color: "#f8fafc" }}>SUARA IDENTITAS</span>
                </div>
                <p className="muted" style={{ fontSize: "0.78rem" }}>
                  Klik kartu Mode atau Rincian Misi di bawah untuk melihat kalender pelacak habit &amp; detail lengkapnya.
                </p>
              </div>
              <button className="btn btn-dark" onClick={loadFromSupabase} style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                <Icon name="restore" size={15} /> Refresh
              </button>
            </div>

            {/* 3 KARTU MODE INTERAKTIF (PEAK, MEDIUM, LESS) */}
            <div className="grid-3">
              {[
                { key: "peak", icon: "zap", label: "Mode Peak", count: modeStats.peak, desc: "Versi penuh saat energi tinggi", badge: "pill-emerald", color: "#6ee7b7", subColor: "#a7f3d0", border: "rgba(52,211,153,0.35)" },
                { key: "normal", icon: "activity", label: "Mode Medium", count: modeStats.normal, desc: "Versi standar saat energi normal", badge: "pill-indigo", color: "#a5b4fc", subColor: "#c7d2fe", border: "rgba(129,140,248,0.35)" },
                { key: "low", icon: "battery-low", label: "Mode Less", count: modeStats.low, desc: "Versi mikro 2–5 menit", badge: "pill-amber", color: "#fcd34d", subColor: "#fde68a", border: "rgba(251,191,36,0.35)" },
              ].map((item) => (
                <button
                  key={item.key}
                  type="button"
                  className="sub-box"
                  onClick={() => openSuaraDrawer("mode", item.key)}
                  style={{
                    ...INTERACTIVE_CARD_STYLE,
                    textAlign: "left",
                    borderColor: item.border,
                    width: "100%",
                    display: "flex",
                    flexDirection: "column",
                    gap: 8,
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", width: "100%" }}>
                    <span className={`pill-badge ${item.badge}`} style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                      <Icon name={item.icon} size={12} /> {item.label}
                    </span>
                    <span className="muted" style={{ display: "inline-flex", alignItems: "center", gap: 2, fontSize: "0.7rem" }}>
                      Detail <Icon name="chevron-right" size={14} />
                    </span>
                  </div>
                  <div style={{ display: "flex", alignItems: "baseline", gap: 6 }}>
                    <span style={{ fontSize: "2.1rem", fontWeight: 900, lineHeight: 1, color: item.color }}>{item.count}</span>
                    <span style={{ fontSize: "0.72rem", fontWeight: 800, letterSpacing: "0.1em", color: item.subColor }}>SUARA</span>
                  </div>
                  <p className="muted" style={{ fontSize: "0.74rem", margin: 0 }}>
                    {item.desc}
                  </p>
                </button>
              ))}
            </div>

            {missionBreakdown.length > 0 && (
              <div style={{ marginTop: 2 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                  <h3 style={{ fontSize: "0.9rem", fontWeight: 700 }}>Rincian Suara per Misi</h3>
                  <span className="muted" style={{ fontSize: "0.72rem" }}>
                    Klik kartu untuk kalender habit &amp; detail
                  </span>
                </div>
                <div className="grid-2">
                  {missionBreakdown.map(([title, info]) => (
                    <button
                      key={title}
                      type="button"
                      className="sub-box"
                      onClick={() => openSuaraDrawer("mission", info.id || title)}
                      style={{
                        ...INTERACTIVE_CARD_STYLE,
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: 10,
                        textAlign: "left",
                        width: "100%",
                      }}
                    >
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <strong style={{ fontSize: "0.88rem", color: "#f8fafc", display: "block" }}>{title}</strong>
                        <div className="muted" style={{ fontSize: "0.72rem", marginTop: 2, display: "flex", flexWrap: "wrap", gap: 6 }}>
                          <span>Identitas: {info.identity}</span>
                          {info.category && <span>• {info.category}</span>}
                        </div>
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                        <div style={SUARA_CARD_BADGE_STYLE}>
                          <span style={{ fontSize: "1.18rem", fontWeight: 900, color: "#6ee7b7" }}>{info.suara}</span>
                          <span style={{ fontSize: "0.6rem", fontWeight: 800, letterSpacing: "0.08em", color: "#d1fae5" }}>SUARA</span>
                        </div>
                        <span className="muted">
                          <Icon name="chevron-right" size={16} />
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="glass-card" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <h3 style={{ fontSize: "1rem", fontWeight: 700 }}>Riwayat Penyelesaian Misi</h3>
            {historyList.length === 0 ? (
              <div className="sub-box muted" style={{ fontSize: "0.85rem" }}>
                Belum ada riwayat di Supabase. Klik <strong>Selesai (+1 SUARA)</strong> pada misi mana saja untuk langsung menyimpannya di sini.
              </div>
            ) : (
              historyList.map((item) => {
                const modeInfo = MODE_LABELS[item.mode] || MODE_LABELS.normal;
                return (
                  <button
                    key={item.id}
                    type="button"
                    className="sub-box"
                    onClick={() => openSuaraDrawer("mission", item.missionId || item.title)}
                    style={{
                      ...INTERACTIVE_CARD_STYLE,
                      display: "flex",
                      flexWrap: "wrap",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: 8,
                      textAlign: "left",
                      width: "100%",
                    }}
                  >
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 6, marginBottom: 4 }}>
                        <span className={`pill-badge ${modeInfo.badge}`}>Mode: {modeInfo.label}</span>
                        <span className="pill-badge pill-indigo" style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                          <Icon name="identity" size={12} /> {item.identity}
                        </span>
                        <span className="muted" style={{ fontSize: "0.72rem" }}>
                          {item.date} • {item.time}
                        </span>
                      </div>
                      <strong style={{ fontSize: "0.9rem", color: "#f8fafc" }}>{item.title}</strong>
                      <p className="muted" style={{ fontSize: "0.76rem", marginTop: 2, marginBottom: 0 }}>
                        {item.targetDone}
                      </p>
                    </div>
                    <div style={SUARA_CARD_BADGE_STYLE}>
                      <span style={{ fontSize: "1.1rem", fontWeight: 900, color: "#6ee7b7" }}>+{item.suara}</span>
                      <span style={{ fontSize: "0.62rem", fontWeight: 800, letterSpacing: "0.08em", color: "#d1fae5" }}>SUARA</span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </section>
      )}

      {/* TAB 3: ESTAFET (di dalam menu "dll") */}
      {tab === "estafet" && (
        <section className="glass-card" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 8 }}>
            <div>
              <h2 style={{ fontSize: "1.1rem", fontWeight: 700 }}>Estafet Kustodian (Multiplayer Tomorrow)</h2>
              <p className="muted">Kamu adalah penjaga sementara hari ini yang mewariskan kondisi ke pemain besok.</p>
            </div>
            {state.relayReady && (
              <span className="pill-badge pill-emerald" style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                <Icon name="check" size={12} /> Estafet Siap!
              </span>
            )}
          </div>

          <div className="sub-box" style={{ background: "rgba(99,102,241,0.12)", borderColor: "rgba(99,102,241,0.3)" }}>
            <span style={{ fontSize: "0.7rem", fontWeight: 700, color: "#a5b4fc", textTransform: "uppercase" }}>Pesan dari Kustodian Kemarin</span>
            <p style={{ fontSize: "0.86rem", marginTop: 4, lineHeight: 1.5 }}>“{state.yesterdayNote}”</p>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <h3 style={{ fontSize: "0.9rem", fontWeight: 700 }}>Tinggalkan Posisi Lebih Baik untuk Besok</h3>
            {state.relayChecklist.map((r) => (
              <label key={r.id} className="check-row">
                <input
                  type="checkbox"
                  checked={r.done}
                  onChange={() =>
                    setState((p) => ({
                      ...p,
                      relayChecklist: p.relayChecklist.map((x) => (x.id === r.id ? { ...x, done: !x.done } : x)),
                    }))
                  }
                />
                <span style={{ textDecoration: r.done ? "line-through" : "none", color: r.done ? "var(--muted)" : "#e2e8f0" }}>{r.text}</span>
              </label>
            ))}
          </div>

          <div>
            <label className="muted" style={{ display: "block", marginBottom: 6 }}>
              Catatan Estafet untuk Diri Besok:
            </label>
            <textarea className="textarea" rows={3} placeholder="Contoh: Meja sudah rapi, sepatu lari di dekat pintu. Mulai cukup 3 menit saja!" value={tomorrowNote} onChange={(e) => setTomorrowNote(e.target.value)} />
          </div>

          <button
            className="btn btn-indigo"
            style={{ alignSelf: "flex-start" }}
            onClick={() => {
              setState((p) => ({ ...p, yesterdayNote: tomorrowNote.trim() || p.yesterdayNote, relayReady: true }));
              setTomorrowNote("");
              notify("Estafet Siap! Diri besok pasti berterima kasih padamu.");
            }}
          >
            Mulai Estafet Besok
          </button>
        </section>
      )}

      {/* TAB 4: DEBUGGER (di dalam menu "dll") */}
      {tab === "debugger" && (
        <section style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div className="glass-card" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <div>
              <h2 style={{ fontSize: "1.1rem", fontWeight: 700 }}>Peta Masalah → Solusi Sehat</h2>
              <p className="muted">Setiap kebiasaan lama hanyalah solusi atas masalah yang berulang.</p>
            </div>

            {state.triggers.map((t) => (
              <div key={t.id} className="sub-box grid-3" style={{ fontSize: "0.78rem" }}>
                <div>
                  <span style={{ color: "#fcd34d", fontWeight: 700, display: "block", fontSize: "0.68rem" }}>PEMICU BERULANG</span>
                  {t.cue}
                </div>
                <div>
                  <span style={{ color: "#fda4af", fontWeight: 700, display: "block", fontSize: "0.68rem" }}>KEBIASAAN LAMA</span>
                  {t.old}
                </div>
                <div>
                  <span style={{ color: "#6ee7b7", fontWeight: 700, display: "block", fontSize: "0.68rem" }}>SOLUSI SEHAT</span>
                  {t.solution}
                </div>
              </div>
            ))}

            <form
              className="grid-3"
              onSubmit={(e) => {
                e.preventDefault();
                if (!triggerForm.cue.trim()) return;
                setState((p) => ({ ...p, triggers: [...p.triggers, { id: "t_" + Date.now(), ...triggerForm }] }));
                setTriggerForm({ cue: "", old: "", solution: "" });
                notify("Peta pemicu baru ditambahkan.");
              }}
            >
              <input className="input" required placeholder="Pemicu (cth: pulang lelah)" value={triggerForm.cue} onChange={(e) => setTriggerForm({ ...triggerForm, cue: e.target.value })} />
              <input className="input" required placeholder="Kebiasaan lama" value={triggerForm.old} onChange={(e) => setTriggerForm({ ...triggerForm, old: e.target.value })} />
              <div style={{ display: "flex", gap: 6 }}>
                <input className="input" required placeholder="Solusi sehat" value={triggerForm.solution} onChange={(e) => setTriggerForm({ ...triggerForm, solution: e.target.value })} />
                <button className="btn btn-emerald" type="submit">
                  <Icon name="plus" size={16} />
                </button>
              </div>
            </form>
          </div>

          <div className="grid-2">
            <div className="glass-card" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <h3 style={{ fontSize: "0.95rem", fontWeight: 700 }}>Audit Friksi (Aturan 30 Detik)</h3>
              <p className="muted">Tambahkan jarak 30 detik pada godaan buruk.</p>
              {state.frictions.map((f) => (
                <label key={f.id} className="check-row">
                  <input
                    type="checkbox"
                    checked={f.done}
                    onChange={() =>
                      setState((p) => ({
                        ...p,
                        frictions: p.frictions.map((x) => (x.id === f.id ? { ...x, done: !x.done } : x)),
                      }))
                    }
                  />
                  <span style={{ textDecoration: f.done ? "line-through" : "none", color: f.done ? "var(--muted)" : "#e2e8f0" }}>{f.text}</span>
                </label>
              ))}
            </div>

            <div className="glass-card" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <h3 style={{ fontSize: "0.95rem", fontWeight: 700 }}>Lingkaran / Tribe Pendukung</h3>
              <p className="muted">“Bergabunglah di grup di mana perilaku positif adalah hal normal.”</p>
              {state.tribes.map((tr, i) => (
                <div key={i} className="sub-box" style={{ display: "flex", alignItems: "center", gap: 8, background: "rgba(99,102,241,0.12)", color: "#c7d2fe", fontSize: "0.82rem" }}>
                  <Icon name="users" size={15} /> {tr}
                </div>
              ))}
              <form
                style={{ display: "flex", gap: 8 }}
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!tribeInput.trim()) return;
                  setState((p) => ({ ...p, tribes: [...p.tribes, tribeInput.trim()] }));
                  setTribeInput("");
                  notify("Lingkaran pendukung ditambahkan.");
                }}
              >
                <input className="input" placeholder="Tambah komunitas/teman..." value={tribeInput} onChange={(e) => setTribeInput(e.target.value)} />
                <button className="btn btn-indigo" type="submit">
                  Tambah
                </button>
              </form>
            </div>
          </div>
        </section>
      )}

      {/* TAB 5: IDENTITAS (MENAMPILKAN SEMUA IDENTITAS & BISA DIKLIK) */}
      {tab === "identitas" && (
        <section style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div className="glass-card" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
              <div>
                <h2 style={{ fontSize: "1.1rem", fontWeight: 700 }}>Semua Kartu Identitas ({allIdentities.length})</h2>
                <p className="muted">
                  Klik kartu identitas untuk melihat kalender pelacak habit &amp; riwayat <strong style={{ color: "#6ee7b7" }}>SUARA</strong> penyumbangnya.
                </p>
              </div>
              <div style={SUARA_CARD_BADGE_STYLE}>
                <span style={{ fontSize: "1.35rem", fontWeight: 900, color: "#6ee7b7" }}>{totalSuara}</span>
                <span style={{ fontSize: "0.66rem", fontWeight: 800, letterSpacing: "0.08em", color: "#d1fae5" }}>TOTAL SUARA</span>
              </div>
            </div>

            {allIdentities.length === 0 ? (
              <div className="sub-box muted" style={{ textAlign: "center", padding: "20px 16px" }}>
                Belum ada identitas. Tambahkan misi pertamamu di tab <strong>Misi</strong>.
              </div>
            ) : (
              <div className="grid-3">
                {allIdentities.map(([name, suara]) => {
                  const level = Math.floor(suara / 5) + 1;
                  const progress = ((suara % 5) / 5) * 100;
                  const missionCount = state.missions.filter((m) => (m.identity || "Konsisten") === name).length;
                  const idLogs = historyList.filter((item) => (item.identity || "Konsisten") === name);

                  return (
                    <button
                      key={name}
                      type="button"
                      className="sub-box"
                      onClick={() => openSuaraDrawer("identity", name)}
                      style={{
                        ...INTERACTIVE_CARD_STYLE,
                        display: "flex",
                        flexDirection: "column",
                        gap: 8,
                        borderColor: "rgba(52,211,153,0.28)",
                        textAlign: "left",
                        width: "100%",
                      }}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6, width: "100%" }}>
                        <strong style={{ fontSize: "0.95rem", color: "#f8fafc" }}>{name}</strong>
                        <span className="pill-badge pill-indigo">Lv. {level}</span>
                      </div>
                      <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", width: "100%" }}>
                        <div style={{ display: "flex", alignItems: "baseline", gap: 7 }}>
                          <span style={{ fontSize: "2.1rem", fontWeight: 900, lineHeight: 1, color: "#6ee7b7" }}>{suara}</span>
                          <span style={{ fontSize: "0.74rem", fontWeight: 800, letterSpacing: "0.1em", color: "#d1fae5" }}>SUARA</span>
                        </div>
                        <span className="muted" style={{ display: "inline-flex", alignItems: "center", gap: 2, fontSize: "0.7rem" }}>
                          {missionCount} misi <Icon name="chevron-right" size={14} />
                        </span>
                      </div>
                      <MiniHabitStrip logs={idLogs} accent="indigo" />
                      <div className="progress-track" style={{ width: "100%" }}>
                        <div className="progress-fill" style={{ width: `${Math.max(10, progress)}%` }} />
                      </div>
                      <div className="muted" style={{ fontSize: "0.72rem" }}>
                        {5 - (suara % 5)} suara lagi menuju Lv. {level + 1}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="glass-card" style={{ borderColor: "rgba(245,158,11,0.3)", display: "flex", flexDirection: "column", gap: 12 }}>
            <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
              <div>
                <h3 style={{ fontSize: "1rem", fontWeight: 700, color: "#fcd34d" }}>Protokol Bangkit Cepat (Get Back on Track)</h3>
                <p className="muted">
                  Jangan reset ke nol. Cukup ambil <strong>5 menit yang baik</strong> untuk kembali ke jalur.
                </p>
              </div>
              <button className="btn btn-amber" onClick={() => openTimer("5 Menit Pemulihan Cepat", 300, "5 menit yang baik sudah cukup mengembalikan momentum!")}>
                Mulai 5 Menit Pemulihan
              </button>
            </div>
            <div className="grid-3">
              <div className="sub-box">
                <strong style={{ fontSize: "0.82rem" }}>1. 5 Menit Bersih-Bersih</strong>
                <p className="muted">Rapikan 1 permukaan meja untuk reset visual.</p>
              </div>
              <div className="sub-box">
                <strong style={{ fontSize: "0.82rem" }}>2. 5 Menit Gerak</strong>
                <p className="muted">Jalan ringan atau peregangan untuk ubah energi.</p>
              </div>
              <div className="sub-box">
                <strong style={{ fontSize: "0.82rem" }}>3. 5 Menit Tulis</strong>
                <p className="muted">Tulis 3 kalimat refleksi tanpa menghakimi.</p>
              </div>
            </div>
          </div>

          <div className="glass-card" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h3 style={{ fontSize: "0.95rem", fontWeight: 700 }}>Prinsip: Sistem vs Target</h3>
              <button onClick={() => setShowSystem((s) => !s)} style={{ background: "none", border: "none", color: "#6ee7b7", fontSize: "0.78rem", cursor: "pointer" }}>
                {showSystem ? "Sembunyikan" : "Tampilkan"}
              </button>
            </div>
            {showSystem && (
              <div className="grid-2">
                <div className="sub-box">
                  <strong style={{ color: "#fda4af", fontSize: "0.82rem" }}>Target (Sekali Menang)</strong>
                  <p className="muted">Pemenang dan yang kalah punya target yang sama.</p>
                </div>
                <div className="sub-box" style={{ background: "rgba(16,185,129,0.1)", borderColor: "rgba(16,185,129,0.28)" }}>
                  <strong style={{ color: "#6ee7b7", fontSize: "0.82rem" }}>Sistem (Menang Berulang)</strong>
                  <p className="muted" style={{ color: "#d1fae5" }}>
                    Perbaiki kebiasaan kecil harian, maka hasil jangka panjang akan mengikuti.
                  </p>
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* TAB 6: TEMPAT SAMPAH (di dalam menu "dll") */}
      {tab === "sampah" && (
        <section style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div className="glass-card" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <div>
              <h2 style={{ fontSize: "1.1rem", fontWeight: 700, display: "inline-flex", alignItems: "center", gap: 8 }}>
                <Icon name="trash" size={18} /> Tempat Sampah
              </h2>
              <p className="muted">Misi yang kamu hapus tersimpan sementara di sini. Kamu bisa memulihkannya kapan saja atau menghapusnya secara permanen.</p>
            </div>

            {trashList.length === 0 ? (
              <div className="sub-box muted" style={{ textAlign: "center", padding: "24px 16px" }}>
                Tempat sampah masih kosong.
              </div>
            ) : (
              <div className="grid-2">
                {trashList.map((m) => (
                  <div key={m.id} className="sub-box" style={{ display: "flex", flexDirection: "column", gap: 10, borderColor: "rgba(251, 113, 133, 0.28)" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
                      <div>
                        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 6, marginBottom: 6 }}>
                          <span className="pill-badge pill-indigo">{m.identity}</span>
                          {m.category && <span className="pill-badge pill-category">{m.category}</span>}
                        </div>
                        <h3 style={{ fontSize: "0.98rem", fontWeight: 700, color: "#f8fafc" }}>{m.title}</h3>
                        {m.deletedAt && (
                          <p className="muted" style={{ fontSize: "0.72rem", marginTop: 4 }}>
                            Dihapus: {m.deletedAt}
                          </p>
                        )}
                      </div>
                      <div style={SUARA_CARD_BADGE_STYLE}>
                        <span style={{ fontSize: "1.15rem", fontWeight: 900, color: "#6ee7b7" }}>{getMissionSuara(m)}</span>
                        <span style={{ fontSize: "0.6rem", fontWeight: 800, letterSpacing: "0.08em", color: "#d1fae5" }}>SUARA</span>
                      </div>
                    </div>

                    <div style={{ display: "flex", flexWrap: "wrap", gap: 8, paddingTop: 8, borderTop: "1px solid var(--border)" }}>
                      <button type="button" className="btn btn-emerald-soft" onClick={() => restoreMission(m.id)}>
                        <Icon name="restore" size={14} /> Pulihkan
                      </button>
                      <button type="button" className="btn btn-danger-soft" style={{ marginLeft: "auto" }} onClick={() => setDeleteConfirm({ mission: m, permanent: true })}>
                        <Icon name="trash" size={14} /> Hapus Permanen
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {/* FOOTER */}
      <footer className="footer">
        <span>KUSTODIAN — Sistem To-Do Anti-Gagal (Terhubung ke Supabase)</span>
      </footer>

      {/* NAVIGASI UTAMA (5 ITEM: 4 UTAMA + "dll") */}
      <nav className="mobile-nav">
        {PRIMARY_NAV.map((item) => (
          <button
            key={item.id}
            className={`mobile-nav-btn ${tab === item.id ? "active" : ""}`}
            onClick={() => {
              setTab(item.id);
              setMoreMenuOpen(false);
            }}
          >
            <Icon name={item.icon} size={18} strokeWidth={tab === item.id ? 2.2 : 1.75} />
            <span>{item.label}</span>
          </button>
        ))}

        <button className={`mobile-nav-btn ${isMoreTabActive || moreMenuOpen ? "active" : ""}`} onClick={() => setMoreMenuOpen((prev) => !prev)} style={{ position: "relative" }}>
          <Icon name="more" size={18} strokeWidth={isMoreTabActive || moreMenuOpen ? 2.2 : 1.75} />
          <span>dll</span>
          {trashList.length > 0 && (
            <span
              style={{
                position: "absolute",
                top: 4,
                right: "22%",
                minWidth: 16,
                height: 16,
                padding: "0 4px",
                borderRadius: 999,
                background: "#fb7185",
                color: "#fff",
                fontSize: "0.62rem",
                fontWeight: 700,
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {trashList.length}
            </span>
          )}
        </button>
      </nav>

      {/* POPUP MENU "dll" */}
      {moreMenuOpen && (
        <div className="modal-backdrop" onClick={() => setMoreMenuOpen(false)} style={{ alignItems: "flex-end", paddingBottom: 80 }}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()} style={{ width: "100%", maxWidth: 420, gap: 10 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h3 style={{ fontSize: "1rem", fontWeight: 700 }}>Menu Lainnya (dll)</h3>
              <button type="button" className="btn btn-dark" onClick={() => setMoreMenuOpen(false)} style={{ padding: "5px 10px", fontSize: "0.75rem" }}>
                Tutup
              </button>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {MORE_NAV.map((item) => {
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    className="sub-box"
                    onClick={() => {
                      setTab(item.id);
                      setMoreMenuOpen(false);
                    }}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 12,
                      textAlign: "left",
                      cursor: "pointer",
                      borderColor: active ? "rgba(52, 211, 153, 0.6)" : "var(--border)",
                      background: active ? "rgba(16, 185, 129, 0.14)" : undefined,
                      width: "100%",
                    }}
                  >
                    <div
                      style={{
                        width: 36,
                        height: 36,
                        borderRadius: 10,
                        background: active ? "rgba(16, 185, 129, 0.2)" : "rgba(148, 163, 184, 0.12)",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        color: active ? "#6ee7b7" : "#cbd5e1",
                        flexShrink: 0,
                      }}
                    >
                      <Icon name={item.icon} size={18} />
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <strong style={{ fontSize: "0.9rem", color: "#f8fafc", display: "block" }}>{item.label}</strong>
                      <span className="muted" style={{ fontSize: "0.74rem" }}>
                        {item.desc}
                      </span>
                    </div>
                    <span className="muted" style={{ fontSize: "0.85rem" }}>
                      →
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* MODAL DRILL-DOWN DETAIL SUARA + PELACAK HABIT (MODE / MISI / IDENTITAS) */}
      {suaraDrawer && suaraDrawerContent && (
        <div className="modal-backdrop" onClick={() => setSuaraDrawer(null)} style={{ zIndex: 9000, padding: 14 }}>
          <div
            className="modal-box"
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "100%",
              maxWidth: 680,
              maxHeight: "88dvh",
              display: "flex",
              flexDirection: "column",
              gap: 14,
              padding: 0,
              overflow: "hidden",
              background: "#0f172a",
              border: "1px solid rgba(148,163,184,0.22)",
            }}
          >
            {/* Header Modal Minimalis */}
            <div
              style={{
                padding: "16px 18px",
                borderBottom: "1px solid rgba(148,163,184,0.16)",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "flex-start",
                gap: 12,
                background: "rgba(15,23,42,0.95)",
                flexShrink: 0,
              }}
            >
              <div style={{ minWidth: 0, flex: 1 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
                  {suaraDrawer.prev && (
                    <button type="button" className="btn btn-dark" onClick={() => setSuaraDrawer(suaraDrawer.prev)} style={{ padding: "4px 8px", fontSize: "0.72rem", display: "inline-flex", alignItems: "center", gap: 4 }}>
                      <Icon name="arrow-left" size={13} /> Kembali
                    </button>
                  )}
                  <span className={`pill-badge ${suaraDrawerContent.badge}`}>{suaraDrawerContent.eyebrow}</span>
                </div>
                <h3 style={{ fontSize: "1.12rem", fontWeight: 800, color: "#f8fafc", lineHeight: 1.3 }}>{suaraDrawerContent.title}</h3>
                <div style={{ display: "flex", alignItems: "baseline", gap: 8, marginTop: 6, flexWrap: "wrap" }}>
                  <span style={{ fontSize: "1.85rem", fontWeight: 900, lineHeight: 1, color: suaraDrawerContent.color }}>{suaraDrawerContent.totalSuara}</span>
                  <span style={{ fontSize: "0.72rem", fontWeight: 800, letterSpacing: "0.1em", color: "#cbd5e1" }}>SUARA</span>
                  <span className="muted" style={{ fontSize: "0.76rem" }}>
                    • {suaraDrawerContent.countLabel}
                  </span>
                </div>
              </div>
              <button type="button" className="btn btn-dark" onClick={() => setSuaraDrawer(null)} style={{ padding: "6px 12px", fontSize: "0.78rem", flexShrink: 0 }}>
                Tutup
              </button>
            </div>

            {/* Body Scrollable */}
            <div style={{ padding: "16px 18px", overflowY: "auto", display: "flex", flexDirection: "column", gap: 16 }}>
              {/* Kalender Pelacak Habit & Statistik Konsistensi */}
              <HabitTrackerGrid logs={suaraDrawerContent.logs} accent={suaraDrawerContent.accent} />

              {/* Jika tipe = mission, tampilkan spesifikasi lengkap misinya */}
              {suaraDrawerContent.mission && (
                <div>
                  <div style={{ fontSize: "0.7rem", fontWeight: 700, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 8 }}>Detail Misi</div>
                  <MissionSpecGrid mission={suaraDrawerContent.mission} />
                </div>
              )}

              {/* Jika tipe = identity, tampilkan daftar misi penyumbang */}
              {suaraDrawerContent.identityMissions && (
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  <div style={{ fontSize: "0.7rem", fontWeight: 700, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.08em" }}>Misi Penyumbang Suara ({suaraDrawerContent.identityMissions.length})</div>
                  {suaraDrawerContent.identityMissions.length === 0 ? (
                    <div className="sub-box muted" style={{ fontSize: "0.82rem" }}>
                      Belum ada misi aktif untuk identitas ini.
                    </div>
                  ) : (
                    suaraDrawerContent.identityMissions.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        className="sub-box"
                        onClick={() => openSuaraDrawer("mission", m.id, true)}
                        style={{
                          ...INTERACTIVE_CARD_STYLE,
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          gap: 10,
                          textAlign: "left",
                          width: "100%",
                        }}
                      >
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 4 }}>
                            {m.category && <span className="pill-badge pill-category">{m.category}</span>}
                            <span className="muted" style={{ fontSize: "0.7rem" }}>
                              {(REPEAT_OPTIONS[m.repeatType || "daily"] || REPEAT_OPTIONS.daily).short}
                            </span>
                          </div>
                          <strong style={{ fontSize: "0.9rem", color: "#f8fafc" }}>{m.title}</strong>
                          <p className="muted" style={{ fontSize: "0.74rem", margin: "2px 0 0 0" }}>
                            {m.standard || m.full}
                          </p>
                        </div>
                        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                          <div style={SUARA_CARD_BADGE_STYLE}>
                            <span style={{ fontSize: "1.1rem", fontWeight: 900, color: "#6ee7b7" }}>{getMissionSuara(m)}</span>
                            <span style={{ fontSize: "0.58rem", fontWeight: 800, letterSpacing: "0.08em", color: "#d1fae5" }}>SUARA</span>
                          </div>
                          <span className="muted">
                            <Icon name="chevron-right" size={15} />
                          </span>
                        </div>
                      </button>
                    ))
                  )}
                </div>
              )}

              {/* Daftar Riwayat / Asal-Usul Suara */}
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                <div style={{ fontSize: "0.7rem", fontWeight: 700, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.08em" }}>Riwayat Aksi ({suaraDrawerContent.logs.length})</div>

                {suaraDrawerContent.logs.length === 0 ? (
                  <div className="sub-box muted" style={{ fontSize: "0.82rem", textAlign: "center", padding: "18px 12px" }}>
                    Belum ada riwayat aksi tercatat untuk kategori ini.
                  </div>
                ) : (
                  suaraDrawerContent.logs.map((log) => {
                    const logMode = MODE_LABELS[log.mode] || MODE_LABELS.normal;
                    const linkedMission = findMissionByLog(log);
                    return (
                      <div
                        key={log.id}
                        className="sub-box"
                        style={{
                          display: "flex",
                          flexDirection: "column",
                          gap: 8,
                          borderColor: "rgba(148,163,184,0.18)",
                        }}
                      >
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
                          <div style={{ minWidth: 0, flex: 1 }}>
                            <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 6, marginBottom: 4 }}>
                              <span className={`pill-badge ${logMode.badge}`}>{logMode.label}</span>
                              <span className="pill-badge pill-indigo" style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                                <Icon name="identity" size={11} /> {log.identity}
                              </span>
                              {log.category && <span className="pill-badge pill-category">{log.category}</span>}
                            </div>
                            <strong style={{ fontSize: "0.92rem", color: "#f8fafc" }}>{log.title}</strong>
                            <div className="muted" style={{ fontSize: "0.72rem", marginTop: 2, display: "flex", alignItems: "center", gap: 6 }}>
                              <Icon name="calendar" size={12} />
                              <span>{log.date || "-"}</span>
                              <span>•</span>
                              <Icon name="clock" size={12} />
                              <span>{log.time || "-"}</span>
                            </div>
                          </div>
                          <div style={SUARA_CARD_BADGE_STYLE}>
                            <span style={{ fontSize: "1.02rem", fontWeight: 900, color: "#6ee7b7" }}>+{log.suara || 1}</span>
                            <span style={{ fontSize: "0.56rem", fontWeight: 800, letterSpacing: "0.08em", color: "#d1fae5" }}>SUARA</span>
                          </div>
                        </div>

                        {log.targetDone && <div style={{ fontSize: "0.8rem", color: "#e2e8f0", padding: "7px 10px", borderRadius: 8, background: "rgba(2,6,23,0.45)", border: "1px solid rgba(148,163,184,0.12)" }}>{log.targetDone}</div>}

                        {suaraDrawer.type === "mode" && linkedMission && (
                          <button
                            type="button"
                            onClick={() => openSuaraDrawer("mission", linkedMission.id, true)}
                            style={{
                              alignSelf: "flex-start",
                              background: "none",
                              border: "none",
                              padding: 0,
                              color: "#6ee7b7",
                              fontSize: "0.74rem",
                              fontWeight: 600,
                              cursor: "pointer",
                              display: "inline-flex",
                              alignItems: "center",
                              gap: 4,
                            }}
                          >
                            Lihat detail misi lengkap <Icon name="chevron-right" size={13} />
                          </button>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL TIMER */}
      {timerModal && (
        <div
          className="modal-backdrop"
          onClick={() => {
            setTimerRun(false);
            setTimerModal(null);
          }}
        >
          <div className="modal-box" onClick={(e) => e.stopPropagation()} style={{ textAlign: "center" }}>
            <span className="pill-badge pill-amber" style={{ alignSelf: "center", display: "inline-flex", alignItems: "center", gap: 5 }}>
              <Icon name="clock" size={13} /> Fokus Starter
            </span>
            <h3 style={{ fontSize: "1.1rem", fontWeight: 700 }}>{timerModal.title}</h3>
            <p className="muted">“{timerModal.subtitle}”</p>
            <div className="timer-display">{fmtTime(timerLeft)}</div>
            <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 8 }}>
              <button className="btn btn-amber" onClick={() => setTimerRun(!timerRun)}>
                {timerRun ? "Jeda" : "Mulai"}
              </button>
              <button
                className="btn btn-dark"
                onClick={() => {
                  setTimerRun(false);
                  setTimerLeft(timerModal.seconds);
                }}
              >
                Ulangi
              </button>
              <button
                className="btn btn-emerald-soft"
                onClick={() => {
                  setTimerRun(false);
                  setTimerModal(null);
                  notify("Hambatan awal berhasil dilewati!");
                }}
              >
                Selesai Demo
              </button>
              <button
                className="btn btn-dark"
                onClick={() => {
                  setTimerRun(false);
                  setTimerModal(null);
                }}
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL FUN PIVOT */}
      {funModal && (
        <div className="modal-backdrop" onClick={() => setFunModal(null)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <h3 style={{ display: "flex", alignItems: "center", gap: 8, fontSize: "1.05rem", fontWeight: 700 }}>
              <Icon name="sparkles" size={18} /> Bikin Seru! ({funModal.title})
            </h3>
            <p className="muted">“Bagaimana jika kebiasaan ini terasa menyenangkan?”</p>
            <input className="input" value={funInput} onChange={(e) => setFunInput(e.target.value)} placeholder="Tulis versi yang paling seru..." />
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
              {["Sambil putar playlist favorit", "Ganti lokasi ke kafe / luar", "Jadikan tantangan 5 menit"].map((s) => (
                <button key={s} className="btn btn-dark" style={{ fontSize: "0.72rem" }} onClick={() => setFunInput(s)}>
                  + {s}
                </button>
              ))}
            </div>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
              <button className="btn btn-dark" onClick={() => setFunModal(null)}>
                Batal
              </button>
              <button
                className="btn btn-indigo"
                onClick={async () => {
                  const nextFun = funInput.trim();
                  const targetId = funModal.id;
                  setState((p) => ({
                    ...p,
                    missions: p.missions.map((m) => (m.id === targetId ? { ...m, fun: nextFun } : m)),
                  }));
                  setFunModal(null);

                  const { error } = await supabase.from("missions").update({ fun_pivot: nextFun }).eq("id", targetId);
                  if (error) {
                    console.error("Gagal simpan fun pivot di Supabase:", error);
                    notify("Gagal simpan ke Supabase.");
                    return;
                  }
                  notify("Alternatif seru disimpan ke Supabase!");
                }}
              >
                Simpan
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL EDIT LENGKAP MISI */}
      {editModal && (
        <div className="modal-backdrop" onClick={() => setEditModal(null)}>
          <form className="modal-box" onClick={(e) => e.stopPropagation()} onSubmit={submitEditMission}>
            <h3 style={{ display: "flex", alignItems: "center", gap: 8, fontSize: "1.05rem", fontWeight: 700 }}>
              <Icon name="edit" size={17} /> Edit Detail Misi
            </h3>

            <label className="form-field">
              <span>Judul Misi</span>
              <input className="input" required value={editModal.title} onChange={(e) => setEditModal({ ...editModal, title: e.target.value })} />
            </label>

            <div className="grid-2" style={{ gap: 10 }}>
              <label className="form-field">
                <span>Identitas Target</span>
                <input className="input" required value={editModal.identity} onChange={(e) => setEditModal({ ...editModal, identity: e.target.value })} />
              </label>
              <label className="form-field">
                <span>Kategori</span>
                <select className="input" value={editModal.category} onChange={(e) => setEditModal({ ...editModal, category: e.target.value })}>
                  {CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="grid-2" style={{ gap: 10 }}>
              <label className="form-field">
                <span>Tipe Jadwal</span>
                <select className="input" value={editModal.repeatType || "daily"} onChange={(e) => setEditModal({ ...editModal, repeatType: e.target.value })}>
                  <option value="daily">Repeat Terus (Harian)</option>
                  <option value="once_today">1 Hari 1 Kali</option>
                  <option value="by_date">Sesuai Tanggal</option>
                </select>
              </label>
              {editModal.repeatType === "by_date" && (
                <label className="form-field">
                  <span>Pilih Tanggal</span>
                  <input type="date" className="input" required value={editModal.targetDate || getLocalDateStr()} onChange={(e) => setEditModal({ ...editModal, targetDate: e.target.value })} />
                </label>
              )}
            </div>

            <label className="form-field">
              <span>Mode Peak (Versi Penuh)</span>
              <input className="input" required value={editModal.full} onChange={(e) => setEditModal({ ...editModal, full: e.target.value })} />
            </label>

            <label className="form-field">
              <span>Mode Medium (Versi Standar)</span>
              <input className="input" required value={editModal.standard} onChange={(e) => setEditModal({ ...editModal, standard: e.target.value })} />
            </label>

            <label className="form-field">
              <span>Mode Less (Versi Mikro 2–5 Menit)</span>
              <input className="input" required value={editModal.micro} onChange={(e) => setEditModal({ ...editModal, micro: e.target.value })} />
            </label>

            <label className="form-field">
              <span>Fun Pivot (Bikin Seru)</span>
              <input className="input" placeholder="Opsional: cara agar terasa menyenangkan..." value={editModal.fun} onChange={(e) => setEditModal({ ...editModal, fun: e.target.value })} />
            </label>

            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 4 }}>
              <button type="button" className="btn btn-dark" onClick={() => setEditModal(null)}>
                Batal
              </button>
              <button type="submit" className="btn btn-emerald">
                Simpan Perubahan
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL PERINGATAN HAPUS */}
      {deleteConfirm && (
        <div className="modal-backdrop" onClick={() => setDeleteConfirm(null)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 400, textAlign: "center" }}>
            <div style={{ display: "flex", justifyContent: "center", color: "#fb7185" }}>
              <Icon name="alert" size={34} />
            </div>
            <h3 style={{ fontSize: "1.05rem", fontWeight: 700 }}>{deleteConfirm.permanent ? "Hapus Permanen?" : "Pindahkan ke Tempat Sampah?"}</h3>
            <p className="muted" style={{ fontSize: "0.84rem" }}>
              {deleteConfirm.permanent ? (
                <>
                  Misi <strong>"{deleteConfirm.mission.title}"</strong> akan dihapus selamanya dari Supabase dan tidak bisa dipulihkan kembali.
                </>
              ) : (
                <>
                  Misi <strong>"{deleteConfirm.mission.title}"</strong> belum terhapus permanen dan masih bisa dipulihkan kapan saja dari menu <strong>dll → Sampah</strong>.
                </>
              )}
            </p>
            <div style={{ display: "flex", justifyContent: "center", gap: 10, marginTop: 6 }}>
              <button type="button" className="btn btn-dark" onClick={() => setDeleteConfirm(null)}>
                Batal
              </button>
              <button type="button" className="btn btn-danger" onClick={() => (deleteConfirm.permanent ? deletePermanently(deleteConfirm.mission) : moveMissionToTrash(deleteConfirm.mission))}>
                {deleteConfirm.permanent ? "Ya, Hapus Permanen" : "Ya, Hapus"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL TAMBAH MISI */}
      {addOpen && (
        <div className="modal-backdrop" onClick={() => setAddOpen(false)}>
          <form className="modal-box" onClick={(e) => e.stopPropagation()} onSubmit={submitMission}>
            <h3 style={{ fontSize: "1.05rem", fontWeight: 700 }}>Tambah Misi Baru</h3>
            <input className="input" required placeholder="Judul Misi (cth: Membaca Buku)" value={newMission.title} onChange={(e) => setNewMission({ ...newMission, title: e.target.value })} />
            <div className="grid-2" style={{ gap: 10 }}>
              <input className="input" required placeholder="Identitas Target (cth: Pembelajar)" value={newMission.identity} onChange={(e) => setNewMission({ ...newMission, identity: e.target.value })} />
              <select className="input" value={newMission.category} onChange={(e) => setNewMission({ ...newMission, category: e.target.value })}>
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid-2" style={{ gap: 10 }}>
              <select className="input" value={newMission.repeatType} onChange={(e) => setNewMission({ ...newMission, repeatType: e.target.value })}>
                <option value="daily">Repeat Terus (Harian)</option>
                <option value="once_today">1 Hari 1 Kali</option>
                <option value="by_date">Sesuai Tanggal</option>
              </select>
              {newMission.repeatType === "by_date" && <input type="date" className="input" required value={newMission.targetDate} onChange={(e) => setNewMission({ ...newMission, targetDate: e.target.value })} />}
            </div>
            <input className="input" required placeholder="Mode Peak (Versi Penuh)" value={newMission.full} onChange={(e) => setNewMission({ ...newMission, full: e.target.value })} />
            <input className="input" placeholder="Mode Medium (Versi Standar)" value={newMission.standard} onChange={(e) => setNewMission({ ...newMission, standard: e.target.value })} />
            <input className="input" required placeholder="Mode Less (Versi Mikro 2–5 Menit)" value={newMission.micro} onChange={(e) => setNewMission({ ...newMission, micro: e.target.value })} />
            <input className="input" placeholder="Alternatif Seru (Fun Pivot)" value={newMission.fun} onChange={(e) => setNewMission({ ...newMission, fun: e.target.value })} />
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
              <button type="button" className="btn btn-dark" onClick={() => setAddOpen(false)}>
                Batal
              </button>
              <button type="submit" className="btn btn-emerald">
                Simpan Misi
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL DETAIL MISI + 3 GRAFIK */}
      {detailModal && <MissionDetailModal mission={detailModal} onClose={() => setDetailModal(null)} onStartTimer={(m) => openTimer(m.title, 180, "Bersedialah tidak nyaman selama 3 menit pertama, sisanya akan mengalir.")} />}

      {/* MODAL PEMBACA ARTIKEL (FULLSCREEN DI DALAM WEB) */}
      {activeArticle && (
        <div
          className="modal-backdrop"
          onClick={articleFullscreen ? undefined : closeArticleReader}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 9999,
            padding: articleFullscreen ? 0 : 12,
            background: articleFullscreen ? "#0f172a" : "rgba(2, 6, 23, 0.85)",
          }}
        >
          <div
            className="modal-box"
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "100%",
              maxWidth: articleFullscreen ? "100vw" : 1120,
              height: articleFullscreen ? "100dvh" : "90dvh",
              maxHeight: articleFullscreen ? "100dvh" : "90dvh",
              borderRadius: articleFullscreen ? 0 : undefined,
              border: articleFullscreen ? "none" : undefined,
              margin: 0,
              padding: 0,
              overflow: "hidden",
              display: "flex",
              flexDirection: "column",
              background: "#0f172a",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 8,
                padding: articleFullscreen ? "8px 12px" : "12px 16px",
                borderBottom: "1px solid var(--border)",
                background: "#0b1220",
                flexShrink: 0,
              }}
            >
              <div style={{ minWidth: 0, flex: 1 }}>
                <h3
                  style={{
                    fontSize: articleFullscreen ? "0.9rem" : "0.98rem",
                    fontWeight: 700,
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                  }}
                >
                  {activeArticle.title}
                </h3>
                {!articleFullscreen && (
                  <span className="muted" style={{ fontSize: "0.72rem" }}>
                    {activeArticle.fileName} • Tema Gelap Otomatis
                  </span>
                )}
              </div>
              <div style={{ display: "flex", gap: 6, flexShrink: 0 }}>
                <button type="button" className="btn btn-indigo-soft" onClick={() => setArticleFullscreen((prev) => !prev)} style={{ display: "inline-flex", alignItems: "center", gap: 5, padding: "6px 10px", fontSize: "0.78rem" }}>
                  <Icon name={articleFullscreen ? "minimize" : "maximize"} size={14} />
                  <span>{articleFullscreen ? "Normal" : "Full"}</span>
                </button>
                <button type="button" className="btn btn-dark" onClick={closeArticleReader} style={{ padding: "6px 12px", fontSize: "0.78rem" }}>
                  Tutup
                </button>
              </div>
            </div>
            <iframe
              title={activeArticle.title}
              srcDoc={activeArticle.html}
              sandbox="allow-scripts allow-downloads allow-same-origin"
              style={{
                flex: 1,
                width: "100%",
                height: "100%",
                border: 0,
                display: "block",
                background: "#0f172a",
              }}
            />
          </div>
        </div>
      )}

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
