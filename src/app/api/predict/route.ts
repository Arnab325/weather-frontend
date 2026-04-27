import { NextResponse } from "next/server";

type BackendPredictResponse = {
  city: string;
  current_weather?: {
    temperature_C: number;
    humidity_pct: number;
    pressure_hPa: number;
    cloud_cover_pct: number;
  };
  rain?: {
    "probability_%": number;
    prediction: number;
  };
  thunderstorm?: {
    "probability_%": number;
  };
  heat_risk?: {
    score: number;
    level: string;
  };
  air_pollution?: {
    score: number;
    category: string;
  };
  error?: string;
};

function asNonEmptyString(value: string | null): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const city = asNonEmptyString(searchParams.get("city"));

  if (!city) {
    return NextResponse.json({ error: "Missing required query parameter: city" }, { status: 400 });
  }

  const baseUrl = process.env.CLIMATE_BACKEND_URL ?? "https://weather-backend-wk9f.onrender.com";
  const endpoint = new URL(`/predict/${encodeURIComponent(city)}`, baseUrl);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12_000);

  try {
    const res = await fetch(endpoint, {
      signal: controller.signal,
      headers: { accept: "application/json" },
      next: { revalidate: 30 },
    });

    const json = (await res.json()) as BackendPredictResponse;

    if (!res.ok) {
      return NextResponse.json(
        { error: json?.error ?? `Backend request failed (${res.status}).` },
        { status: res.status },
      );
    }

    return NextResponse.json(json);
  } catch (err) {
    const isAbort = err instanceof Error && err.name === "AbortError";
    return NextResponse.json(
      { error: isAbort ? "Backend request timed out. Please try again." : "Unexpected error." },
      { status: isAbort ? 504 : 500 },
    );
  } finally {
    clearTimeout(timeout);
  }
}

