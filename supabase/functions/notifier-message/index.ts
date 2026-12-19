import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const rep = (o: unknown, status = 200) =>
  new Response(JSON.stringify(o), { status, headers: { ...cors, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  try {
    const { message_id } = await req.json();
    if (!message_id) return rep({ error: "message_id manquant" }, 400);

    const url = Deno.env.get("SUPABASE_URL")!;
    const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const authHeader = req.headers.get("Authorization") ?? "";
    const userClient = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: authHeader } } });
    const { data: u } = await userClient.auth.getUser();
    if (!u?.user) return rep({ error: "Non connecté" }, 401);

    const { data: moi } = await admin.from("agents").select("id, prenom, nom").eq("user_id", u.user.id).maybeSingle();
    if (!moi) return rep({ error: "Profil introuvable" }, 403);

    const { data: m } = await admin
      .from("msg_messages")
      .select("id, conversation_id, auteur_id, contenu, piece_jointe, mandat_apercu, created_at, supprime_at")
      .eq("id", message_id).maybeSingle();
    if (!m || m.auteur_id !== moi.id) return rep({ error: "Message non autorisé" }, 403);
    if (m.supprime_at || Date.now() - new Date(m.created_at).getTime() > 5 * 60 * 1000) return rep({ envoyes: 0, raison: "trop ancien" });

    const { data: conv } = await admin.from("msg_conversations").select("type, titre").eq("id", m.conversation_id).maybeSingle();
    const { data: parts } = await admin.from("msg_participants").select("agent_id").eq("conversation_id", m.conversation_id).neq("agent_id", moi.id);
    const ids = (parts ?? []).map((p) => p.agent_id);
    if (ids.length === 0) return rep({ envoyes: 0 });

    const { data: abos } = await admin.from("push_abonnements").select("id, endpoint, p256dh, auth").in("agent_id", ids);
    if (!abos || abos.length === 0) return rep({ envoyes: 0 });

    const { data: cfg } = await admin.from("push_config").select("cle, valeur");
    const k = Object.fromEntries((cfg ?? []).map((c) => [c.cle, c.valeur]));
    webpush.setVapidDetails("mailto:contact@caractif.fr", k.vapid_public, k.vapid_private);

    const nom = `${moi.prenom ?? ""} ${moi.nom ?? ""}`.trim();
    const direct = conv?.type === "direct";
    const titre = direct ? nom : `${nom}${conv?.titre ? ` · ${conv.titre}` : ""}`;
    let corps = (m.contenu ?? "").trim();
    if (!corps && m.mandat_apercu) corps = "Véhicule partagé";
    if (!corps && m.piece_jointe) corps = "Pièce jointe";
    if (corps.length > 140) corps = corps.slice(0, 137) + "...";
    const payload = JSON.stringify({ titre, corps: corps || "Nouveau message", conv: m.conversation_id, tag: `conv-${m.conversation_id}` });

    let envoyes = 0;
    const aSupprimer: string[] = [];
    await Promise.all(abos.map(async (a) => {
      try {
        await webpush.sendNotification({ endpoint: a.endpoint, keys: { p256dh: a.p256dh, auth: a.auth } }, payload, { TTL: 3600, urgency: "high" });
        envoyes++;
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) aSupprimer.push(a.id);
      }
    }));
    if (aSupprimer.length) await admin.from("push_abonnements").delete().in("id", aSupprimer);
    return rep({ envoyes, retires: aSupprimer.length });
  } catch (e) {
    return rep({ error: String((e as Error).message ?? e) }, 500);
  }
});
