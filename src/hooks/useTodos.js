import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/supabaseClient";

/** Tâches personnelles (table `todos`, filtrée par user_id via RLS). */
export function useTodos(userId) {
  const [todos, setTodos] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!userId) return;
    setLoading(true);
    supabase.from("todos").select("*").eq("user_id", userId).order("created_at", { ascending: true })
      .then(({ data, error }) => { if (!error) setTodos(data ?? []); setLoading(false); });
  }, [userId]);

  const onAdd = useCallback(async (text, echeance) => {
    if (!text.trim() || !userId) return;
    const { data, error } = await supabase.from("todos").insert([{ text, done: false, user_id: userId, echeance: echeance || null }]).select();
    if (!error && data) setTodos((p) => [...p, ...data]);
  }, [userId]);
  const onToggle = useCallback(async (id, done) => {
    const { error } = await supabase.from("todos").update({ done: !done, done_at: done ? null : new Date().toISOString() }).eq("id", id);
    if (!error) setTodos((p) => p.map((t) => (t.id === id ? { ...t, done: !t.done } : t)));
  }, []);
  const onDelete = useCallback(async (id) => {
    const { error } = await supabase.from("todos").delete().eq("id", id);
    if (!error) setTodos((p) => p.filter((t) => t.id !== id));
  }, []);
  const onEdit = useCallback(async (id, text) => {
    if (!text.trim()) return;
    const { error } = await supabase.from("todos").update({ text }).eq("id", id);
    if (!error) setTodos((p) => p.map((t) => (t.id === id ? { ...t, text } : t)));
  }, []);

  return { todos, loading, onAdd, onToggle, onDelete, onEdit };
}
