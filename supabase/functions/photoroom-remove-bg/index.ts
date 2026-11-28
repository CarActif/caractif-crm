import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const PHOTOROOM_EDIT_URL = "https://image-api.photoroom.com/v2/edit";
const BACKGROUND_BUCKET = "arriere-plan";
const BACKGROUND_PATH = "FOND SIMPLE.JPG";

const VEHICLE_FRAME_PADDING = {
  paddingLeft: "0.1",
  paddingRight: "0.1",
  paddingTop: "0.3",
  paddingBottom: "0.1",
} as const;

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

async function readResponseBody(response: Response): Promise<{
  raw: string;
  parsed: unknown | null;
}> {
  const raw = await response.text();
  try {
    return { raw, parsed: JSON.parse(raw) };
  } catch {
    return { raw, parsed: null };
  }
}

function formatErrorDetails(details: unknown): string {
  if (!details) return "";
  if (typeof details === "string") return details;
  if (typeof details === "object" && details !== null) {
    const obj = details as Record<string, unknown>;
    if (typeof obj.message === "string") return obj.message;
    if (obj.error && typeof obj.error === "object") {
      const err = obj.error as Record<string, unknown>;
      if (typeof err.message === "string") return err.message;
    }
    return JSON.stringify(details);
  }
  return String(details);
}

function parseImageDimensions(
  bytes: Uint8Array,
): { width: number; height: number } | null {
  if (
    bytes.length >= 24 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  ) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    return {
      width: view.getUint32(16, false),
      height: view.getUint32(20, false),
    };
  }

  if (bytes.length >= 4 && bytes[0] === 0xff && bytes[1] === 0xd8) {
    let i = 2;
    while (i + 9 < bytes.length) {
      if (bytes[i] !== 0xff) {
        i++;
        continue;
      }
      const marker = bytes[i + 1];
      const len = (bytes[i + 2] << 8) + bytes[i + 3];
      if (marker === 0xc0 || marker === 0xc1 || marker === 0xc2) {
        return {
          height: (bytes[i + 5] << 8) + bytes[i + 6],
          width: (bytes[i + 7] << 8) + bytes[i + 8],
        };
      }
      if (len < 2) break;
      i += 2 + len;
    }
  }

  return null;
}

async function resolveBackgroundImageUrl(): Promise<string> {
  const fromEnv = Deno.env.get("PHOTOROOM_BACKGROUND_IMAGE_URL");
  if (fromEnv) return fromEnv;

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const secretKeysRaw = Deno.env.get("SUPABASE_SECRET_KEYS");

  if (supabaseUrl && secretKeysRaw) {
    try {
      const secretKeys = JSON.parse(secretKeysRaw) as Record<string, string>;
      const serviceRoleKey =
        secretKeys["default"] ?? secretKeys["service_role"];

      if (serviceRoleKey) {
        const admin = createClient(supabaseUrl, serviceRoleKey);
        const { data, error } = await admin.storage
          .from(BACKGROUND_BUCKET)
          .createSignedUrl(BACKGROUND_PATH, 60 * 60);

        if (!error && data?.signedUrl) {
          return data.signedUrl;
        }

        console.error("[photoroom-remove-bg] Signed URL generation failed", {
          bucket: BACKGROUND_BUCKET,
          path: BACKGROUND_PATH,
          error: error?.message ?? error,
        });
      }
    } catch (error) {
      console.error("[photoroom-remove-bg] resolveBackgroundImageUrl error", error);
    }
  }

  throw new Error(
    "Impossible de résoudre l'URL du fond. Configurez PHOTOROOM_BACKGROUND_IMAGE_URL dans les secrets Supabase.",
  );
}

