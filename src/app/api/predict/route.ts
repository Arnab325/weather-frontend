import { normalizePredictResponse, type PredictPayload } from "@/lib/predictNormalize";
import { NextResponse } from "next/server";

const FALLBACK_BACKEND_URL = "https://weather-backend-2-112k.onrender.com";

function asNonEmptyString(value: string | null): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

async function fetchPrediction(baseUrl: string, query: string, signal: AbortSignal) {
  const endpoint = new URL(`/predict/${encodeURIComponent(query)}`, baseUrl);

  return fetch(endpoint, {
    signal,
    headers: { accept: "application/json" },
    cache: "no-store",
  });
}

async function readJsonResponse(res: Response): Promise<Record<string, unknown>> {
  const bodyText = await res.text();
  if (bodyText.trim().length === 0) return {};

  try {
    return JSON.parse(bodyText) as Record<string, unknown>;
  } catch {
    throw new Error(
      res.ok ? "Backend returned an invalid JSON response." : `Backend request failed (${res.status}).`,
    );
  }
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const city = asNonEmptyString(searchParams.get("city"));
  const latParam = searchParams.get("lat");
  const lonParam = searchParams.get("lon");

  let query: string | null = null;

  if (latParam !== null && lonParam !== null) {
    const lat = Number(latParam);
    const lon = Number(lonParam);

    if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
      return NextResponse.json({ error: "Invalid latitude or longitude." }, { status: 400 });
    }

    query = `${lat},${lon}`;
  } else if (city) {
    query = city;
  }

  if (!query) {
    return NextResponse.json(
      { error: "Missing required query parameter: city or lat/lon." },
      { status: 400 },
    );
  }

  const configuredBaseUrl = process.env.CLIMATE_BACKEND_URL ?? FALLBACK_BACKEND_URL;
  const baseUrls = Array.from(new Set([configuredBaseUrl, FALLBACK_BACKEND_URL]));

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30_000);

  try {
    let lastError: unknown = null;

    for (const baseUrl of baseUrls) {
      try {
        const res = await fetchPrediction(baseUrl, query, controller.signal);
        const json = await readJsonResponse(res);

        if (!res.ok) {
          const message =
            typeof json?.error === "string" ? json.error : `Backend request failed (${res.status}).`;
          return NextResponse.json({ error: message }, { status: res.status });
        }

        if (typeof json.error === "string") {
          return NextResponse.json({ error: json.error }, { status: 502 });
        }

        const normalized: PredictPayload = normalizePredictResponse(json);
        return NextResponse.json(normalized);
      } catch (err) {
        lastError = err;
      }
    }

    throw lastError instanceof Error ? lastError : new Error("Unable to reach climate backend.");
  } catch (err) {
    const isAbort = err instanceof Error && err.name === "AbortError";
    const message = err instanceof Error ? err.message : "Unexpected error.";
    return NextResponse.json(
      {
        error: isAbort
          ? "Backend request timed out. Please try again."
          : `Unable to reach climate backend: ${message}`,
      },
      { status: isAbort ? 504 : 503 },
    );
  } finally {
    clearTimeout(timeout);
  }
}

