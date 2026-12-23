import { BookOpen, Compass, ExternalLink, FileText, RefreshCw, Trash2, Upload, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { HabitCard } from "../components/HabitCard";
import { useApp } from "../context/AppContext";

const ARTICLES_STORAGE_KEY = "kustodian_uploaded_articles_v1";

// CSS tema gelap yang otomatis disuntikkan ke setiap artikel HTML yang diupload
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
</style>
`;

function injectDarkTheme(rawHtml) {
  if (rawHtml.includes('id="kustodian-dark-override"')) {
    return rawHtml;
  }
  if (/<\/head>/i.test(rawHtml)) {
    return rawHtml.replace(/<\/head>/i, `${DARK_THEME_OVERRIDE}\n</head>`);
  }
  return `${DARK_THEME_OVERRIDE}\n${rawHtml}`;
}

function extractTitle(rawHtml, fileName) {
  const match = rawHtml.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  if (match && match[1].trim()) {
    return match[1].trim();
  }
  return fileName
    .replace(/\.(html|htm)$/i, "")
    .replace(/[_-]+/g, " ")
    .trim();
}

export function HomePage({ onOpenHabit }) {
  const { data, setData, resetDay, getStage } = useApp();
  const stage = getStage(data.totalVotes);
  const doneCount = data.habits.filter((h) => h.done).length;

  const fileInputRef = useRef(null);
  const [articles, setArticles] = useState(() => {
    try {
      const saved = localStorage.getItem(ARTICLES_STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [activeArticle, setActiveArticle] = useState(null);
  const [uploadError, setUploadError] = useState("");

  useEffect(() => {
    try {
      localStorage.setItem(ARTICLES_STORAGE_KEY, JSON.stringify(articles));
    } catch {
      setUploadError("Penyimpanan browser penuh. Hapus beberapa artikel lama agar bisa menyimpan yang baru.");
    }
  }, [articles]);

  const handleUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadError("");
    if (!/\.html?$/i.test(file.name)) {
      setUploadError("Format harus file .html atau .htm");
      e.target.value = "";
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const rawHtml = String(reader.result || "");
      const themedHtml = injectDarkTheme(rawHtml);
      const title = extractTitle(rawHtml, file.name);

      const newArticle = {
        id: "art-" + Date.now(),
        title,
        fileName: file.name,
        uploadedAt: new Date().toLocaleDateString("id-ID", {
          day: "numeric",
          month: "short",
          year: "numeric",
        }),
        html: themedHtml,
      };

      setArticles((prev) => [newArticle, ...prev]);
      setActiveArticle(newArticle);
    };
    reader.onerror = () => {
      setUploadError("Gagal membaca file HTML. Coba unggah ulang.");
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  const handleDeleteArticle = (id, e) => {
    e.stopPropagation();
    setArticles((prev) => prev.filter((item) => item.id !== id));
    if (activeArticle?.id === id) {
      setActiveArticle(null);
    }
  };

  const handleOpenNewTab = (article) => {
    const blob = new Blob([article.html], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    window.open(url, "_blank", "noopener,noreferrer");
  };

  return (
    <div className="home-page">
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
              <button key={k} type="button" className={`pill-btn ${data.energy === k ? "active" : ""}`} onClick={() => setData({ ...data, energy: k })}>
                {label}
              </button>
            ))}
          </div>
        </div>
        <button type="button" className="btn btn-dark" onClick={resetDay}>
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
        <p className="muted" style={{ margin: 0 }}>
          Jika hari ini terasa berat, aktifkan <b>Low / Darurat 5 Menit</b>. Kurangi cakupannya, tetapi tetap pertahankan jadwalnya agar arah (trajectory) Anda tetap naik.
        </p>
      </div>

      {/* ===== Pustaka Artikel (Upload HTML + Otomatis Tema Gelap) ===== */}
      <div className="section-head" style={{ marginTop: 28 }}>
        <h2>Pustaka Artikel &amp; Simulasi</h2>
        <button type="button" className="btn btn-dark" onClick={() => fileInputRef.current?.click()}>
          <Upload size={15} /> Upload Artikel (.html)
        </button>
        <input ref={fileInputRef} type="file" accept=".html,.htm" onChange={handleUpload} style={{ display: "none" }} />
      </div>

      {uploadError && <div className="article-error-banner">{uploadError}</div>}

      {articles.length === 0 ? (
        <button type="button" className="card article-empty-card" onClick={() => fileInputRef.current?.click()}>
          <FileText size={24} />
          <strong>Belum ada artikel yang diunggah</strong>
          <span className="muted">
            Klik di sini untuk memilih file <code>.html</code> — tema gelap akan ditambahkan otomatis dan langsung menjadi card bacaan.
          </span>
        </button>
      ) : (
        <div className="article-grid">
          {articles.map((article) => (
            <div
              key={article.id}
              role="button"
              tabIndex={0}
              className="card article-card"
              onClick={() => setActiveArticle(article)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  setActiveArticle(article);
                }
              }}
            >
              <div className="article-card-top">
                <span className="badge badge-green">
                  <BookOpen size={12} style={{ marginRight: 4, verticalAlign: "middle" }} />
                  Mode Gelap
                </span>
                <button type="button" className="article-delete-btn" title="Hapus artikel" onClick={(e) => handleDeleteArticle(article.id, e)}>
                  <Trash2 size={15} />
                </button>
              </div>
              <h3 className="article-card-title">{article.title}</h3>
              <div className="article-card-meta">
                <span className="muted">Diunggah {article.uploadedAt}</span>
                <span className="article-card-open">Baca →</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal Pembaca Artikel */}
      {activeArticle && (
        <div className="article-modal-backdrop" onClick={() => setActiveArticle(null)}>
          <div className="article-modal" onClick={(e) => e.stopPropagation()}>
            <div className="article-modal-header">
              <div className="article-modal-title-wrap">
                <h3 className="article-modal-title">{activeArticle.title}</h3>
                <span className="muted" style={{ fontSize: "0.8rem" }}>
                  {activeArticle.fileName} · Tema Gelap Otomatis
                </span>
              </div>
              <div className="article-modal-actions">
                <button type="button" className="btn article-btn-outline" onClick={() => handleOpenNewTab(activeArticle)}>
                  <ExternalLink size={15} /> Layar Penuh
                </button>
                <button type="button" className="btn btn-dark" onClick={() => setActiveArticle(null)}>
                  <X size={15} /> Tutup
                </button>
              </div>
            </div>

            <iframe title={activeArticle.title} srcDoc={activeArticle.html} className="article-modal-frame" sandbox="allow-scripts allow-downloads allow-same-origin" />
          </div>
        </div>
      )}
    </div>
  );
}
