const API_URL = import.meta.env.VITE_SHEET_API_URL;

// Ambil data terbaru dari Google Sheets
export async function fetchMissionsFromSheet() {
  if (!API_URL) return null;
  const res = await fetch(API_URL, { method: "GET" });
  const json = await res.json();
  return json.ok ? json.missions : null;
}

// Tambah misi baru ke tab Misi_Harian
export async function addMissionToSheet(mission) {
  if (!API_URL) return;
  await fetch(API_URL, {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=utf-8" }, // menghindari preflight CORS
    body: JSON.stringify({ action: "add", mission }),
  });
}

// Update Suara & Status Hari Ini di tab Misi_Harian
export async function updateVoteInSheet({ id, title, suara, status }) {
  if (!API_URL) return;
  await fetch(API_URL, {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({ action: "update_vote", id, title, suara, status }),
  });
}
