import { supabase, SUPABASE_ANON_KEY, SUPABASE_URL } from "../supabaseClient";

export type RemoveBackgroundOptions = {
  format?: "png" | "webp";
  bg_color?: string;
  size?: string;
  crop?: string;
  channels?: string;
};

/**
 * Supprime l'arrière-plan via la Edge Function Supabase (clé PhotoRoom côté serveur).
 */
export async function removeBackground(
  file: File,
  options: RemoveBackgroundOptions = {},
): Promise<Blob> {
  const {
    data: { session },
    error: sessionError,
  } = await supabase.auth.getSession();

  if (sessionError || !session?.access_token) {
    throw new Error("Session expirée. Veuillez vous reconnecter.");
  }

  const formData = new FormData();
  formData.append("image_file", file);

  for (const [key, value] of Object.entries(options)) {
    if (value) formData.append(key, value);
  }

  const response = await fetch(
    `${SUPABASE_URL}/functions/v1/photoroom-remove-bg`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${session.access_token}`,
        apikey: SUPABASE_ANON_KEY,
      },
      body: formData,
    },
  );

  if (!response.ok) {
    let message = `Erreur PhotoRoom (${response.status})`;
    try {
      const payload = await response.json();
      message =
        payload.message ||
        (typeof payload.details === "string"
          ? payload.details
          : payload.details?.error?.message ||
            payload.details?.message) ||
        payload.error ||
        message;
      if (message === `Erreur PhotoRoom (${response.status})` && payload.details) {
        message =
          typeof payload.details === "object"
            ? JSON.stringify(payload.details)
            : String(payload.details);
      }
    } catch {
      message = (await response.text()) || message;
    }
    throw new Error(message);
  }

  return response.blob();
}
