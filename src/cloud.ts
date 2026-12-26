import type { Item, Remote } from "./merge";
import { createClient } from "@supabase/supabase-js";

// Satu-satunya berkas yang mengenal Supabase. Hanya publishable key, jangan service_role.
const url = import.meta.env.VITE_SUPABASE_URL, key = import.meta.env.VITE_SUPABASE_KEY;
const client = url && key ? createClient(url, key) : null;
export const cloudReady = !!client;
const sb = () => client!;
const check = <T extends { error: unknown }>(r: T) => { if (r.error) throw r.error; return r; };

export const currentEmail = async () => (await sb().auth.getSession()).data.session?.user.email;
export const signIn = async (email: string, password: string) => { check(await sb().auth.signInWithPassword({ email, password })); };
export const signUp = async (email: string, password: string) => { check(await sb().auth.signUp({ email, password })); };
export const signOut = async () => { check(await sb().auth.signOut()); };
export const upload = async (data: string) => { check(await sb().from("backups").insert({ data })); };
export const latest = async () =>
  check(await sb().from("backups").select("data, created_at").order("id", { ascending: false }).limit(1).maybeSingle()).data as
    { data: string; created_at: string } | null;

export const userId = async () => (await sb().auth.getSession()).data.session?.user.id;
export async function pull() {
  const rows: Remote[] = [];
  for (let from = 0; ; from += 500) {
    const { data } = check(await sb().from("records").select("id, kind, rev, data").order("id").range(from, from + 499));
    rows.push(...(data as Remote[]));
    if (data!.length < 500) return rows;
  }
}
/** false = server sudah berubah (revisi tidak cocok). */
export async function push(kind: string, data: Item, rev: number) {
  if (!rev) {
    const { error } = await sb().from("records").insert({ id: data.id, kind, data });
    if (error?.code === "23505") return false;
    if (error) throw error;
    return true;
  }
  const r = check(await sb().from("records").update({ data, rev: rev + 1, updated_at: new Date().toISOString() })
    .eq("id", data.id).eq("rev", rev).select("id"));
  return !!r.data?.length;
}
