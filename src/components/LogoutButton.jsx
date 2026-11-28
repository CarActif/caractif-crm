import { supabase } from "@/supabaseClient";
import { useNavigate } from "react-router-dom";

export default function LogoutButton() {
  const navigate = useNavigate();
  async function onClick() {
    try { await supabase.auth.signOut(); } catch {}
    navigate("/", { replace: true }); // page login
  }
  return (
    <button onClick={onClick} className="w-full glass-btn-secondary">
      Déconnexion
    </button>
  );
}
