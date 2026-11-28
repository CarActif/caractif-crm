import { useCallback, useEffect, useRef, useState } from "react";
import { useCurrentAgent } from "@/context/CurrentAgentContext";
import { fetchNonLus, ecouter } from "@/lib/messagerie";

/** Total de messages non lus (pastille du menu). Se met a jour en direct. */
export default function useMessagesNonLus() {
  const { agent } = useCurrentAgent();
  const [total, setTotal] = useState(0);
  const timer = useRef(null);

  const rafraichir = useCallback(async () => {
    try {
      const map = await fetchNonLus();
      setTotal(Object.values(map).reduce((a, b) => a + b, 0));
    } catch { /* silencieux : la pastille est un confort */ }
  }, []);

  useEffect(() => {
    if (!agent?.id) return undefined;
    rafraichir();
    const stop = ecouter(`msg-badge-${agent.id}-${Math.random().toString(36).slice(2)}`, () => {
      clearTimeout(timer.current);
      timer.current = setTimeout(rafraichir, 400);
    });
    const poll = setInterval(rafraichir, 15000);
    const onLu = () => rafraichir();
    window.addEventListener("messagerie:lu", onLu);
    return () => { stop(); clearInterval(poll); clearTimeout(timer.current); window.removeEventListener("messagerie:lu", onLu); };
  }, [agent?.id, rafraichir]);

  return total;
}
