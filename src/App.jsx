import { useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "./api/supabaseClient";
import MissionDetailModal from "./components/MissionDetailModal";
import RelayTab from "./components/RelayTab";
import { DEFAULT_STATE } from "./data/seedData";

const STORAGE_KEY = "kustodian_anti_gagal_react_v2";
const ARTICLES_STORAGE_KEY = "kustodian_uploaded_articles_v1";
const NAV_ORDER_KEY = "kustodian_nav_order_v1";

const DEFAULT_NAV_ORDER = ["home", "misi", "riwayat", "identitas", "estafet", "debugger", "sampah"];

// Helper konversi HEX ke RGBA untuk efek glass ringan di kartu misi
function hexToRgba(hex, alpha = 0.2) {
  if (!hex || typeof hex !== "string") return `rgba(148, 163, 184, ${alpha})`;
  let clean = hex.replace("#", "").trim();
  if (clean.length === 3) {
    clean = clean
      .split("")
      .map((c) => c + c)
      .join("");
  }
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return `rgba(148, 163, 184, ${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

// Skema warna: Peak (Hijau), Medium (Oranye), Less (Merah)
const MODE_LABELS = {
  peak: {
    label: "Peak",
    badge: "pill-emerald",
    desc: "Versi Penuh",
    color: "#4ade80",
    hex: "#22c55e",
    glow: "0 0 12px rgba(34, 197, 94, 0.72)",
    bg: "rgba(34, 197, 94, 0.2)",
    border: "rgba(74, 222, 128, 0.65)",
    textOnSolid: "#052e16",
    rank: 3,
  },
  normal: {
    label: "Medium",
    badge: "pill-amber",
    desc: "Versi Standar",
    color: "#fb923c",
    hex: "#f97316",
    glow: "0 0 12px rgba(249, 115, 22, 0.72)",
    bg: "rgba(249, 115, 22, 0.2)",
    border: "rgba(251, 146, 60, 0.65)",
    textOnSolid: "#431407",
    rank: 2,
  },
  low: {
    label: "Less",
    badge: "pill-danger",
    desc: "Versi Mikro",
    color: "#f87171",
    hex: "#ef4444",
    glow: "0 0 12px rgba(239, 68, 68, 0.72)",
    bg: "rgba(239, 68, 68, 0.2)",
    border: "rgba(248, 113, 113, 0.65)",
    textOnSolid: "#450a0a",
    rank: 1,
  },
};

const REPEAT_OPTIONS = {
  daily: { label: "Repeat Terus (Harian)", short: "Repeat Harian", badge: "pill-emerald" },
  once_today: { label: "1 Hari 1 Kali", short: "1x Saja", badge: "pill-amber" },
  by_date: { label: "Sesuai Tanggal", short: "Terjadwal", badge: "pill-indigo" },
};

const CATEGORIES = ["Kesehatan", "Karya", "Pikiran", "Finansial", "Sosial", "Lainnya"];

const MONTH_NAMES = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
const DAY_HEADERS = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
const DAY_NAMES_FULL = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];

const ACCENT_PALETTES = {
  emerald: { main: "#22c55e", light: "#4ade80", border: "rgba(74, 222, 128, 0.55)" },
  indigo: { main: "#818cf8", light: "#a5b4fc", border: "rgba(129, 140, 248, 0.55)" },
  amber: { main: "#f97316", light: "#fb923c", border: "rgba(251, 146, 60, 0.55)" },
  red: { main: "#ef4444", light: "#f87171", border: "rgba(248, 113, 113, 0.55)" },
};

const SUARA_HERO_NUM_STYLE = {
  fontSize: "clamp(2rem, 6vw, 2.85rem)",
  fontWeight: 900,
  lineHeight: 1,
  letterSpacing: "-0.03em",
  background: "linear-gradient(135deg, #4ade80 0%, #22c55e 45%, #a5b4fc 100%)",
  WebkitBackgroundClip: "text",
  WebkitTextFillColor: "transparent",
};

const SUARA_HERO_LABEL_STYLE = {
  fontSize: "0.78rem",
  fontWeight: 800,
  letterSpacing: "0.14em",
  textTransform: "uppercase",
  color: "#4ade80",
};

const SUARA_CARD_BADGE_STYLE = {
  display: "inline-flex",
  alignItems: "baseline",
  gap: 5,
  padding: "5px 11px",
  borderRadius: 12,
  background: "linear-gradient(135deg, rgba(34,197,94,0.2), rgba(99,102,241,0.14))",
  border: "1px solid rgba(74,222,128,0.45)",
  flexShrink: 0,
};

const INTERACTIVE_CARD_STYLE = {
  cursor: "pointer",
  transition: "border-color 0.2s ease, transform 0.15s ease, background 0.2s ease",
};

const SELECT_COMPACT_STYLE = {
  background: "rgba(15,23,42,0.92)",
  color: "#f8fafc",
  border: "1px solid rgba(148,163,184,0.28)",
  borderRadius: 8,
  padding: "4px 8px",
  fontSize: "0.76rem",
  fontWeight: 700,
  cursor: "pointer",
  outline: "none",
};

function getModeBadgeStyle(modeKey) {
  const info = MODE_LABELS[modeKey] || MODE_LABELS.normal;
  return {
    background: info.bg,
    color: info.color,
    border: `1px solid ${info.border}`,
  };
}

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
  const dt = new Date(y, m - 1, d);
  const dayName = DAY_NAMES_FULL[dt.getDay()];
  return `${dayName}, ${d} ${MONTH_NAMES[m - 1]} ${y}`;
}

function formatLiveClock(dateObj) {
  const h = String(dateObj.getHours()).padStart(2, "0");
  const m = String(dateObj.getMinutes()).padStart(2, "0");
  const s = String(dateObj.getSeconds()).padStart(2, "0");
  return `${h}:${m}:${s}`;
}

function buildYearOptions(currentYear) {
  const start = currentYear - 2;
  const end = currentYear + 5;
  const list = [];
  for (let y = start; y <= end; y += 1) list.push(y);
  return list;
}

function computeHabitStats(logs = []) {
  const dateCounts = {};
  const dateModes = {};
  const dateModeCounts = {};
  const byDate = {};

  logs.forEach((item) => {
    const d = item?.date || item?.logged_date;
    if (!d) return;

    const suara = item.suara || 1;
    dateCounts[d] = (dateCounts[d] || 0) + suara;

    if (!byDate[d]) byDate[d] = [];
    byDate[d].push(item);

    const mKey = MODE_LABELS[item.mode] ? item.mode : "normal";
    if (!dateModeCounts[d]) {
      dateModeCounts[d] = { peak: 0, normal: 0, low: 0 };
    }
    dateModeCounts[d][mKey] += suara;

    const existing = dateModes[d];
    if (!existing || MODE_LABELS[mKey].rank > MODE_LABELS[existing].rank) {
      dateModes[d] = mKey;
    }
  });

  const sortedDates = Object.keys(dateCounts).sort();
  const activeDays = sortedDates.length;
  const todayStr = getLocalDateStr();
  const yesterdayStr = addDays(todayStr, -1);

  let currentStreak = 0;
  if (dateCounts[todayStr] || dateCounts[yesterdayStr]) {
    let cursor = dateCounts[todayStr] ? todayStr : yesterdayStr;
    while (dateCounts[cursor]) {
      currentStreak += 1;
      cursor = addDays(cursor, -1);
    }
  }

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

  let activeLast30 = 0;
  for (let i = 0; i < 30; i += 1) {
    if (dateCounts[addDays(todayStr, -i)]) activeLast30 += 1;
  }
  const rate30 = Math.round((activeLast30 / 30) * 100);

  return {
    dateCounts,
    dateModes,
    dateModeCounts,
    byDate,
    activeDays,
    currentStreak,
    longestStreak,
    activeLast30,
    rate30,
  };
}

function isMissionForToday(mission, todayStr) {
  const type = mission.repeatType || "daily";
  if (type === "daily") return true;
  if (type === "by_date") return mission.targetDate === todayStr;
  if (type === "once_today") return !mission.targetDate || mission.targetDate === todayStr;
  return true;
}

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
  const cardColor = String(raw?.cardColor || raw?.card_color || "").trim();

  return {
    id: `m_${Date.now()}_${index}_${Math.floor(Math.random() * 1000)}`,
    title,
    identity: String(raw?.identity || raw?.identitas || "Konsisten").trim() || "Konsisten",
    category,
    full,
    standard,
    micro,
    fun: String(raw?.fun || raw?.fun_pivot || raw?.funPivot || "").trim(),
    cardColor,
    suara: 0,
    selectedMode,
    doneToday: false,
    status: "Belum",
    isDeleted: false,
    deletedAt: null,
    repeatType,
    targetDate,
  };
}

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
    cardColor: row.card_color || "",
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
    note: row.note || "",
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
    --primary: #22c55e !important;
    --on-primary: #052e16 !important;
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
  a { color: #4ade80 !important; }
  input[type="text"], input[type="number"], select, textarea {
    background-color: #0b1220 !important;
    color: #f1f5f9 !important;
    border-color: #475569 !important;
  }
  .control-panel, .vote-log-item, .stage-btn, .tab-chip {
    background-color: #1e293b !important;
    color: #e2e8f0 !important;
    border-color: #334155 !important;
  }
  .tab-chip[aria-pressed="true"], .btn:not(.btn-secondary):not(.btn-accent) {
    background-color: #22c55e !important;
    color: #052e16 !important;
    border-color: #22c55e !important;
  }
  .gridline { stroke: #334155 !important; }
  .baseline, .anno-leader { stroke: #94a3b8 !important; }
  .axis-tick, .label-context { fill: #94a3b8 !important; }
  .anno-text { fill: #e2e8f0 !important; }
  * {
    scrollbar-width: thin !important;
    scrollbar-color: rgba(148, 163, 184, 0.25) transparent !important;
  }
  *::-webkit-scrollbar { width: 6px !important; height: 6px !important; }
  *::-webkit-scrollbar-track { background: transparent !important; }
  *::-webkit-scrollbar-thumb { background: rgba(148, 163, 184, 0.25) !important; border-radius: 999px !important; }
  *::-webkit-scrollbar-thumb:hover { background: rgba(74, 222, 128, 0.55) !important; }
  *::-webkit-scrollbar-button { display: none !important; width: 0 !important; height: 0 !important; }
  *::-webkit-scrollbar-corner { background: transparent !important; }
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
    case "note":
      return (
        <svg {...props}>
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <polyline points="14 2 14 8 20 8" />
          <line x1="8" y1="13" x2="16" y2="13" />
          <line x1="8" y1="17" x2="13" y2="17" />
        </svg>
      );
    case "palette":
      return (
        <svg {...props}>
          <circle cx="13.5" cy="6.5" r=".5" fill="currentColor" />
          <circle cx="17.5" cy="10.5" r=".5" fill="currentColor" />
          <circle cx="8.5" cy="7.5" r=".5" fill="currentColor" />
          <circle cx="6.5" cy="12.5" r=".5" fill="currentColor" />
          <path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z" />
        </svg>
      );
    default:
      return null;
  }
}

function OakSvg({ total }) {
  if (total >= 20) {
    return (
      <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="#4ade80" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 22v-7" />
        <path d="M12 15c-4.5 0-8-3-8-7 0-2.5 2-4.5 4.5-4.5 1 0 2 .3 2.8.9A4.5 4.5 0 0 1 15.5 3.5C18 3.5 20 5.5 20 8c0 4-3.5 7-8 7Z" />
      </svg>
    );
  }
  if (total >= 10) {
    return (
      <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="#4ade80" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 22v-9" />
        <path d="M12 13C12 8.5 8.5 5 4 5c0 4.5 3.5 8 8 8Z" />
        <path d="M12 13c0-4.5 3.5-8 8-8 0 4.5-3.5 8-8 8Z" />
      </svg>
    );
  }
  return (
    <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="#fb923c" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 3c-1.5 1-2 2.5-2 3.5h4c0-1-.5-2.5-2-3.5Z" />
      <path d="M6 9a6 6 0 0 1 12 0c0 4.5-3 8.5-6 11-3-2.5-6-6.5-6-11Z" />
      <path d="M6 9h12" />
    </svg>
  );
}

/* ---------- MINI STRIP 7 HARI TERAKHIR ---------- */
function MiniHabitStrip({ logs }) {
  const stats = useMemo(() => computeHabitStats(logs), [logs]);
  const todayStr = getLocalDateStr();
  const last7 = Array.from({ length: 7 }, (_, idx) => {
    const dStr = addDays(todayStr, idx - 6);
    const modeKey = stats.dateModes[dStr] || null;
    return {
      date: dStr,
      count: stats.dateCounts[dStr] || 0,
      modeKey,
      isToday: dStr === todayStr,
    };
  });

  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, width: "100%" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
        {last7.map((d) => {
          const active = d.count > 0;
          const mInfo = active ? MODE_LABELS[d.modeKey || "normal"] : null;
          return (
            <span
              key={d.date}
              title={active ? `${formatDateId(d.date)}: ${d.count} suara (Mode ${mInfo.label})` : `${formatDateId(d.date)}: belum selesai`}
              style={{
                width: 12,
                height: 12,
                borderRadius: 3.5,
                background: active ? mInfo.hex : "rgba(148,163,184,0.14)",
                border: active ? `1px solid ${mInfo.color}` : d.isToday ? "1px dashed rgba(248,250,252,0.5)" : "1px solid rgba(148,163,184,0.18)",
                boxShadow: active ? mInfo.glow : "none",
                display: "inline-block",
              }}
            />
          );
        })}
      </div>
      <span style={{ fontSize: "0.68rem", color: stats.currentStreak > 0 ? "#4ade80" : "var(--muted)", fontWeight: 700 }}>{stats.currentStreak > 0 ? `Streak ${stats.currentStreak} hari` : "7 hari terakhir"}</span>
    </div>
  );
}

/* ---------- DAFTAR DETAIL MISI SAAT TANGGAL DIKALENDER DIKLIK ---------- */
function SelectedDayLogs({ selectedDate, logs = [] }) {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: 8,
        paddingTop: 10,
        borderTop: "1px solid rgba(148,163,184,0.18)",
      }}
    >
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 6, fontSize: "0.78rem" }}>
        <strong style={{ color: "#f8fafc", display: "inline-flex", alignItems: "center", gap: 6 }}>
          <Icon name="calendar" size={14} /> {formatDateId(selectedDate)}
        </strong>
        <span className="pill-badge pill-emerald" style={{ fontSize: "0.66rem" }}>
          {logs.length} misi selesai
        </span>
      </div>

      {logs.length === 0 ? (
        <p className="muted" style={{ fontSize: "0.76rem", margin: 0, padding: "8px 10px", borderRadius: 9, background: "rgba(15,23,42,0.55)" }}>
          Belum ada misi yang diselesaikan pada tanggal ini.
        </p>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          {logs.map((log, idx) => {
            const mInfo = MODE_LABELS[log.mode] || MODE_LABELS.normal;
            return (
              <div
                key={log.id || `${selectedDate}_${idx}`}
                style={{
                  padding: "9px 11px",
                  borderRadius: 10,
                  background: "rgba(15,23,42,0.88)",
                  borderLeft: `3.5px solid ${mInfo.hex}`,
                  borderTop: "1px solid rgba(148,163,184,0.12)",
                  borderRight: "1px solid rgba(148,163,184,0.12)",
                  borderBottom: "1px solid rgba(148,163,184,0.12)",
                  display: "flex",
                  flexDirection: "column",
                  gap: 4,
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  <strong style={{ fontSize: "0.84rem", color: "#f8fafc" }}>{log.title}</strong>
                  <span style={{ fontSize: "0.68rem", fontWeight: 800, color: mInfo.color, display: "inline-flex", alignItems: "center", gap: 4 }}>
                    {mInfo.label} • <Icon name="clock" size={11} /> {log.time || "-"}
                  </span>
                </div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6, fontSize: "0.71rem" }} className="muted">
                  <span>Identitas: {log.identity || "Konsisten"}</span>
                  {log.category && <span>• {log.category}</span>}
                  <span>• Target: {log.targetDone || "-"}</span>
                </div>
                {log.note && <div style={{ fontSize: "0.74rem", color: "#e2e8f0", fontStyle: "italic", paddingTop: 2 }}>“{log.note}”</div>}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ---------- PELACAK HABIT KALENDER BULANAN PENUH (MERAH/ORANYE/HIJAU SINKRON) ---------- */
function HabitTrackerGrid({ logs, accent = "emerald", title = "Pelacak Konsistensi", showStats = true, compact = false }) {
  const palette = ACCENT_PALETTES[accent] || ACCENT_PALETTES.emerald;
  const stats = useMemo(() => computeHabitStats(logs), [logs]);
  const [nowTick, setNowTick] = useState(() => new Date());

  useEffect(() => {
    const t = setInterval(() => setNowTick(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  const todayStr = getLocalDateStr(nowTick);
  const currentYear = nowTick.getFullYear();
  const yearOptions = useMemo(() => buildYearOptions(currentYear), [currentYear]);

  const [viewYear, setViewYear] = useState(currentYear);
  const [viewMonth, setViewMonth] = useState(nowTick.getMonth());
  const [selectedDate, setSelectedDate] = useState(todayStr);

  const firstDayJs = new Date(viewYear, viewMonth, 1).getDay();
  const mondayOffset = (firstDayJs + 6) % 7;
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

  const cells = [];
  for (let i = 0; i < mondayOffset; i += 1) cells.push(null);
  for (let day = 1; day <= daysInMonth; day += 1) {
    const mm = String(viewMonth + 1).padStart(2, "0");
    const dd = String(day).padStart(2, "0");
    const dateStr = `${viewYear}-${mm}-${dd}`;
    const mc = stats.dateModeCounts[dateStr] || { peak: 0, normal: 0, low: 0 };
    cells.push({
      day,
      dateStr,
      count: stats.dateCounts[dateStr] || 0,
      modeKey: stats.dateModes[dateStr] || null,
      modeCounts: mc,
      peak: mc.peak,
      normal: mc.normal,
      low: mc.low,
    });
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

  const goToday = () => {
    const dt = new Date();
    setViewYear(dt.getFullYear());
    setViewMonth(dt.getMonth());
    setSelectedDate(getLocalDateStr(dt));
  };

  const selectedLogs = stats.byDate[selectedDate] || [];
  const selectedCount = stats.dateCounts[selectedDate] || 0;
  const selectedModes = stats.dateModeCounts[selectedDate] || { peak: 0, normal: 0, low: 0 };

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: 12,
        padding: compact ? "12px" : "14px",
        borderRadius: 14,
        background: "rgba(2,6,23,0.48)",
        border: `1px solid ${palette.border}`,
      }}
    >
      {/* Header + Jam Real-Time */}
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 7, flexWrap: "wrap" }}>
          <span style={{ color: palette.light, display: "inline-flex" }}>
            <Icon name="calendar" size={15} />
          </span>
          <span style={{ fontSize: "0.78rem", fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.07em", color: "#f8fafc" }}>{title}</span>
          <span
            style={{
              fontSize: "0.68rem",
              fontWeight: 700,
              color: "#94a3b8",
              padding: "2px 7px",
              borderRadius: 999,
              background: "rgba(15,23,42,0.85)",
              border: "1px solid rgba(148,163,184,0.18)",
              fontVariantNumeric: "tabular-nums",
            }}
          >
            {formatLiveClock(nowTick)} WIB
          </span>
        </div>

        {/* Kontrol Pilih Bulan, Tahun, dan Tombol Hari Ini */}
        <div style={{ display: "flex", alignItems: "center", gap: 5, flexWrap: "wrap" }}>
          <button type="button" className="icon-action-btn" onClick={goPrevMonth} title="Bulan sebelumnya" style={{ width: 28, height: 28 }}>
            <Icon name="chevron-left" size={14} />
          </button>

          <select aria-label="Pilih bulan" value={viewMonth} onChange={(e) => setViewMonth(Number(e.target.value))} style={SELECT_COMPACT_STYLE}>
            {MONTH_NAMES.map((mName, idx) => (
              <option key={mName} value={idx}>
                {mName}
              </option>
            ))}
          </select>

          <select aria-label="Pilih tahun" value={viewYear} onChange={(e) => setViewYear(Number(e.target.value))} style={SELECT_COMPACT_STYLE}>
            {yearOptions.map((yr) => (
              <option key={yr} value={yr}>
                {yr}
              </option>
            ))}
          </select>

          <button type="button" className="icon-action-btn" onClick={goNextMonth} title="Bulan berikutnya" style={{ width: 28, height: 28 }}>
            <Icon name="chevron-right" size={14} />
          </button>

          <button
            type="button"
            onClick={goToday}
            style={{
              background: "rgba(34,197,94,0.14)",
              color: "#4ade80",
              border: "1px solid rgba(74,222,128,0.4)",
              borderRadius: 8,
              padding: "4px 8px",
              fontSize: "0.7rem",
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            Hari Ini
          </button>
        </div>
      </div>

      {/* Legenda Warna Mode */}
      <div style={{ display: "flex", flexWrap: "wrap", gap: 12, fontSize: "0.68rem", color: "#cbd5e1", alignItems: "center" }}>
        <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
          <span style={{ width: 10, height: 10, borderRadius: 3, background: MODE_LABELS.peak.hex, boxShadow: MODE_LABELS.peak.glow }} />
          Peak (Hijau)
        </span>
        <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
          <span style={{ width: 10, height: 10, borderRadius: 3, background: MODE_LABELS.normal.hex, boxShadow: MODE_LABELS.normal.glow }} />
          Medium (Oranye)
        </span>
        <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
          <span style={{ width: 10, height: 10, borderRadius: 3, background: MODE_LABELS.low.hex, boxShadow: MODE_LABELS.low.glow }} />
          Less (Merah)
        </span>
        <span className="muted" style={{ marginLeft: "auto", fontSize: "0.66rem" }}>
          {daysInMonth} hari penuh ditampilkan
        </span>
      </div>

      {/* 4 Kartu Statistik */}
      {showStats && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(92px, 1fr))", gap: 8 }}>
          <div style={{ padding: "8px 10px", borderRadius: 10, background: "rgba(15,23,42,0.8)", border: "1px solid rgba(148,163,184,0.16)" }}>
            <div style={{ fontSize: "0.62rem", color: "var(--muted)", textTransform: "uppercase", fontWeight: 700 }}>Streak Kini</div>
            <div style={{ fontSize: "1.12rem", fontWeight: 900, color: palette.light, marginTop: 2 }}>
              {stats.currentStreak} <span style={{ fontSize: "0.66rem", fontWeight: 600, color: "#cbd5e1" }}>hari</span>
            </div>
          </div>
          <div style={{ padding: "8px 10px", borderRadius: 10, background: "rgba(15,23,42,0.8)", border: "1px solid rgba(148,163,184,0.16)" }}>
            <div style={{ fontSize: "0.62rem", color: "var(--muted)", textTransform: "uppercase", fontWeight: 700 }}>Terpanjang</div>
            <div style={{ fontSize: "1.12rem", fontWeight: 900, color: "#f8fafc", marginTop: 2 }}>
              {stats.longestStreak} <span style={{ fontSize: "0.66rem", fontWeight: 600, color: "#cbd5e1" }}>hari</span>
            </div>
          </div>
          <div style={{ padding: "8px 10px", borderRadius: 10, background: "rgba(15,23,42,0.8)", border: "1px solid rgba(148,163,184,0.16)" }}>
            <div style={{ fontSize: "0.62rem", color: "var(--muted)", textTransform: "uppercase", fontWeight: 700 }}>Hari Aktif</div>
            <div style={{ fontSize: "1.12rem", fontWeight: 900, color: "#f8fafc", marginTop: 2 }}>
              {stats.activeDays} <span style={{ fontSize: "0.66rem", fontWeight: 600, color: "#cbd5e1" }}>total</span>
            </div>
          </div>
          <div style={{ padding: "8px 10px", borderRadius: 10, background: "rgba(15,23,42,0.8)", border: "1px solid rgba(148,163,184,0.16)" }}>
            <div style={{ fontSize: "0.62rem", color: "var(--muted)", textTransform: "uppercase", fontWeight: 700 }}>30 Hari</div>
            <div style={{ fontSize: "1.12rem", fontWeight: 900, color: palette.light, marginTop: 2 }}>{stats.rate30}%</div>
          </div>
        </div>
      )}

      {/* Grid Kalender Penuh 7 Kolom (Multi-warna Merah/Oranye/Hijau) */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(7, minmax(0, 1fr))", gap: compact ? 4 : 6, textAlign: "center" }}>
        {DAY_HEADERS.map((h) => (
          <div key={h} style={{ fontSize: "0.64rem", fontWeight: 700, color: "var(--muted)", paddingBottom: 2 }}>
            {h}
          </div>
        ))}

        {cells.map((cell, idx) => {
          if (!cell) return <div key={`empty_${idx}`} />;
          const active = cell.count > 0;
          const { peak, normal, low } = cell.modeCounts;
          const activeModes = [
            peak > 0 ? { key: "peak", color: MODE_LABELS.peak.hex, count: peak } : null,
            normal > 0 ? { key: "normal", color: MODE_LABELS.normal.hex, count: normal } : null,
            low > 0 ? { key: "low", color: MODE_LABELS.low.hex, count: low } : null,
          ].filter(Boolean);

          const mInfo = active ? MODE_LABELS[cell.modeKey || "normal"] : null;
          const isToday = cell.dateStr === todayStr;
          const isSelected = cell.dateStr === selectedDate;

          let cellBg = "rgba(30,41,59,0.5)";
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
              onClick={() => setSelectedDate(cell.dateStr)}
              title={active ? `${formatDateId(cell.dateStr)}: ${peak} Peak, ${normal} Medium, ${low} Less` : `${formatDateId(cell.dateStr)}: belum ada`}
              style={{
                aspectRatio: "1 / 1",
                minHeight: compact ? 34 : 38,
                borderRadius: 9,
                border: isSelected ? "2px solid #ffffff" : active ? `1.5px solid ${mInfo.color}` : isToday ? "1.5px dashed rgba(248,250,252,0.7)" : "1px solid rgba(148,163,184,0.14)",
                background: cellBg,
                boxShadow: active ? mInfo.glow : "none",
                color: active ? "#052e16" : isToday ? "#f8fafc" : "#64748b",
                fontSize: compact ? "0.72rem" : "0.78rem",
                fontWeight: active || isToday ? 900 : 600,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                gap: 2,
                cursor: "pointer",
                padding: 1,
                lineHeight: 1.05,
                transition: "transform 0.12s ease, box-shadow 0.2s ease",
              }}
            >
              <span style={{ lineHeight: 1, textShadow: activeModes.length > 1 ? "0 1px 2px rgba(255,255,255,0.45)" : "none" }}>{cell.day}</span>
              {active && (
                <div style={{ display: "flex", gap: 2, alignItems: "center" }}>
                  {peak > 0 && <span style={{ width: 5, height: 5, borderRadius: "50%", background: "#052e16", border: "1px solid #86efac" }} />}
                  {normal > 0 && <span style={{ width: 5, height: 5, borderRadius: "50%", background: "#431407", border: "1px solid #fdba74" }} />}
                  {low > 0 && <span style={{ width: 5, height: 5, borderRadius: "50%", background: "#450a0a", border: "1px solid #fca5a5" }} />}
                </div>
              )}
            </button>
          );
        })}
      </div>

      {/* Ringkasan Mode di Tanggal Terpilih */}
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 8,
          fontSize: "0.74rem",
          paddingTop: 6,
          borderTop: "1px solid rgba(148,163,184,0.14)",
        }}
      >
        <span style={{ color: "#e2e8f0" }}>
          {selectedCount > 0 ? (
            <span style={{ display: "inline-flex", gap: 8, flexWrap: "wrap", fontWeight: 800 }}>
              {selectedModes.peak > 0 && <span style={{ color: MODE_LABELS.peak.color }}>{selectedModes.peak} Peak</span>}
              {selectedModes.normal > 0 && <span style={{ color: MODE_LABELS.normal.color }}>{selectedModes.normal} Medium</span>}
              {selectedModes.low > 0 && <span style={{ color: MODE_LABELS.low.color }}>{selectedModes.low} Less</span>}
            </span>
          ) : (
            <span className="muted">Belum ada catatan selesai</span>
          )}
        </span>
        <span className="muted" style={{ fontSize: "0.68rem" }}>
          {stats.activeLast30}/30 hari aktif terakhir
        </span>
      </div>

      {/* Daftar Misi yang Selesai di Tanggal Terpilih */}
      <SelectedDayLogs selectedDate={selectedDate} logs={selectedLogs} />
    </div>
  );
}

/* ---------- DETAIL MISI RINGKAS DI DALAM MODAL ---------- */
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
        <div style={{ padding: "8px 10px", borderRadius: 10, background: MODE_LABELS.peak.bg, border: `1px solid ${MODE_LABELS.peak.border}` }}>
          <div style={{ fontSize: "0.65rem", fontWeight: 800, color: MODE_LABELS.peak.color, textTransform: "uppercase", letterSpacing: "0.06em" }}>Peak (Penuh)</div>
          <div style={{ fontSize: "0.78rem", color: "#f1f5f9", marginTop: 2 }}>{mission.full || "-"}</div>
        </div>
        <div style={{ padding: "8px 10px", borderRadius: 10, background: MODE_LABELS.normal.bg, border: `1px solid ${MODE_LABELS.normal.border}` }}>
          <div style={{ fontSize: "0.65rem", fontWeight: 800, color: MODE_LABELS.normal.color, textTransform: "uppercase", letterSpacing: "0.06em" }}>Medium (Standar)</div>
          <div style={{ fontSize: "0.78rem", color: "#f1f5f9", marginTop: 2 }}>{mission.standard || "-"}</div>
        </div>
        <div style={{ padding: "8px 10px", borderRadius: 10, background: MODE_LABELS.low.bg, border: `1px solid ${MODE_LABELS.low.border}` }}>
          <div style={{ fontSize: "0.65rem", fontWeight: 800, color: MODE_LABELS.low.color, textTransform: "uppercase", letterSpacing: "0.06em" }}>Less (Mikro)</div>
          <div style={{ fontSize: "0.78rem", color: "#f1f5f9", marginTop: 2 }}>{mission.micro || "-"}</div>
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

/* ---------- KOMPONEN PEMILIH WARNA BEBAS (COLOR PICKER) ---------- */
function CustomColorPicker({ value, onChange }) {
  const safeHex = /^#[0-9a-fA-F]{6}$/.test(value || "") ? value : "#22c55e";
  return (
    <div className="form-field">
      <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
        <Icon name="palette" size={14} /> Warna Kartu Misi (Bebas Pilih)
      </span>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 10,
          padding: "8px 10px",
          borderRadius: 10,
          background: value ? `linear-gradient(135deg, ${hexToRgba(value, 0.2)}, rgba(15,23,42,0.7))` : "rgba(15,23,42,0.6)",
          border: `1px solid ${value ? hexToRgba(value, 0.55) : "rgba(148,163,184,0.22)"}`,
        }}
      >
        <input
          type="color"
          value={safeHex}
          onChange={(e) => onChange(e.target.value)}
          title="Pilih warna kartu sesuka hati"
          style={{
            width: 38,
            height: 32,
            padding: 0,
            border: "none",
            borderRadius: 8,
            background: "transparent",
            cursor: "pointer",
            flexShrink: 0,
          }}
        />
        <input type="text" className="input" value={value || ""} placeholder="Default (glass gelap)" onChange={(e) => onChange(e.target.value)} style={{ flex: 1, padding: "6px 10px", fontSize: "0.82rem", fontFamily: "monospace" }} />
        {value && (
          <button type="button" className="btn btn-dark" onClick={() => onChange("")} style={{ padding: "6px 10px", fontSize: "0.74rem", flexShrink: 0 }}>
            Reset
          </button>
        )}
      </div>
    </div>
  );
}

/* ---------- NAVBAR BAWAH REORDERABLE (LONG-PRESS & DRAG RINGAN) ---------- */
function ReorderableNav({ items, activeTab, onSelectTab, onReorder }) {
  const [draggingId, setDraggingId] = useState(null);
  const [dragOffsetX, setDragOffsetX] = useState(0);
  const navRef = useRef(null);
  const longPressTimerRef = useRef(null);
  const itemsRef = useRef(items);
  itemsRef.current = items;

  const dragStateRef = useRef({
    active: false,
    id: null,
    startX: 0,
    lastX: 0,
    suppressClick: false,
  });

  const clearLongPress = () => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  const updateDragPosition = (currentX) => {
    const dx = currentX - dragStateRef.current.startX;
    dragStateRef.current.lastX = currentX;
    setDragOffsetX(dx);

    const navEl = navRef.current;
    if (!navEl) return;
    const buttons = Array.from(navEl.querySelectorAll("[data-nav-id]"));
    const dragId = dragStateRef.current.id;
    const currentItems = itemsRef.current;
    const fromIdx = currentItems.findIndex((i) => i.id === dragId);
    if (fromIdx === -1) return;

    let targetIdx = fromIdx;
    for (let i = 0; i < buttons.length; i += 1) {
      const rect = buttons[i].getBoundingClientRect();
      if (currentX >= rect.left && currentX <= rect.right) {
        targetIdx = i;
        break;
      }
    }

    if (targetIdx !== fromIdx) {
      const next = [...currentItems];
      const [moved] = next.splice(fromIdx, 1);
      next.splice(targetIdx, 0, moved);
      onReorder(next.map((x) => x.id));
      dragStateRef.current.startX = currentX;
      setDragOffsetX(0);
    }
  };

  const startHold = (clientX, itemId) => {
    dragStateRef.current.suppressClick = false;
    dragStateRef.current.startX = clientX;
    dragStateRef.current.lastX = clientX;

    clearLongPress();
    longPressTimerRef.current = setTimeout(() => {
      dragStateRef.current.active = true;
      dragStateRef.current.id = itemId;
      dragStateRef.current.suppressClick = true;
      setDraggingId(itemId);
      setDragOffsetX(0);
      if (navigator.vibrate) {
        try {
          navigator.vibrate(25);
        } catch {}
      }
    }, 320);
  };

  const endDrag = () => {
    clearLongPress();
    if (dragStateRef.current.active) {
      dragStateRef.current.active = false;
      dragStateRef.current.id = null;
      setDraggingId(null);
      setDragOffsetX(0);
    }
  };

  useEffect(() => {
    const onMouseMove = (e) => {
      if (!dragStateRef.current.active) return;
      updateDragPosition(e.clientX);
    };
    const onMouseUp = () => endDrag();

    const onTouchMove = (e) => {
      if (!e.touches || e.touches.length === 0) return;
      const x = e.touches[0].clientX;

      if (!dragStateRef.current.active) {
        if (Math.abs(x - dragStateRef.current.startX) > 8) {
          clearLongPress();
        }
        return;
      }

      e.preventDefault();
      updateDragPosition(x);
    };
    const onTouchEnd = () => endDrag();

    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
    window.addEventListener("touchmove", onTouchMove, { passive: false });
    window.addEventListener("touchend", onTouchEnd);
    window.addEventListener("touchcancel", onTouchEnd);

    return () => {
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("touchend", onTouchEnd);
      window.removeEventListener("touchcancel", onTouchEnd);
      clearLongPress();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <nav
      ref={navRef}
      className="mobile-nav mobile-nav-scroll"
      aria-label="Navigasi utama (tekan lama untuk memindahkan urutan)"
      onContextMenu={(e) => e.preventDefault()}
      style={{
        userSelect: "none",
        WebkitUserSelect: "none",
        WebkitTouchCallout: "none",
        overflowX: draggingId ? "hidden" : "auto",
      }}
    >
      {items.map((item) => {
        const active = activeTab === item.id;
        const isDragging = draggingId === item.id;
        return (
          <button
            key={item.id}
            data-nav-id={item.id}
            type="button"
            className={`mobile-nav-btn ${active ? "active" : ""}`}
            onMouseDown={(e) => {
              if (e.button === 0) startHold(e.clientX, item.id);
            }}
            onTouchStart={(e) => {
              if (e.touches && e.touches.length > 0) {
                startHold(e.touches[0].clientX, item.id);
              }
            }}
            onContextMenu={(e) => e.preventDefault()}
            onClick={(e) => {
              if (dragStateRef.current.suppressClick) {
                dragStateRef.current.suppressClick = false;
                return;
              }
              onSelectTab(item.id);
              e.currentTarget.scrollIntoView({
                behavior: "smooth",
                inline: "center",
                block: "nearest",
              });
            }}
            style={{
              transform: isDragging ? `translate3d(${dragOffsetX}px, -6px, 0) scale(1.06)` : "translate3d(0,0,0) scale(1)",
              transition: isDragging ? "none" : "transform 0.2s cubic-bezier(0.22, 1, 0.36, 1), background 0.18s ease",
              zIndex: isDragging ? 20 : 1,
              boxShadow: isDragging ? "0 10px 24px rgba(34,197,94,0.35)" : undefined,
              borderColor: isDragging ? "rgba(74,222,128,0.8)" : undefined,
              opacity: draggingId && !isDragging ? 0.72 : 1,
              cursor: isDragging ? "grabbing" : "pointer",
              WebkitTouchCallout: "none",
            }}
          >
            <span className="nav-icon-wrap">
              <Icon name={item.icon} size={18} strokeWidth={active ? 2.2 : 1.75} />
              {item.badge > 0 && <span className="nav-badge">{item.badge}</span>}
            </span>
            <span>{item.label}</span>
          </button>
        );
      })}
    </nav>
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
        return { ...m, repeatType, targetDate: m.targetDate || "", cardColor: m.cardColor || "" };
      });

      return {
        ...DEFAULT_STATE,
        ...parsed,
        missions,
        trash: parsed.trash || [],
        history: parsed.history || [],
        missionNotes: isNewDay ? {} : parsed.missionNotes || {},
        lastResetDate: today,
      };
    } catch {
      return { ...DEFAULT_STATE, trash: [], history: [], missionNotes: {}, lastResetDate: today };
    }
  });

  const [tab, setTab] = useState("home");
  const [navOrder, setNavOrder] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(NAV_ORDER_KEY) || "null");
      if (Array.isArray(saved) && saved.length > 0) {
        const valid = saved.filter((id) => DEFAULT_NAV_ORDER.includes(id));
        const missing = DEFAULT_NAV_ORDER.filter((id) => !valid.includes(id));
        return [...valid, ...missing];
      }
    } catch {}
    return DEFAULT_NAV_ORDER;
  });

  useEffect(() => {
    try {
      localStorage.setItem(NAV_ORDER_KEY, JSON.stringify(navOrder));
    } catch {}
  }, [navOrder]);

  const handleSelectTab = (nextTab) => {
    setTab(nextTab);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const [missionFilter, setMissionFilter] = useState("today");
  const [toast, setToast] = useState("");
  const [showSystem, setShowSystem] = useState(true);
  const [syncStatus, setSyncStatus] = useState("loading");

  const [missionNotes, setMissionNotes] = useState(() => state.missionNotes || {});

  // Modals
  const [timerModal, setTimerModal] = useState(null);
  const [timerLeft, setTimerLeft] = useState(180);
  const [timerRun, setTimerRun] = useState(false);

  const [funModal, setFunModal] = useState(null);
  const [funInput, setFunInput] = useState("");

  const [editModal, setEditModal] = useState(null);
  const [deleteConfirm, setDeleteConfirm] = useState(null);
  const [detailModal, setDetailModal] = useState(null);
  const [suaraDrawer, setSuaraDrawer] = useState(null);

  const [addOpen, setAddOpen] = useState(false);
  const [newMission, setNewMission] = useState({
    title: "",
    identity: "",
    category: "Lainnya",
    full: "",
    standard: "",
    micro: "",
    fun: "",
    cardColor: "",
    repeatType: "daily",
    targetDate: getLocalDateStr(),
  });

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

  /* ---------- DUKUNGAN TOMBOL KEMBALI (BACK BUTTON HP / BROWSER) ---------- */
  const hasOverlayOpen = Boolean(activeArticle || timerModal || funModal || editModal || deleteConfirm || detailModal || suaraDrawer || addOpen);

  const pushedHistoryRef = useRef(false);
  const closeTopOverlayRef = useRef(() => {});
  closeTopOverlayRef.current = () => {
    if (activeArticle) {
      setActiveArticle(null);
      setArticleFullscreen(false);
    } else if (deleteConfirm) {
      setDeleteConfirm(null);
    } else if (timerModal) {
      setTimerRun(false);
      setTimerModal(null);
    } else if (funModal) {
      setFunModal(null);
    } else if (editModal) {
      setEditModal(null);
    } else if (addOpen) {
      setAddOpen(false);
    } else if (detailModal) {
      setDetailModal(null);
    } else if (suaraDrawer) {
      if (suaraDrawer.prev) {
        setSuaraDrawer(suaraDrawer.prev);
      } else {
        setSuaraDrawer(null);
      }
    }
  };

  useEffect(() => {
    if (hasOverlayOpen && !pushedHistoryRef.current) {
      window.history.pushState({ kustodianOverlay: true }, "");
      pushedHistoryRef.current = true;
    } else if (!hasOverlayOpen && pushedHistoryRef.current) {
      pushedHistoryRef.current = false;
      if (window.history.state && window.history.state.kustodianOverlay) {
        window.history.back();
      }
    }
  }, [hasOverlayOpen]);

  useEffect(() => {
    const handlePopState = () => {
      if (pushedHistoryRef.current) {
        pushedHistoryRef.current = false;
        closeTopOverlayRef.current();
      }
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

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

  useEffect(() => {
    setState((prev) => ({ ...prev, missionNotes }));
  }, [missionNotes]);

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
          card_color: m.cardColor || null,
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

        setMissionNotes({});
        setToast("Hari baru! Misi & catatan harian siap diisi kembali.");
        setTimeout(() => setToast(""), 3000);
        return { ...prev, missions: resetMissions, missionNotes: {}, lastResetDate: today };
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

  const getMissionLogs = (mission) => historyList.filter((item) => item.missionId === mission.id || item.title === mission.title);

  const getMissionSuara = (mission) => getMissionLogs(mission).reduce((sum, item) => sum + (item.suara || 1), 0);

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
    const noteText = String(missionNotes[id] || "").trim();

    const now = new Date();
    const dateStr = getLocalDateStr(now);
    const timeStr = now.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });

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
      note: noteText,
      suara: 1,
      date: dateStr,
      time: timeStr,
    };

    setMissionNotes((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });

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
        note: noteText || null,
        suara: 1,
        logged_date: dateStr,
        logged_time: timeStr,
      }),
    ]);

    if (updateRes.error || logRes.error) {
      console.error("Gagal simpan selesai ke Supabase:", updateRes.error || logRes.error);
      notify("Tersimpan lokal, tapi gagal kirim ke Supabase! Cek kolom 'note' di history_logs.");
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
    const cleanColor = String(newMission.cardColor || "").trim();

    const newItem = {
      id: "m_" + Date.now(),
      title: newMission.title.trim(),
      identity: newMission.identity.trim() || "Konsisten",
      category: newMission.category || "Lainnya",
      full: newMission.full.trim() || newMission.title.trim(),
      standard: newMission.standard.trim() || newMission.full.trim() || newMission.title.trim(),
      micro: newMission.micro.trim() || "Lakukan 2 menit saja",
      fun: newMission.fun.trim(),
      cardColor: cleanColor,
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
      cardColor: "",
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
      card_color: cleanColor || null,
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
      cardColor: m.cardColor || "",
      repeatType: m.repeatType || "daily",
      targetDate: m.targetDate || getLocalDateStr(),
    });
  };

  const submitEditMission = async (e) => {
    e.preventDefault();
    if (!editModal || !editModal.title.trim()) return;

    const repeatType = editModal.repeatType || "daily";
    const targetDate = repeatType === "by_date" ? editModal.targetDate || getLocalDateStr() : repeatType === "once_today" ? editModal.targetDate || getLocalDateStr() : null;
    const cleanColor = String(editModal.cardColor || "").trim();

    const updated = {
      title: editModal.title.trim(),
      identity: editModal.identity.trim() || "Konsisten",
      category: editModal.category || "Lainnya",
      full: editModal.full.trim() || editModal.title.trim(),
      standard: editModal.standard.trim() || editModal.full.trim() || editModal.title.trim(),
      micro: editModal.micro.trim() || "Lakukan 2 menit saja",
      fun: editModal.fun.trim(),
      cardColor: cleanColor,
      repeatType,
      targetDate: targetDate || "",
    };

    const editId = editModal.id;
    const oldMission = state.missions.find((m) => m.id === editId);

    setState((prev) => ({
      ...prev,
      missions: prev.missions.map((m) => (m.id === editId ? { ...m, ...updated } : m)),
      history: (prev.history || []).map((log) =>
        log.missionId === editId || (oldMission && log.title === oldMission.title)
          ? {
              ...log,
              title: updated.title,
              identity: updated.identity,
              category: updated.category,
            }
          : log,
      ),
    }));
    setEditModal(null);

    const [missionRes, historyRes] = await Promise.all([
      supabase
        .from("missions")
        .update({
          title: updated.title,
          identity: updated.identity,
          category: updated.category,
          full_mode: updated.full,
          standard_mode: updated.standard,
          micro_mode: updated.micro,
          fun_pivot: updated.fun,
          card_color: cleanColor || null,
          repeat_type: updated.repeatType,
          target_date: targetDate,
        })
        .eq("id", editId),
      supabase
        .from("history_logs")
        .update({
          title: updated.title,
          identity: updated.identity,
          category: updated.category,
        })
        .eq("mission_id", editId),
    ]);

    if (missionRes.error || historyRes.error) {
      console.error("Gagal edit misi / riwayat di Supabase:", missionRes.error || historyRes.error);
      notify("Gagal perbarui di Supabase: " + (missionRes.error || historyRes.error).message);
      setSyncStatus("error");
      return;
    }

    setSyncStatus("synced");
    notify("Perubahan misi & riwayat suara tersimpan di Supabase!");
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

  const findMissionByLog = (log) => state.missions.find((m) => m.id === log.missionId || m.title === log.title) || (state.trash || []).find((m) => m.id === log.missionId || m.title === log.title) || null;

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

  const missionBreakdownMap = {};
  state.missions.forEach((m) => {
    const realSuara = getMissionSuara(m);
    if (realSuara > 0) {
      missionBreakdownMap[m.title] = { id: m.id, identity: m.identity, category: m.category, suara: realSuara };
    }
  });
  const missionBreakdown = Object.entries(missionBreakdownMap).sort((a, b) => b[1].suara - a[1].suara);

  const todayStr = getLocalDateStr();
  const missionsScheduledToday = state.missions.filter((m) => isMissionForToday(m, todayStr));
  const missionsToday = missionsScheduledToday.filter((m) => !m.doneToday);
  const missionsDoneTodayCount = missionsScheduledToday.filter((m) => m.doneToday).length;
  const missionsDone = state.missions.filter((m) => m.doneToday);
  const missionTotalToday = missionsScheduledToday.length;
  const missionProgressPct = missionTotalToday > 0 ? Math.round((missionsDoneTodayCount / missionTotalToday) * 100) : 0;

  const displayedMissions = missionFilter === "today" ? missionsToday : missionFilter === "done" ? missionsDone : state.missions;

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
        modeKey,
        accent: modeKey === "peak" ? "emerald" : modeKey === "low" ? "red" : "amber",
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
        modeKey: null,
        accent: "emerald",
        eyebrow: "Asal-Usul Suara & Habit Misi",
        title: mission?.title || suaraDrawer.key,
        totalSuara: logs.reduce((s, i) => s + (i.suara || 1), 0),
        countLabel: `${logs.length} riwayat terekam`,
        color: "#4ade80",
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
        modeKey: null,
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

  const NAV_CATALOG = {
    home: { id: "home", icon: "home", label: "Home" },
    misi: { id: "misi", icon: "target", label: "Misi" },
    riwayat: { id: "riwayat", icon: "history", label: "Riwayat" },
    identitas: { id: "identitas", icon: "identity", label: "Identitas" },
    estafet: { id: "estafet", icon: "relay", label: "Estafet" },
    debugger: { id: "debugger", icon: "debugger", label: "Debugger" },
    sampah: { id: "sampah", icon: "trash", label: "Sampah", badge: trashList.length },
  };
  const orderedNavItems = navOrder.map((id) => NAV_CATALOG[id]).filter(Boolean);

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

                  <div
                    style={{
                      marginTop: 10,
                      padding: "12px 14px",
                      borderRadius: 14,
                      background: "linear-gradient(135deg, rgba(34,197,94,0.16) 0%, rgba(99,102,241,0.14) 100%)",
                      border: "1px solid rgba(74,222,128,0.42)",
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
                  <span style={{ fontWeight: 700, color: (MODE_LABELS[state.energy] || MODE_LABELS.normal).color }}>{state.energy === "peak" ? "Peak (Versi Penuh)" : state.energy === "low" ? "Less (Versi Mikro)" : "Medium (Standar)"}</span>
                </div>
                <div className="energy-grid">
                  <button
                    className="energy-btn"
                    onClick={() => setState((p) => ({ ...p, energy: "peak" }))}
                    style={state.energy === "peak" ? { background: MODE_LABELS.peak.bg, borderColor: MODE_LABELS.peak.border, color: MODE_LABELS.peak.color, boxShadow: "0 0 10px rgba(34,197,94,0.35)" } : undefined}
                  >
                    <Icon name="zap" size={16} />
                    <span>Peak</span>
                  </button>
                  <button
                    className="energy-btn"
                    onClick={() => setState((p) => ({ ...p, energy: "normal" }))}
                    style={state.energy === "normal" ? { background: MODE_LABELS.normal.bg, borderColor: MODE_LABELS.normal.border, color: MODE_LABELS.normal.color, boxShadow: "0 0 10px rgba(249,115,22,0.35)" } : undefined}
                  >
                    <Icon name="activity" size={16} />
                    <span>Medium</span>
                  </button>
                  <button
                    className="energy-btn"
                    onClick={() => setState((p) => ({ ...p, energy: "low" }))}
                    style={state.energy === "low" ? { background: MODE_LABELS.low.bg, borderColor: MODE_LABELS.low.border, color: MODE_LABELS.low.color, boxShadow: "0 0 10px rgba(239,68,68,0.35)" } : undefined}
                  >
                    <Icon name="battery-low" size={16} />
                    <span>Less</span>
                  </button>
                </div>
              </div>
            </div>

            {state.energy === "low" && (
              <div className="banner-low" style={{ background: MODE_LABELS.low.bg, borderColor: MODE_LABELS.low.border, color: "#fecaca" }}>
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
                <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: "0.7rem", fontWeight: 700, color: "#fb923c", textTransform: "uppercase", marginBottom: 4 }}>
                  <Icon name="clock" size={14} /> Fokus 1 Jam Ke Depan
                </span>
                <p className="muted" style={{ color: "#cbd5e1" }}>
                  “Apa <strong>1 aksi kecil</strong> dalam 1 jam ke depan yang akan membuat diri saya 10 tahun lagi berterima kasih?”
                </p>
              </div>
            </div>
          </header>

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
                style={{ border: "1px dashed rgba(148,163,184,0.4)", textAlign: "center", padding: "24px 16px", cursor: "pointer", color: "var(--muted)", width: "100%" }}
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
                    style={{ cursor: "pointer", display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 10 }}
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
                      <span style={{ color: "#4ade80", fontWeight: 700 }}>Baca →</span>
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
                Setiap aksi memberi <strong style={{ color: "#4ade80", fontSize: "0.95rem", letterSpacing: "0.04em" }}>+1 SUARA</strong> untuk identitasmu. Hari ini: <strong>{formatDateId(todayStr)}</strong>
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

          <div
            className="glass-card"
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 10,
              padding: "14px 16px",
              borderColor: missionProgressPct === 100 ? "rgba(74,222,128,0.6)" : "rgba(148,163,184,0.22)",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
              <div>
                <div style={{ fontSize: "0.95rem", fontWeight: 800, color: "#f8fafc" }}>
                  Progres Misi Hari Ini ({missionsDoneTodayCount}/{missionTotalToday})
                </div>
                <p className="muted" style={{ fontSize: "0.75rem", margin: "2px 0 0 0" }}>
                  {missionTotalToday === 0 ? "Belum ada misi terjadwal untuk hari ini." : missionProgressPct === 100 ? "Luar biasa! Seluruh misi hari ini telah diselesaikan." : "Selesaikan satu misi kecil untuk memajukan bar ke kanan."}
                </p>
              </div>
              <span
                style={{
                  fontSize: "1.1rem",
                  fontWeight: 900,
                  color: missionProgressPct === 100 ? "#4ade80" : "#a5b4fc",
                  padding: "4px 12px",
                  borderRadius: 999,
                  background: missionProgressPct === 100 ? "rgba(34,197,94,0.16)" : "rgba(99,102,241,0.16)",
                  border: `1px solid ${missionProgressPct === 100 ? "rgba(74,222,128,0.5)" : "rgba(129,140,248,0.45)"}`,
                  fontVariantNumeric: "tabular-nums",
                }}
              >
                {missionProgressPct}%
              </span>
            </div>

            <div
              style={{
                width: "100%",
                height: 11,
                borderRadius: 999,
                background: "rgba(15,23,42,0.92)",
                border: "1px solid rgba(148,163,184,0.16)",
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  width: `${missionProgressPct > 0 ? Math.max(4, missionProgressPct) : 0}%`,
                  height: "100%",
                  borderRadius: 999,
                  background: "linear-gradient(90deg, #10b981 0%, #34d399 45%, #818cf8 100%)",
                  boxShadow: missionProgressPct > 0 ? "0 0 12px rgba(52,211,153,0.45)" : "none",
                  transition: "width 0.45s cubic-bezier(0.22, 1, 0.36, 1)",
                }}
              />
            </div>
          </div>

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

                const hasCustomColor = Boolean(m.cardColor && /^#[0-9a-fA-F]{3,6}$/.test(m.cardColor));
                const customCardStyle = hasCustomColor
                  ? {
                      background: `linear-gradient(145deg, ${hexToRgba(m.cardColor, 0.22)} 0%, ${hexToRgba(m.cardColor, 0.08)} 48%, rgba(15, 23, 42, 0.86) 100%)`,
                      borderColor: hexToRgba(m.cardColor, 0.45),
                      boxShadow: `0 6px 24px -10px ${hexToRgba(m.cardColor, 0.4)}, inset 0 1px 0 rgba(255,255,255,0.12)`,
                    }
                  : {
                      background: "linear-gradient(145deg, rgba(30, 41, 59, 0.72) 0%, rgba(15, 23, 42, 0.88) 100%)",
                      boxShadow: "inset 0 1px 0 rgba(255,255,255,0.06)",
                    };

                return (
                  <div key={m.id} className={`glass-card mission-card ${m.doneToday ? "done" : ""}`} style={customCardStyle}>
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
                          <button type="button" onClick={() => openSuaraDrawer("mission", m.id)} title="Klik untuk melihat pelacak habit & riwayat suara misi ini" style={{ ...SUARA_CARD_BADGE_STYLE, cursor: "pointer" }}>
                            <span style={{ fontSize: "1.35rem", fontWeight: 900, lineHeight: 1, color: "#4ade80" }}>{missionSuara}</span>
                            <span style={{ fontSize: "0.66rem", fontWeight: 800, letterSpacing: "0.08em", textTransform: "uppercase", color: "#d1fae5" }}>SUARA</span>
                          </button>
                          <div className="mission-icon-actions">
                            <button type="button" className="icon-action-btn" title="Edit semua detail & warna misi" onClick={() => openEditMission(m)}>
                              <Icon name="edit" size={15} />
                            </button>
                            <button type="button" className="icon-action-btn danger" title="Pindahkan ke Tempat Sampah" onClick={() => setDeleteConfirm({ mission: m, permanent: false })}>
                              <Icon name="trash" size={15} />
                            </button>
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => openSuaraDrawer("mission", m.id)}
                        title="Klik untuk membuka kalender pelacak habit bulanan"
                        style={{
                          background: "rgba(15,23,42,0.5)",
                          border: "1px solid rgba(148,163,184,0.16)",
                          borderRadius: 9,
                          padding: "7px 10px",
                          cursor: "pointer",
                          width: "100%",
                        }}
                      >
                        <MiniHabitStrip logs={missionLogs} />
                      </button>

                      <div className="mission-mode-group">
                        <button
                          type="button"
                          className="mission-mode-btn"
                          onClick={() => setMissionMode(m.id, "peak")}
                          style={mode === "peak" ? { background: MODE_LABELS.peak.bg, borderColor: MODE_LABELS.peak.border, color: MODE_LABELS.peak.color, fontWeight: 800 } : undefined}
                        >
                          <Icon name="zap" size={13} /> Peak
                        </button>
                        <button
                          type="button"
                          className="mission-mode-btn"
                          onClick={() => setMissionMode(m.id, "normal")}
                          style={mode === "normal" ? { background: MODE_LABELS.normal.bg, borderColor: MODE_LABELS.normal.border, color: MODE_LABELS.normal.color, fontWeight: 800 } : undefined}
                        >
                          <Icon name="activity" size={13} /> Medium
                        </button>
                        <button
                          type="button"
                          className="mission-mode-btn"
                          onClick={() => setMissionMode(m.id, "low")}
                          style={mode === "low" ? { background: MODE_LABELS.low.bg, borderColor: MODE_LABELS.low.border, color: MODE_LABELS.low.color, fontWeight: 800 } : undefined}
                        >
                          <Icon name="battery-low" size={13} /> Less
                        </button>
                      </div>

                      <div className="sub-box" style={{ fontSize: "0.84rem", color: "#f1f5f9", background: "rgba(2,6,23,0.38)" }}>
                        {target}
                      </div>

                      {m.fun && (
                        <p className="muted" style={{ display: "flex", alignItems: "center", gap: 6, color: "#c7d2fe", fontSize: "0.75rem" }}>
                          <Icon name="sparkles" size={13} /> Fun Pivot: {m.fun}
                        </p>
                      )}

                      <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 5, fontSize: "0.68rem", color: "var(--muted)", fontWeight: 600 }}>
                          <Icon name="note" size={12} />
                          <span>Catatan sesi ini (ikut tersimpan ke riwayat)</span>
                        </div>
                        <textarea
                          rows={2}
                          className="textarea"
                          placeholder="Tulis progres singkat, perasaan, atau kendala hari ini..."
                          value={missionNotes[m.id] || ""}
                          onChange={(e) => setMissionNotes((prev) => ({ ...prev, [m.id]: e.target.value }))}
                          style={{
                            fontSize: "0.78rem",
                            padding: "8px 10px",
                            borderRadius: 10,
                            resize: "vertical",
                            background: "rgba(2,6,23,0.42)",
                            borderColor: "rgba(148,163,184,0.22)",
                          }}
                        />
                      </div>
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
          <HabitTrackerGrid logs={historyList} accent="emerald" title="Kalender Riwayat Lengkap" />

          <div className="glass-card" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
              <div>
                <div style={{ display: "flex", alignItems: "baseline", gap: 10, flexWrap: "wrap" }}>
                  <span style={SUARA_HERO_NUM_STYLE}>{totalSuara}</span>
                  <span style={{ fontSize: "1.05rem", fontWeight: 800, letterSpacing: "0.08em", color: "#f8fafc" }}>SUARA IDENTITAS</span>
                </div>
                <p className="muted" style={{ fontSize: "0.78rem" }}>
                  Klik kartu Mode atau Rincian Misi di bawah untuk melihat kalender pelacak habit &amp; catatan lengkapnya.
                </p>
              </div>
              <button className="btn btn-dark" onClick={loadFromSupabase} style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                <Icon name="restore" size={15} /> Refresh
              </button>
            </div>

            <div className="grid-3">
              {[
                { key: "peak", icon: "zap", label: "Mode Peak", count: modeStats.peak, desc: "Versi penuh saat energi tinggi" },
                { key: "normal", icon: "activity", label: "Mode Medium", count: modeStats.normal, desc: "Versi standar saat energi normal" },
                { key: "low", icon: "battery-low", label: "Mode Less", count: modeStats.low, desc: "Versi mikro 2–5 menit" },
              ].map((item) => {
                const mInfo = MODE_LABELS[item.key];
                return (
                  <button
                    key={item.key}
                    type="button"
                    className="sub-box"
                    onClick={() => openSuaraDrawer("mode", item.key)}
                    style={{
                      ...INTERACTIVE_CARD_STYLE,
                      textAlign: "left",
                      background: `linear-gradient(145deg, ${mInfo.bg} 0%, rgba(15,23,42,0.85) 100%)`,
                      borderColor: mInfo.border,
                      width: "100%",
                      display: "flex",
                      flexDirection: "column",
                      gap: 8,
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", width: "100%" }}>
                      <span className="pill-badge" style={{ ...getModeBadgeStyle(item.key), display: "inline-flex", alignItems: "center", gap: 4 }}>
                        <Icon name={item.icon} size={12} /> {item.label}
                      </span>
                      <span className="muted" style={{ display: "inline-flex", alignItems: "center", gap: 2, fontSize: "0.7rem" }}>
                        Detail <Icon name="chevron-right" size={14} />
                      </span>
                    </div>
                    <div style={{ display: "flex", alignItems: "baseline", gap: 6 }}>
                      <span style={{ fontSize: "2.1rem", fontWeight: 900, lineHeight: 1, color: mInfo.color }}>{item.count}</span>
                      <span style={{ fontSize: "0.72rem", fontWeight: 800, letterSpacing: "0.1em", color: mInfo.color }}>SUARA</span>
                    </div>
                    <p className="muted" style={{ fontSize: "0.74rem", margin: 0 }}>
                      {item.desc}
                    </p>
                  </button>
                );
              })}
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
                      style={{ ...INTERACTIVE_CARD_STYLE, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, textAlign: "left", width: "100%" }}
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
                          <span style={{ fontSize: "1.18rem", fontWeight: 900, color: "#4ade80" }}>{info.suara}</span>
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
                      flexDirection: "column",
                      gap: 8,
                      textAlign: "left",
                      width: "100%",
                      borderColor: modeInfo.border,
                    }}
                  >
                    <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 8, width: "100%" }}>
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 6, marginBottom: 4 }}>
                          <span className="pill-badge" style={getModeBadgeStyle(item.mode)}>
                            Mode: {modeInfo.label}
                          </span>
                          <span className="pill-badge pill-indigo" style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                            <Icon name="identity" size={12} /> {item.identity}
                          </span>
                          <span className="muted" style={{ fontSize: "0.72rem" }}>
                            {formatDateId(item.date)} • {item.time}
                          </span>
                        </div>
                        <strong style={{ fontSize: "0.9rem", color: "#f8fafc" }}>{item.title}</strong>
                        <p className="muted" style={{ fontSize: "0.76rem", marginTop: 2, marginBottom: 0 }}>
                          {item.targetDone}
                        </p>
                      </div>
                      <div style={SUARA_CARD_BADGE_STYLE}>
                        <span style={{ fontSize: "1.1rem", fontWeight: 900, color: "#4ade80" }}>+{item.suara}</span>
                        <span style={{ fontSize: "0.62rem", fontWeight: 800, letterSpacing: "0.08em", color: "#d1fae5" }}>SUARA</span>
                      </div>
                    </div>

                    {item.note && (
                      <div
                        style={{
                          display: "flex",
                          alignItems: "flex-start",
                          gap: 6,
                          fontSize: "0.78rem",
                          color: "#f8fafc",
                          padding: "7px 10px",
                          borderRadius: 9,
                          background: "rgba(15,23,42,0.7)",
                          border: "1px solid rgba(148,163,184,0.2)",
                          width: "100%",
                        }}
                      >
                        <Icon name="note" size={13} />
                        <span>{item.note}</span>
                      </div>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </section>
      )}

      {/* TAB 3: ESTAFET */}
      {tab === "estafet" && <RelayTab historyLogs={state.history || []} yesterdayNoteFallback={state.yesterdayNote} onNotify={notify} />}

      {/* TAB 4: DEBUGGER */}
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
                  <span style={{ color: "#fb923c", fontWeight: 700, display: "block", fontSize: "0.68rem" }}>PEMICU BERULANG</span>
                  {t.cue}
                </div>
                <div>
                  <span style={{ color: "#f87171", fontWeight: 700, display: "block", fontSize: "0.68rem" }}>KEBIASAAN LAMA</span>
                  {t.old}
                </div>
                <div>
                  <span style={{ color: "#4ade80", fontWeight: 700, display: "block", fontSize: "0.68rem" }}>SOLUSI SEHAT</span>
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

      {/* TAB 5: IDENTITAS */}
      {tab === "identitas" && (
        <section style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div className="glass-card" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
              <div>
                <h2 style={{ fontSize: "1.1rem", fontWeight: 700 }}>Semua Kartu Identitas ({allIdentities.length})</h2>
                <p className="muted">
                  Klik kartu identitas untuk melihat kalender pelacak habit &amp; riwayat <strong style={{ color: "#4ade80" }}>SUARA</strong> penyumbangnya.
                </p>
              </div>
              <div style={SUARA_CARD_BADGE_STYLE}>
                <span style={{ fontSize: "1.35rem", fontWeight: 900, color: "#4ade80" }}>{totalSuara}</span>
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
                        borderColor: "rgba(74,222,128,0.28)",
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
                          <span style={{ fontSize: "2.1rem", fontWeight: 900, lineHeight: 1, color: "#4ade80" }}>{suara}</span>
                          <span style={{ fontSize: "0.74rem", fontWeight: 800, letterSpacing: "0.1em", color: "#d1fae5" }}>SUARA</span>
                        </div>
                        <span className="muted" style={{ display: "inline-flex", alignItems: "center", gap: 2, fontSize: "0.7rem" }}>
                          {missionCount} misi <Icon name="chevron-right" size={14} />
                        </span>
                      </div>
                      <MiniHabitStrip logs={idLogs} />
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

          <div className="glass-card" style={{ borderColor: "rgba(249,115,22,0.35)", display: "flex", flexDirection: "column", gap: 12 }}>
            <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
              <div>
                <h3 style={{ fontSize: "1rem", fontWeight: 700, color: "#fb923c" }}>Protokol Bangkit Cepat (Get Back on Track)</h3>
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
              <button onClick={() => setShowSystem((s) => !s)} style={{ background: "none", border: "none", color: "#4ade80", fontSize: "0.78rem", cursor: "pointer" }}>
                {showSystem ? "Sembunyikan" : "Tampilkan"}
              </button>
            </div>
            {showSystem && (
              <div className="grid-2">
                <div className="sub-box">
                  <strong style={{ color: "#f87171", fontSize: "0.82rem" }}>Target (Sekali Menang)</strong>
                  <p className="muted">Pemenang dan yang kalah punya target yang sama.</p>
                </div>
                <div className="sub-box" style={{ background: "rgba(34,197,94,0.1)", borderColor: "rgba(74,222,128,0.3)" }}>
                  <strong style={{ color: "#4ade80", fontSize: "0.82rem" }}>Sistem (Menang Berulang)</strong>
                  <p className="muted" style={{ color: "#d1fae5" }}>
                    Perbaiki kebiasaan kecil harian, maka hasil jangka panjang akan mengikuti.
                  </p>
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* TAB 6: TEMPAT SAMPAH */}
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
                  <div key={m.id} className="sub-box" style={{ display: "flex", flexDirection: "column", gap: 10, borderColor: "rgba(248, 113, 113, 0.35)" }}>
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
                        <span style={{ fontSize: "1.15rem", fontWeight: 900, color: "#4ade80" }}>{getMissionSuara(m)}</span>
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

      <footer className="footer">
        <span>KUSTODIAN — Sistem To-Do Anti-Gagal (Terhubung ke Supabase)</span>
      </footer>

      {/* NAVIGASI BAWAH — SCROLL HORIZONTAL + TEKAN LAMA UNTUK ATUR URUTAN */}
      <ReorderableNav items={orderedNavItems} activeTab={tab} onSelectTab={handleSelectTab} onReorder={setNavOrder} />

      {/* MODAL DRILL-DOWN DETAIL SUARA + PELACAK HABIT */}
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
                  <span className={`pill-badge ${suaraDrawerContent.modeKey ? "" : suaraDrawerContent.badge}`} style={suaraDrawerContent.modeKey ? getModeBadgeStyle(suaraDrawerContent.modeKey) : undefined}>
                    {suaraDrawerContent.eyebrow}
                  </span>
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

            <div style={{ padding: "16px 18px", overflowY: "auto", display: "flex", flexDirection: "column", gap: 16 }}>
              <HabitTrackerGrid logs={suaraDrawerContent.logs} accent={suaraDrawerContent.accent} />

              {suaraDrawerContent.mission && (
                <div>
                  <div style={{ fontSize: "0.7rem", fontWeight: 700, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 8 }}>Detail Misi</div>
                  <MissionSpecGrid mission={suaraDrawerContent.mission} />
                </div>
              )}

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
                        style={{ ...INTERACTIVE_CARD_STYLE, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, textAlign: "left", width: "100%" }}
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
                            <span style={{ fontSize: "1.1rem", fontWeight: 900, color: "#4ade80" }}>{getMissionSuara(m)}</span>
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

              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                <div style={{ fontSize: "0.7rem", fontWeight: 700, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.08em" }}>Semua Riwayat Aksi ({suaraDrawerContent.logs.length})</div>

                {suaraDrawerContent.logs.length === 0 ? (
                  <div className="sub-box muted" style={{ fontSize: "0.82rem", textAlign: "center", padding: "18px 12px" }}>
                    Belum ada riwayat aksi tercatat untuk kategori ini.
                  </div>
                ) : (
                  suaraDrawerContent.logs.map((log) => {
                    const logMode = MODE_LABELS[log.mode] || MODE_LABELS.normal;
                    const linkedMission = findMissionByLog(log);
                    return (
                      <div key={log.id} className="sub-box" style={{ display: "flex", flexDirection: "column", gap: 8, borderColor: logMode.border }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
                          <div style={{ minWidth: 0, flex: 1 }}>
                            <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 6, marginBottom: 4 }}>
                              <span className="pill-badge" style={getModeBadgeStyle(log.mode)}>
                                {logMode.label}
                              </span>
                              <span className="pill-badge pill-indigo" style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                                <Icon name="identity" size={11} /> {log.identity}
                              </span>
                              {log.category && <span className="pill-badge pill-category">{log.category}</span>}
                            </div>
                            <strong style={{ fontSize: "0.92rem", color: "#f8fafc" }}>{log.title}</strong>
                            <div className="muted" style={{ fontSize: "0.72rem", marginTop: 2, display: "flex", alignItems: "center", gap: 6 }}>
                              <Icon name="calendar" size={12} />
                              <span>{formatDateId(log.date)}</span>
                              <span>•</span>
                              <Icon name="clock" size={12} />
                              <span>{log.time || "-"}</span>
                            </div>
                          </div>
                          <div style={SUARA_CARD_BADGE_STYLE}>
                            <span style={{ fontSize: "1.02rem", fontWeight: 900, color: "#4ade80" }}>+{log.suara || 1}</span>
                            <span style={{ fontSize: "0.56rem", fontWeight: 800, letterSpacing: "0.08em", color: "#d1fae5" }}>SUARA</span>
                          </div>
                        </div>

                        {log.targetDone && <div style={{ fontSize: "0.8rem", color: "#e2e8f0", padding: "7px 10px", borderRadius: 8, background: "rgba(2,6,23,0.45)", border: "1px solid rgba(148,163,184,0.12)" }}>{log.targetDone}</div>}

                        {log.note && (
                          <div
                            style={{
                              display: "flex",
                              alignItems: "flex-start",
                              gap: 6,
                              fontSize: "0.78rem",
                              color: "#f8fafc",
                              padding: "7px 10px",
                              borderRadius: 8,
                              background: "rgba(30,41,59,0.7)",
                              border: "1px solid rgba(148,163,184,0.22)",
                            }}
                          >
                            <Icon name="note" size={13} />
                            <span>{log.note}</span>
                          </div>
                        )}

                        {suaraDrawer.type === "mode" && linkedMission && (
                          <button
                            type="button"
                            onClick={() => openSuaraDrawer("mission", linkedMission.id, true)}
                            style={{
                              alignSelf: "flex-start",
                              background: "none",
                              border: "none",
                              padding: 0,
                              color: "#4ade80",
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

      {/* MODAL EDIT LENGKAP MISI + WARNA KARTU */}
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

            <CustomColorPicker value={editModal.cardColor} onChange={(val) => setEditModal({ ...editModal, cardColor: val })} />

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
            <div style={{ display: "flex", justifyContent: "center", color: "#f87171" }}>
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
                  Misi <strong>"{deleteConfirm.mission.title}"</strong> belum terhapus permanen dan masih bisa dipulihkan kapan saja dari tab <strong>Sampah</strong>.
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

      {/* MODAL TAMBAH MISI + WARNA KARTU */}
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

            <CustomColorPicker value={newMission.cardColor} onChange={(val) => setNewMission({ ...newMission, cardColor: val })} />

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

      {/* MODAL PEMBACA ARTIKEL */}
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
                <h3 style={{ fontSize: articleFullscreen ? "0.9rem" : "0.98rem", fontWeight: 700, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{activeArticle.title}</h3>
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
            <iframe title={activeArticle.title} srcDoc={activeArticle.html} sandbox="allow-scripts allow-downloads allow-same-origin" style={{ flex: 1, width: "100%", height: "100%", border: 0, display: "block", background: "#0f172a" }} />
          </div>
        </div>
      )}

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
