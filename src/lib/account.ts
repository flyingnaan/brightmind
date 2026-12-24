import { supabase } from "@/integrations/supabase/client";
import { CloudLevel, GameId, markSynced, mergeCloud, progressStore, RoundRecord } from "./progress";

/** Who is signed in, and keeping the device's progress and the account's records in step. */
export interface AccountState {
  ready: boolean;
  user: { id: string; email: string } | null;
}

let account: AccountState = { ready: false, user: null };
const listeners = new Set<() => void>();
const setAccount = (next: AccountState) => {
  account = next;
  listeners.forEach((l) => l());
};

export const accountStore = {
  get: () => account,
  subscribe(l: () => void) {
    listeners.add(l);
    return () => listeners.delete(l);
  },
};

const PAGE = 1000;

async function pull(uid: string) {
  const rounds: RoundRecord[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase
      .from("rounds")
      .select("id, game, level, started_at, ended_at, outcome, duration_seconds, mistakes, hints_used")
      .eq("user_id", uid)
      .order("ended_at")
      .order("id")
      .range(from, from + PAGE - 1);
    if (error) throw error;
    for (const r of data) {
      rounds.push({
        id: r.id,
        game: r.game as GameId,
        level: r.level,
        startedAt: new Date(r.started_at).toISOString(),
        endedAt: new Date(r.ended_at).toISOString(),
        outcome: r.outcome as RoundRecord["outcome"],
        durationSeconds: r.duration_seconds,
        mistakes: r.mistakes,
        hints: r.hints_used,
      });
    }
    if (data.length < PAGE) break;
  }
  const { data, error } = await supabase.from("player_levels").select("game, level, clean_streak, hard_streak, updated_at").eq("user_id", uid);
  if (error) throw error;
  const levels: CloudLevel[] = data.map((l) => ({ game: l.game as GameId, level: l.level, clean: l.clean_streak, hard: l.hard_streak, updatedAt: new Date(l.updated_at).toISOString() }));
  progressStore.update((p) => mergeCloud(p, uid, rounds, levels));
}

async function push(uid: string) {
  const p = progressStore.get();
  if (p.owner !== uid) return;
  const pending = p.rounds.filter((r) => !r.synced);
  for (let i = 0; i < pending.length; i += 500) {
    const rows = pending.slice(i, i + 500).map((r) => ({
      id: r.id,
      user_id: uid,
      game: r.game,
      level: r.level,
      started_at: r.startedAt,
      ended_at: r.endedAt,
      outcome: r.outcome,
      duration_seconds: r.durationSeconds,
      mistakes: r.mistakes,
      hints_used: r.hints,
    }));
    // The same round sent twice is ignored, so nothing is ever counted twice.
    const { error } = await supabase.from("rounds").upsert(rows, { onConflict: "id", ignoreDuplicates: true });
    if (error) throw error;
  }
  const sent: Partial<Record<GameId, string | null>> = {};
  if (p.dirty.length) {
    const now = new Date().toISOString();
    const rows = p.dirty.map((g) => {
      sent[g] = p.levelAt[g];
      return { user_id: uid, game: g, level: p.levels[g], clean_streak: p.streaks[g].clean, hard_streak: p.streaks[g].hard, updated_at: p.levelAt[g] ?? now };
    });
    const { error } = await supabase.from("player_levels").upsert(rows, { onConflict: "user_id,game" });
    if (error) throw error;
  }
  if (pending.length || p.dirty.length) progressStore.update((q) => markSynced(q, pending.map((r) => r.id), sent));
}

let running = false;
let queued = false;
let needPull = false;
let timer: number | undefined;

async function run() {
  const uid = account.user?.id;
  if (!uid) return;
  if (running) {
    queued = true;
    return;
  }
  running = true;
  try {
    if (needPull) {
      await pull(uid);
      needPull = false;
    }
    if (account.user?.id === uid) await push(uid);
  } catch (e) {
    console.warn("BrightMind could not save to the account just now; it will try again.", e);
  } finally {
    running = false;
    if (queued) {
      queued = false;
      void run();
    }
  }
}

let started = false;
/** Call once when the app starts. */
export function startAccount() {
  if (started) return;
  started = true;
  supabase.auth.onAuthStateChange((_event, session) => {
    const u = session?.user;
    const next = u ? { id: u.id, email: u.email ?? "" } : null;
    const changed = next?.id !== account.user?.id;
    setAccount({ ready: true, user: next });
    if (next && changed) {
      needPull = true;
      window.setTimeout(run, 0);
    }
  });
  progressStore.subscribe(() => {
    if (!account.user) return;
    const p = progressStore.get();
    if (!p.dirty.length && !p.rounds.some((r) => !r.synced)) return;
    window.clearTimeout(timer);
    timer = window.setTimeout(run, 600);
  });
}

export async function sendSignInLink(email: string) {
  const { error } = await supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: `${window.location.origin}/account` } });
  if (error) throw error;
}

/** Signing out leaves the progress on this device as it is. */
export async function signOut() {
  await supabase.auth.signOut();
}

/** Removes the account and its records when signed in, and always clears this device. */
export async function deleteMyData() {
  window.clearTimeout(timer);
  if (account.user) {
    const { error } = await supabase.functions.invoke("delete-my-data", { method: "POST" });
    if (error) throw error;
    await supabase.auth.signOut({ scope: "local" });
  }
  progressStore.reset();
}

export async function isAdmin(userId: string): Promise<boolean> {
  const { data, error } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
  return !error && data === true;
}
