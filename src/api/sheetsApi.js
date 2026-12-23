import { supabase } from "./supabaseClient";

function mapRowToMission(row) {
  return {
    id: row.id,
    title: row.title,
    identity: row.identity,
    category: row.category || "Lainnya",
    full: row.full_task || row.title,
    standard: row.standard || row.full_task || row.title,
    micro: row.micro || "Lakukan 2 menit saja",
    fun: row.fun || "",
    suara: row.suara ?? 0,
    status: row.status || "Belum",
    doneToday: Boolean(row.done_today),
  };
}

// Ambil data terbaru dari Supabase
export async function fetchMissionsFromSheet() {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from("missions")
    .select("*")
    .order("created_at", { ascending: true });

  if (error || !data) return null;
  return data.map(mapRowToMission);
}

// Tambah misi baru ke tabel missions
export async function addMissionToSheet(mission) {
  if (!supabase) return;
  await supabase.from("missions").upsert({
    id: mission.id,
    title: mission.title,
    identity: mission.identity || "Konsisten",
    category: mission.category || "Lainnya",
    full_task: mission.full || mission.title,
    standard: mission.standard || mission.full || mission.title,
    micro: mission.micro || "Lakukan 2 menit saja",
    fun: mission.fun || "",
    suara: mission.suara ?? 0,
    status: mission.status || "Belum",
    done_today: Boolean(mission.doneToday),
  });
}

// Update Suara & Status Hari Ini di tabel missions + catat log ke mission_logs
export async function updateVoteInSheet(payload) {
  if (!supabase) return;

  await supabase
    .from("missions")
    .update({
      suara: payload.suara,
      status: payload.status,
      done_today: true,
      updated_at: new Date().toISOString(),
    })
    .eq("id", payload.id);

  await supabase.from("mission_logs").insert({
    mission_id: payload.id,
    title: payload.title,
    identity: payload.identity,
    category: payload.category || "Lainnya",
    suara: payload.suara,
    status: payload.status,
    mode: payload.mode,
    date: payload.date,
    time: payload.time,
    target_done: payload.targetDone || "",
  });
}
