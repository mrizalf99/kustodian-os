import { useMemo, useState } from "react";

const HORIZONS = [
  { id: "30d", label: "30 Hari", steps: 30, unit: "H" },
  { id: "1y", label: "1 Tahun", steps: 12, unit: "Bln " },
  { id: "2y", label: "2 Tahun", steps: 24, unit: "Bln " },
];

export default function MissionDetailModal({ mission, onClose, onStartTimer }) {
  const [horizonId, setHorizonId] = useState("1y");
  const [activeCurve, setActiveCurve] = useState("all"); // all | daily | motivation | skip

  const horizon = HORIZONS.find((h) => h.id === horizonId) || HORIZONS[1];

  const chartData = useMemo(() => {
    const n = horizon.steps;
    const daily = [];
    const motivation = [];
    const skip = [];

    for (let i = 0; i <= n; i++) {
      const t = i / n;
      // 1. Konsisten setiap hari: kurva majemuk (compound) yang naik stabil & eksponensial
      const dailyVal = horizon.id === "30d" ? 100 * Math.pow(1.015, i) : 100 * Math.exp(t * (horizon.id === "2y" ? 1.55 : 0.95));

      // 2. Hanya mengandalkan motivasi: lonjakan awal tinggi, lalu drop drastis & siklus naik-turun di dekat nol
      let motVal = 100;
      if (t <= 0.14) {
        motVal = 100 + Math.sin((t / 0.14) * Math.PI * 0.5) * 38;
      } else if (t <= 0.32) {
        motVal = 138 - ((t - 0.14) / 0.18) * 52;
      } else {
        const wave = Math.sin((t - 0.32) * Math.PI * (horizon.id === "30d" ? 4.5 : 6));
        motVal = 84 + wave * 12 - (t - 0.32) * 18;
      }

      // 3. Tidak dilakukan setiap hari: erosi perlahan tapi pasti seiring waktu
      const skipVal = horizon.id === "30d" ? 100 * Math.pow(0.992, i) : 100 * Math.exp(-t * (horizon.id === "2y" ? 0.65 : 0.42));

      daily.push({ i, v: dailyVal });
      motivation.push({ i, v: motVal });
      skip.push({ i, v: skipVal });
    }

    const allVals = [...daily, ...motivation, ...skip].map((p) => p.v);
    const minV = Math.min(...allVals) * 0.92;
    const maxV = Math.max(...allVals) * 1.06;

    return { daily, motivation, skip, minV, maxV, n };
  }, [horizon]);

  if (!mission) return null;

  // Geometri SVG
  const W = 680;
  const H = 260;
  const padL = 44;
  const padR = 128;
  const padT = 22;
  const padB = 34;
  const innerW = W - padL - padR;
  const innerH = H - padT - padB;

  const xPos = (i) => padL + (i / chartData.n) * innerW;
  const yPos = (v) => padT + innerH - ((v - chartData.minV) / (chartData.maxV - chartData.minV)) * innerH;

  const toPath = (pts) => pts.map((p, idx) => `${idx === 0 ? "M" : "L"} ${xPos(p.i).toFixed(1)} ${yPos(p.v).toFixed(1)}`).join(" ");

  const lastDaily = chartData.daily[chartData.n];
  const lastMot = chartData.motivation[chartData.n];
  const lastSkip = chartData.skip[chartData.n];

  const opacityFor = (key) => (activeCurve === "all" || activeCurve === key ? 1 : 0.18);
  const strokeWFor = (key) => (activeCurve === key ? 3.2 : activeCurve === "all" ? 2.4 : 1.5);

  const identityName = mission.identity || "Konsisten";
  const categoryName = mission.category || "Umum";
  const microVersion = mission.micro || "Mulai 2–5 menit saja hari ini";
  const standardVersion = mission.standard || mission.full || mission.title;
  const peakVersion = mission.full || mission.title;
  const funVersion = mission.fun || `Ubah suasana saat melakukan "${mission.title}" atau pasangkan dengan hal yang kamu suka.`;

  return (
    <div className="detail-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label={`Detail misi ${mission.title}`}>
      <div className="detail-sheet" onClick={(e) => e.stopPropagation()}>
        {/* Header Editorial Dark */}
        <header className="detail-hero">
          <div className="detail-hero-top">
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
              <span className="pill-badge pill-indigo">{identityName}</span>
              <span className="pill-badge pill-category">{categoryName}</span>
              <span className="pill-badge pill-emerald">{mission.suara || 0} Suara Bukti</span>
            </div>
            <button type="button" className="icon-action-btn" onClick={onClose} aria-label="Tutup detail misi">
              ✕
            </button>
          </div>

          <h2 className="detail-title">{mission.title}</h2>
          <p className="detail-deck">
            Mengapa mengandalkan tekad saja sering gagal untuk misi ini—dan bagaimana <strong>sistem harian kecil</strong> menjaga lintasanmu tetap naik meski di hari paling sibuk.
          </p>

          {/* 3 Ringkasan Angka (gaya Haven versi gelap) */}
          <div className="detail-figures">
            <div className="detail-figure-card">
              <span className="detail-label">Bukti Identitas</span>
              <div className="detail-figure-val">1 aksi = 1 suara</div>
              <p className="detail-figure-sub">Membangun keyakinan sebagai “{identityName}” dari rekam jejak nyata.</p>
            </div>
            <div className="detail-figure-card">
              <span className="detail-label">Batas Hari Buruk</span>
              <div className="detail-figure-val">2–5 menit</div>
              <p className="detail-figure-sub">Cukup jalankan versi mikro agar rantai tidak pernah menyentuh angka nol.</p>
            </div>
            <div className="detail-figure-card">
              <span className="detail-label">Hambatan Awal</span>
              <div className="detail-figure-val">3 menit</div>
              <p className="detail-figure-sub">Lewati ketidaknyamanan awal; sisanya akan mengalir otomatis.</p>
            </div>
          </div>
        </header>

        {/* Bagian Grafik 3 Lintasan */}
        <section className="detail-section">
          <div className="detail-section-head">
            <div>
              <span className="detail-label">Simulasi Lintasan · Efek Majemuk vs. Fluktuasi Motivasi</span>
              <h3 className="detail-h3">Perbandingan 3 Skenario untuk “{mission.title}”</h3>
            </div>
            <div className="detail-seg-group" role="group" aria-label="Pilih rentang waktu">
              {HORIZONS.map((h) => (
                <button key={h.id} type="button" className={`detail-seg-btn ${horizonId === h.id ? "is-active" : ""}`} onClick={() => setHorizonId(h.id)}>
                  {h.label}
                </button>
              ))}
            </div>
          </div>

          <div className="detail-chart-panel">
            <div className="detail-seg-group" style={{ marginBottom: 12 }}>
              <button type="button" className={`detail-seg-btn ${activeCurve === "all" ? "is-active" : ""}`} onClick={() => setActiveCurve("all")}>
                Semua Kurva
              </button>
              <button type="button" className={`detail-seg-btn ${activeCurve === "daily" ? "is-active-emerald" : ""}`} onClick={() => setActiveCurve("daily")}>
                Setiap Hari
              </button>
              <button type="button" className={`detail-seg-btn ${activeCurve === "motivation" ? "is-active-amber" : ""}`} onClick={() => setActiveCurve("motivation")}>
                Andalkan Motivasi
              </button>
              <button type="button" className={`detail-seg-btn ${activeCurve === "skip" ? "is-active-danger" : ""}`} onClick={() => setActiveCurve("skip")}>
                Tidak Dilakukan
              </button>
            </div>

            <svg viewBox={`0 0 ${W} ${H}`} className="detail-svg" role="img" aria-label="Grafik perbandingan 3 lintasan misi">
              {/* Garis grid horizontal */}
              {[0.2, 0.5, 0.8].map((frac) => {
                const y = padT + innerH * frac;
                return <line key={frac} x1={padL} y1={y} x2={padL + innerW} y2={y} stroke="rgba(148,163,184,0.14)" strokeWidth="1" />;
              })}
              {/* Garis dasar 100 */}
              <line x1={padL} y1={yPos(100)} x2={padL + innerW} y2={yPos(100)} stroke="rgba(148,163,184,0.35)" strokeDasharray="4 4" strokeWidth="1" />
              <text x={padL - 8} y={yPos(100) + 4} textAnchor="end" className="detail-axis">
                Awal
              </text>

              {/* Label sumbu X */}
              {[0, Math.floor(chartData.n / 2), chartData.n].map((idx) => (
                <text key={idx} x={xPos(idx)} y={padT + innerH + 20} textAnchor="middle" className="detail-axis">
                  {idx === 0 ? "Mulai" : `${horizon.unit}${idx}`}
                </text>
              ))}

              {/* Kurva 1: Tidak Dilakukan */}
              <path d={toPath(chartData.skip)} fill="none" stroke="#f87171" strokeWidth={strokeWFor("skip")} strokeLinecap="round" opacity={opacityFor("skip")} />
              {/* Kurva 2: Hanya Motivasi */}
              <path d={toPath(chartData.motivation)} fill="none" stroke="#fbbf24" strokeWidth={strokeWFor("motivation")} strokeLinecap="round" strokeDasharray="6 4" opacity={opacityFor("motivation")} />
              {/* Kurva 3: Konsisten Setiap Hari */}
              <path d={toPath(chartData.daily)} fill="none" stroke="#34d399" strokeWidth={strokeWFor("daily")} strokeLinecap="round" opacity={opacityFor("daily")} />

              {/* Titik & label ujung */}
              <g opacity={opacityFor("daily")}>
                <circle cx={xPos(chartData.n)} cy={yPos(lastDaily.v)} r="4.5" fill="#34d399" />
                <text x={xPos(chartData.n) + 10} y={yPos(lastDaily.v) + 4} fill="#6ee7b7" className="detail-curve-label">
                  Setiap Hari (+{Math.round(lastDaily.v - 100)}%)
                </text>
              </g>
              <g opacity={opacityFor("motivation")}>
                <circle cx={xPos(chartData.n)} cy={yPos(lastMot.v)} r="4.5" fill="#fbbf24" />
                <text x={xPos(chartData.n) + 10} y={yPos(lastMot.v) + 4} fill="#fcd34d" className="detail-curve-label">
                  Motivasi Saja ({Math.round(lastMot.v - 100)}%)
                </text>
              </g>
              <g opacity={opacityFor("skip")}>
                <circle cx={xPos(chartData.n)} cy={yPos(lastSkip.v)} r="4.5" fill="#f87171" />
                <text x={xPos(chartData.n) + 10} y={yPos(lastSkip.v) + 4} fill="#fca5a5" className="detail-curve-label">
                  Berhenti ({Math.round(lastSkip.v - 100)}%)
                </text>
              </g>
            </svg>
            <p className="detail-caption">*Kurva konseptual untuk menggambarkan perbedaan arah lintasan harian: apa yang nyaris tak terlihat dalam 1 hari akan berlipat ganda menjadi jurang besar dalam {horizon.label.toLowerCase()}.</p>
          </div>

          {/* 3 Kartu Penjelasan Skenario */}
          <div className="detail-scenarios">
            <div className="detail-scenario-box is-emerald">
              <span className="detail-label" style={{ color: "#6ee7b7" }}>
                1. Dilakukan Setiap Hari
              </span>
              <p>
                <strong>Waktu menjadi sekutu.</strong> Satu sesi “{mission.title}” terasa kecil hari ini, tetapi repetisi stabil membangun <em>mid-game power spike</em>—dalam 1–2 tahun kamu otomatis masuk jajaran teratas dibanding yang
                hanya sesekali.
              </p>
            </div>
            <div className="detail-scenario-box is-amber">
              <span className="detail-label" style={{ color: "#fcd34d" }}>
                2. Hanya Andalkan Motivasi
              </span>
              <p>
                <strong>Semangat di awal, lalu putus.</strong> Menggebu-gebu mengejar versi Peak saat mood bagus, tapi langsung mencetak angka nol saat lelah atau jadwal padat. Karena energi selalu berfluktuasi, hasilnya hanya naik-turun di
                tempat.
              </p>
            </div>
            <div className="detail-scenario-box is-danger">
              <span className="detail-label" style={{ color: "#fca5a5" }}>
                3. Tidak Dilakukan
              </span>
              <p>
                <strong>Waktu menjadi musuh.</strong> Akibat <em>future discounting</em>, otak memilih kenyamanan instan hari ini dan meninggalkan beban untuk “kamu di hari esok”. Tanpa sadar, posisi perlahan turun setiap minggunya.
              </p>
            </div>
          </div>
        </section>

        {/* Bagian Penjelasan Mendalam Berbasis 3 Sumber */}
        <section className="detail-section">
          <span className="detail-label">Bedah Strategi dari 3 Sumber Inti</span>
          <h3 className="detail-h3">Arsitektur Anti-Gagal untuk “{mission.title}”</h3>

          <div className="detail-pillars">
            <article className="detail-pillar-card">
              <span className="detail-label" style={{ color: "#a5b4fc" }}>
                1. Identitas &amp; Tahap Pertumbuhan
              </span>
              <h4>Setiap sesi adalah suara untuk “{identityName}”</h4>
              <p>
                Seperti biji ek (<em>acorn</em>) yang menjadi tunas lalu pohon ek kokoh, kamu sempurna di tahapmu sekarang sekaligus terprogram untuk bertumbuh. Jangan menunggu rasa percaya diri muncul—mulai dengan aksi kecil hari ini
                sebagai bukti nyata bahwa kamu adalah <strong>{identityName}</strong>.
              </p>
            </article>

            <article className="detail-pillar-card">
              <span className="detail-label" style={{ color: "#6ee7b7" }}>
                2. Peran Kustodian (Estafet Hari Esok)
              </span>
              <h4>Lindungi “kamu yang besok”</h4>
              <p>
                Bayangkan hidup ini seperti permainan estafet 5 menitan: tugasmu hari ini bukan langsung menang di garis akhir, melainkan meninggalkan kondisi terbaik bagi penjaga berikutnya besok. Saat kamu mengerjakan “{mission.title}”
                hari ini, kamu sedang memberi keuntungan untuk masa depanmu.
              </p>
            </article>

            <article className="detail-pillar-card">
              <span className="detail-label" style={{ color: "#fcd34d" }}>
                3. Sistem, Lingkup &amp; Fun Pivot
              </span>
              <h4>Kurangi lingkup, pertahankan jadwal</h4>
              <p>
                Pemenang dan yang kalah punya sasaran yang sama; pembedanya adalah sistem harian. Jika hari ini sedang berat, jangan cetak nol—cukup turun ke versi mikro (<strong>{microVersion}</strong>). Agar lebih tahan banting, gunakan
                versi seru: <em>“{funVersion}”</em>.
              </p>
            </article>
          </div>

          {/* 3 Tangga Eksekusi Misi */}
          <div className="detail-ladder">
            <div className="detail-ladder-row">
              <span className="pill-badge pill-emerald">Peak</span>
              <span>{peakVersion}</span>
            </div>
            <div className="detail-ladder-row">
              <span className="pill-badge pill-indigo">Medium</span>
              <span>{standardVersion}</span>
            </div>
            <div className="detail-ladder-row">
              <span className="pill-badge pill-amber">Less (2–5m)</span>
              <span>{microVersion}</span>
            </div>
          </div>

          <div className="detail-footer-actions">
            <button
              type="button"
              className="btn btn-amber"
              onClick={() => {
                onClose();
                if (onStartTimer) onStartTimer(mission);
              }}
            >
              Mulai 3 Menit Sekarang
            </button>
            <button type="button" className="btn btn-dark" onClick={onClose}>
              Tutup Detail
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
