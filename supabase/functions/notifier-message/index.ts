import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

// Deux façons d'appeler cette fonction :
//  - le déclencheur de la base (x-trigger-secret) à chaque nouveau message ;
//  - une personne connectée (JWT) avec { test: true } pour s'envoyer une notification de test.
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-trigger-secret",
};
const rep = (o: unknown, status = 200) =>
  new Response(JSON.stringify(o), { status, headers: { ...cors, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  try {
    const body = await req.json();
    const url = Deno.env.get("SUPABASE_URL")!;
    const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

    const { data: cfg } = await admin.from("push_config").select("cle, valeur");
    const k = Object.fromEntries((cfg ?? []).map((c) => [c.cle, c.valeur]));
    const secretOk = !!k.trigger_secret && req.headers.get("x-trigger-secret") === k.trigger_secret;

    let ids: string[] = [];
    let payload = "";

    if (secretOk && body.message_id) {
      const { data: m } = await admin
        .from("msg_messages")
        .select("id, conversation_id, auteur_id, contenu, piece_jointe, mandat_apercu, supprime_at")
        .eq("id", body.message_id).maybeSingle();
      if (!m || m.supprime_at) return rep({ envoyes: 0 });
      const { data: moi } = await admin.from("agents").select("prenom, nom").eq("id", m.auteur_id).maybeSingle();
      const { data: conv } = await admin.from("msg_conversations").select("type, titre").eq("id", m.conversation_id).maybeSingle();
      const { data: parts } = await admin.from("msg_participants").select("agent_id").eq("conversation_id", m.conversation_id).neq("agent_id", m.auteur_id);
      ids = (parts ?? []).map((p) => p.agent_id);
      const nom = `${moi?.prenom ?? ""} ${moi?.nom ?? ""}`.trim() || "Nouveau message";
      const titre = conv?.type === "direct" ? nom : `${nom}${conv?.titre ? ` · ${conv.titre}` : ""}`;
      let corps = (m.contenu ?? "").trim();
      if (!corps && m.mandat_apercu) corps = "Véhicule partagé";
      if (!corps && m.piece_jointe) corps = "Pièce jointe";
      if (corps.length > 140) corps = corps.slice(0, 137) + "...";
      payload = JSON.stringify({ titre, corps: corps || "Nouveau message", conv: m.conversation_id, tag: `conv-${m.conversation_id}` });
    } else if (body.test) {
      const userClient = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } } });
      const { data: u } = await userClient.auth.getUser();
      if (!u?.user) return rep({ error: "Non connecté" }, 401);
      const { data: moi } = await admin.from("agents").select("id").eq("user_id", u.user.id).maybeSingle();
      if (!moi) return rep({ error: "Profil introuvable" }, 403);
      ids = [moi.id];
      payload = JSON.stringify({ titre: "CarActif", corps: "Test réussi : les notifications fonctionnent.", conv: null, tag: "test" });
    } else {
      return rep({ error: "Non autorisé" }, 401);
    }

    if (ids.length === 0) return rep({ envoyes: 0, appareils: 0 });
    const { data: abos } = await admin.from("push_abonnements").select("id, endpoint, p256dh, auth").in("agent_id", ids);
    if (!abos || abos.length === 0) return rep({ envoyes: 0, appareils: 0 });

    webpush.setVapidDetails("mailto:contact@caractif.fr", k.vapid_public, k.vapid_private);
    let envoyes = 0;
    const erreurs: string[] = [];
    const aSupprimer: string[] = [];
    await Promise.all(abos.map(async (a) => {
      try {
        await webpush.sendNotification({ endpoint: a.endpoint, keys: { p256dh: a.p256dh, auth: a.auth } }, payload, { TTL: 3600, urgency: "high" });
        envoyes++;
      } catch (e) {
        const err = e as { statusCode?: number; body?: string; message?: string };
        if (err.statusCode === 404 || err.statusCode === 410) aSupprimer.push(a.id);
        erreurs.push(`${err.statusCode ?? ""} ${(err.body ?? err.message ?? "").toString().slice(0, 200)}`);
      }
    }));
    if (aSupprimer.length) await admin.from("push_abonnements").delete().in("id", aSupprimer);
    if (erreurs.length) console.error("push erreurs:", JSON.stringify(erreurs));
    return rep({ envoyes, appareils: abos.length, retires: aSupprimer.length, erreurs });
  } catch (e) {
    console.error(String((e as Error).message ?? e));
    return rep({ error: String((e as Error).message ?? e) }, 500);
  }
});