async function loadBackgroundAsset(): Promise<{
  file: File;
  dimensions: { width: number; height: number } | null;
  sourceUrl: string;
}> {
  const fromEnvSize = Deno.env.get("PHOTOROOM_OUTPUT_SIZE");
  let envDimensions: { width: number; height: number } | null = null;
  if (fromEnvSize && /^\d+x\d+$/.test(fromEnvSize)) {
    const [width, height] = fromEnvSize.split("x").map(Number);
    if (width > 0 && height > 0) envDimensions = { width, height };
  }

  const sourceUrl = await resolveBackgroundImageUrl();
  const response = await fetch(sourceUrl);
  if (!response.ok) {
    throw new Error(
      `Impossible de télécharger le fond (${response.status}) depuis Storage.`,
    );
  }

  const blob = await response.blob();
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const parsedDimensions = parseImageDimensions(bytes);
  const dimensions = envDimensions ?? parsedDimensions;

  const file = new File([bytes], BACKGROUND_PATH, {
    type: blob.type || "image/jpeg",
  });

  return { file, dimensions, sourceUrl };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const apiKey = Deno.env.get("PHOTOROOM_API_KEY");
  if (!apiKey) {
    return new Response(
      JSON.stringify({ error: "PHOTOROOM_API_KEY is not configured" }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  }

  try {
    const incoming = await req.formData();
    const imageFile = incoming.get("image_file");

    if (!(imageFile instanceof File)) {
      return new Response(
        JSON.stringify({
          error: "image_file is required (multipart/form-data)",
        }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    const background = await loadBackgroundAsset();
    const outputSize = background.dimensions
      ? `${background.dimensions.width}x${background.dimensions.height}`
      : null;

    console.log("[photoroom-remove-bg] Request preview", {
      imageFile: {
        name: imageFile.name,
        size: imageFile.size,
        type: imageFile.type || "unknown",
      },
      background: {
        sourceUrl: background.sourceUrl,
        dimensions: background.dimensions,
        outputSize,
        fileSize: background.file.size,
        fileType: background.file.type,
      },
      photoroomFields: {
        backgroundImageFile: BACKGROUND_PATH,
        removeBackground: "true",
        scaling: "fit",
        exportFormat: "png",
        ...VEHICLE_FRAME_PADDING,
      },
    });

    const photoroomForm = new FormData();
    photoroomForm.append("imageFile", imageFile);
    photoroomForm.append("removeBackground", "true");
    photoroomForm.append("scaling", "fit");
    // Fichier direct : PhotoRoom n'a pas besoin de télécharger l'URL (bucket privé).
    photoroomForm.append("background.imageFile", background.file);
    photoroomForm.append("paddingLeft", VEHICLE_FRAME_PADDING.paddingLeft);
    photoroomForm.append("paddingRight", VEHICLE_FRAME_PADDING.paddingRight);
    photoroomForm.append("paddingTop", VEHICLE_FRAME_PADDING.paddingTop);
    photoroomForm.append("paddingBottom", VEHICLE_FRAME_PADDING.paddingBottom);
    // PNG par défaut : jpeg + removeBackground (fond transparent) provoque une erreur PhotoRoom.

    if (outputSize) {
      photoroomForm.append("outputSize", outputSize);
    } else {
      console.warn(
        "[photoroom-remove-bg] Dimensions du fond inconnues — outputSize non envoyé",
      );
    }

    const photoroomResponse = await fetch(PHOTOROOM_EDIT_URL, {
      method: "POST",
      headers: {
        "x-api-key": apiKey,
        Accept: "image/png, application/json",
      },
      body: photoroomForm,
    });

    if (!photoroomResponse.ok) {
      const errorBody = await readResponseBody(photoroomResponse);
      const detailMessage = formatErrorDetails(
        errorBody.parsed ?? errorBody.raw,
      );

      console.error("[photoroom-remove-bg] PhotoRoom API error", {
        status: photoroomResponse.status,
        responseBody: errorBody.raw,
        responseJson: errorBody.parsed,
        outputSize,
        backgroundDimensions: background.dimensions,
      });

      return new Response(
        JSON.stringify({
          error: "PhotoRoom API error",
          message: detailMessage || "Requête PhotoRoom rejetée",
          status: photoroomResponse.status,
          details: errorBody.parsed ?? errorBody.raw,
        }),
        {
          status: 502,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    const contentType =
      photoroomResponse.headers.get("content-type") || "image/png";
    const imageBytes = await photoroomResponse.arrayBuffer();

    console.log("[photoroom-remove-bg] Success", {
      contentType,
      outputSize,
      outputBytes: imageBytes.byteLength,
    });

    return new Response(imageBytes, {
      headers: {
        ...corsHeaders,
        "Content-Type": contentType,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    console.error("[photoroom-remove-bg] Unexpected error", {
      message,
      stack: error instanceof Error ? error.stack : undefined,
    });

    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
