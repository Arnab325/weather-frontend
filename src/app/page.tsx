"use client";

export default function Home() {
  return (
    <div className="flex flex-1 flex-col">
      <header className="sticky top-0 z-10 border-b border-black/5 bg-white/55 backdrop-blur supports-[backdrop-filter]:bg-white/40 dark:border-white/10 dark:bg-black/30">
        <div className="mx-auto flex w-full max-w-5xl items-center justify-between px-4 py-4 sm:px-6">
          <div className="flex flex-col">
            <span className="text-sm font-semibold tracking-tight text-black/90 dark:text-white/90">
              Hyperlocal Climate
            </span>
            <span className="text-xs text-black/50 dark:text-white/50">Weather + risk signals</span>
          </div>
          <a
            className="text-xs font-medium text-black/60 hover:text-black dark:text-white/60 dark:hover:text-white"
            href="https://weather-backend-wk9f.onrender.com/"
            target="_blank"
            rel="noreferrer"
          >
            API: Climate backend
          </a>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 py-8 sm:px-6">
        <WeatherApp />
      </main>

      <footer className="border-t border-black/5 py-6 text-center text-xs text-black/50 dark:border-white/10 dark:text-white/50">
        Built with Next.js. Powered by your climate prediction API.
      </footer>
    </div>
  );
}

import { WeatherIcon } from "@/components/WeatherIcon";
import { formatHumidityPct, formatTemperatureC } from "@/lib/format";
import { getWeatherCodeInfo } from "@/lib/weatherCodes";
import { useEffect, useMemo, useState } from "react";

type PredictResponse = {
  city: string;
  current_weather?: {
    temperature_C: number;
    humidity_pct: number;
    pressure_hPa: number;
    cloud_cover_pct: number;
  };
  rain?: { "probability_%": number; prediction: number };
  thunderstorm?: { "probability_%": number };
  heat_risk?: { score: number; level: string };
  air_pollution?: { score: number; category: string };
};

function safeNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

type RiskSeverity = "low" | "med" | "high" | "unknown";

function normalizeSeverity(input: string): RiskSeverity {
  const s = input.trim().toLowerCase();
  if (s.startsWith("low")) return "low";
  if (s.startsWith("med")) return "med";
  if (s.startsWith("moderate")) return "med";
  if (s.startsWith("high")) return "high";
  if (s.startsWith("severe")) return "high";
  return "unknown";
}

function severityFromPercent(pct: number): RiskSeverity {
  if (pct >= 70) return "high";
  if (pct >= 35) return "med";
  return "low";
}

function severityFromAirCategory(category: string): RiskSeverity {
  const c = category.trim().toLowerCase();
  if (c === "good") return "low";
  if (c === "moderate") return "med";
  if (c.includes("unhealthy") || c.includes("hazardous") || c.includes("very")) return "high";
  return "unknown";
}

function severityClasses(sev: RiskSeverity): { border: string; bg: string; text: string; badge: string } {
  switch (sev) {
    case "low":
      return {
        border: "border-emerald-500/20 dark:border-emerald-400/20",
        bg: "bg-emerald-500/10 dark:bg-emerald-400/10",
        text: "text-emerald-900 dark:text-emerald-100",
        badge: "bg-emerald-500/15 text-emerald-900 dark:bg-emerald-400/15 dark:text-emerald-100",
      };
    case "med":
      return {
        border: "border-amber-500/25 dark:border-amber-400/25",
        bg: "bg-amber-500/10 dark:bg-amber-400/10",
        text: "text-amber-950 dark:text-amber-100",
        badge: "bg-amber-500/15 text-amber-950 dark:bg-amber-400/15 dark:text-amber-100",
      };
    case "high":
      return {
        border: "border-rose-500/25 dark:border-rose-400/25",
        bg: "bg-rose-500/10 dark:bg-rose-400/10",
        text: "text-rose-950 dark:text-rose-100",
        badge: "bg-rose-500/15 text-rose-950 dark:bg-rose-400/15 dark:text-rose-100",
      };
    default:
      return {
        border: "border-black/5 dark:border-white/10",
        bg: "bg-white/60 dark:bg-white/5",
        text: "text-black/80 dark:text-white/85",
        badge: "bg-black/5 text-black/70 dark:bg-white/10 dark:text-white/80",
      };
  }
}

function WeatherApp() {
  const [query, setQuery] = useState("Kolkata");
  const [data, setData] = useState<PredictResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const currentInfo = useMemo(() => {
    // Backend response doesn't include a weather code, so we show a neutral label.
    return data ? getWeatherCodeInfo(2) : null;
  }, [data]);

  async function runSearch(city: string) {
    setError(null);
    setIsLoading(true);

    try {
      const res = await fetch(`/api/predict?city=${encodeURIComponent(city)}`, {
        headers: { accept: "application/json" },
      });
      const json = (await res.json()) as PredictResponse | { error: string };

      if (!res.ok) {
        setData(null);
        setError("error" in json ? json.error : "Request failed.");
        return;
      }

      setData(json as PredictResponse);
    } catch (err) {
      setData(null);
      setError(err instanceof Error ? err.message : "Unexpected error.");
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    void runSearch("Kolkata");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    await runSearch(query);
  }

  return (
    <div className="flex flex-col gap-6">
      <section className="relative overflow-hidden rounded-3xl border border-black/10 bg-white/40 p-4 shadow-[0_10px_40px_rgba(0,0,0,0.08)] backdrop-blur-md ring-1 ring-black/5 dark:border-white/15 dark:bg-black/30 dark:ring-white/10 sm:p-6">
        <div className="pointer-events-none absolute inset-0 opacity-70">
          <div className="absolute -top-28 -left-24 h-72 w-72 rounded-full bg-blue-500/10 blur-3xl" />
          <div className="absolute -top-24 -right-28 h-72 w-72 rounded-full bg-fuchsia-500/10 blur-3xl" />
          <div className="absolute -bottom-40 left-1/3 h-80 w-80 rounded-full bg-teal-500/10 blur-3xl" />
        </div>

        <div className="relative">
          <h1 className="text-balance text-xl font-semibold tracking-tight text-black/90 dark:text-white/90 sm:text-2xl">
            Check today’s conditions and climate risk signals
          </h1>
          <p className="mt-1 text-sm text-black/60 dark:text-white/60">
            Powered by your prediction API. Start with Kolkata or search any city.
          </p>

          <form onSubmit={onSubmit} className="mt-5 flex flex-col gap-3 sm:flex-row">
            <label className="flex-1">
              <span className="sr-only">City</span>
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="e.g. Kolkata, London, Tokyo"
                className="w-full rounded-2xl border border-black/10 bg-white/75 px-4 py-3 text-sm text-black shadow-sm outline-none transition focus:border-black/20 focus:ring-4 focus:ring-black/10 dark:border-white/15 dark:bg-black/40 dark:text-white dark:focus:border-white/25 dark:focus:ring-white/15"
                required
                minLength={2}
                inputMode="search"
                autoComplete="off"
              />
            </label>
            <button
              type="submit"
              disabled={isLoading}
              className="group inline-flex items-center justify-center gap-2 rounded-2xl bg-black px-5 py-3 text-sm font-medium text-white shadow-[0_10px_28px_rgba(0,0,0,0.20)] transition hover:bg-black/90 hover:shadow-[0_14px_34px_rgba(0,0,0,0.22)] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60 dark:bg-white dark:text-black dark:shadow-[0_10px_28px_rgba(255,255,255,0.08)] dark:hover:bg-white/90"
            >
              <span>{isLoading ? "Searching…" : "Search"}</span>
              <span className="text-white/70 transition group-hover:translate-x-0.5 dark:text-black/60">→</span>
            </button>
          </form>

          <div className="mt-4 flex flex-wrap gap-2">
            {["Kolkata", "Delhi", "Mumbai", "Chennai", "Bengaluru"].map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => {
                  setQuery(c);
                  void runSearch(c);
                }}
                className="rounded-full border border-black/10 bg-white/50 px-3 py-1.5 text-xs font-medium text-black/80 shadow-sm transition hover:-translate-y-0.5 hover:bg-white/80 hover:text-black dark:border-white/15 dark:bg-white/8 dark:text-white/80 dark:hover:bg-white/14 dark:hover:text-white"
              >
                {c}
              </button>
            ))}
          </div>

          {error ? (
            <div className="mt-4 rounded-2xl border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-700 dark:text-red-200">
              {error}
            </div>
          ) : null}
        </div>
      </section>

      {data ? (
        <section className="grid gap-4 lg:grid-cols-5">
          <div className="lg:col-span-3">
            <div className="relative overflow-hidden rounded-3xl border border-black/10 bg-white/40 p-5 shadow-[0_10px_40px_rgba(0,0,0,0.08)] backdrop-blur-md ring-1 ring-black/5 dark:border-white/15 dark:bg-black/30 dark:ring-white/10 sm:p-6">
              <WeatherScene cloudCoverPct={data.current_weather?.cloud_cover_pct ?? null} />
              <div className="relative z-10 flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="text-xs font-medium uppercase tracking-wide text-black/50 dark:text-white/50">
                    Current conditions
                  </div>
                  <div className="mt-1 truncate text-lg font-semibold text-black/90 dark:text-white/90 sm:text-xl">
                    {data.city}
                  </div>
                  <div className="mt-1 text-sm text-black/60 dark:text-white/60">
                    {currentInfo?.label}
                  </div>
                </div>

                <div className="rounded-2xl border border-black/5 bg-white/60 p-3 shadow-sm dark:border-white/10 dark:bg-white/5">
                  <WeatherIcon code={2} className="h-9 w-9 text-black/70 dark:text-white/80" />
                </div>
              </div>

              <div className="relative z-10 mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
                <Metric
                  label="Temperature"
                  value={
                    safeNumber(data.current_weather?.temperature_C) === null
                      ? "—"
                      : formatTemperatureC(data.current_weather!.temperature_C)
                  }
                />
                <Metric
                  label="Humidity"
                  value={
                    safeNumber(data.current_weather?.humidity_pct) === null
                      ? "—"
                      : formatHumidityPct(data.current_weather!.humidity_pct)
                  }
                />
                <Metric
                  label="Pressure"
                  value={
                    safeNumber(data.current_weather?.pressure_hPa) === null
                      ? "—"
                      : `${Math.round(data.current_weather!.pressure_hPa)} hPa`
                  }
                />
                <Metric
                  label="Cloud cover"
                  value={
                    safeNumber(data.current_weather?.cloud_cover_pct) === null
                      ? "—"
                      : `${Math.round(data.current_weather!.cloud_cover_pct)}%`
                  }
                />
              </div>
            </div>
          </div>

          <div className="lg:col-span-2">
            <div className="rounded-3xl border border-black/10 bg-white/40 p-5 shadow-[0_10px_40px_rgba(0,0,0,0.08)] backdrop-blur-md ring-1 ring-black/5 dark:border-white/15 dark:bg-black/30 dark:ring-white/10 sm:p-6">
              <div className="text-xs font-medium uppercase tracking-wide text-black/50 dark:text-white/50">
                Predicted risk
              </div>
              <div className="mt-4 grid grid-cols-1 gap-3">
                <RiskRow
                  label="Rain"
                  severity={
                    safeNumber(data.rain?.["probability_%"]) === null
                      ? "unknown"
                      : severityFromPercent(data.rain!["probability_%"])
                  }
                  value={
                    safeNumber(data.rain?.["probability_%"]) === null
                      ? "—"
                      : `${data.rain!["probability_%"].toFixed(2)}% (pred: ${data.rain?.prediction ?? 0})`
                  }
                />
                <RiskRow
                  label="Thunderstorm"
                  severity={
                    safeNumber(data.thunderstorm?.["probability_%"]) === null
                      ? "unknown"
                      : severityFromPercent(data.thunderstorm!["probability_%"])
                  }
                  value={
                    safeNumber(data.thunderstorm?.["probability_%"]) === null
                      ? "—"
                      : `${data.thunderstorm!["probability_%"].toFixed(2)}%`
                  }
                />
                <RiskRow
                  label="Heat risk"
                  severity={data.heat_risk?.level ? normalizeSeverity(data.heat_risk.level) : "unknown"}
                  value={
                    safeNumber(data.heat_risk?.score) === null
                      ? "—"
                      : `${data.heat_risk!.level} (score: ${data.heat_risk!.score})`
                  }
                />
                <RiskRow
                  label="Air pollution"
                  severity={data.air_pollution?.category ? severityFromAirCategory(data.air_pollution.category) : "unknown"}
                  value={
                    safeNumber(data.air_pollution?.score) === null
                      ? "—"
                      : `${data.air_pollution!.category} (score: ${data.air_pollution!.score})`
                  }
                />
              </div>
            </div>
          </div>
        </section>
      ) : (
        <section className="rounded-3xl border border-dashed border-black/10 bg-white/40 p-10 text-center text-sm text-black/50 shadow-sm backdrop-blur dark:border-white/15 dark:bg-white/5 dark:text-white/50">
          <div className="mx-auto max-w-md">
            <div className="text-sm font-medium text-black/70 dark:text-white/70">Ready when you are.</div>
            <div className="mt-1 text-xs text-black/50 dark:text-white/50">
              Try “Kolkata” or click a quick city chip above.
            </div>
          </div>
        </section>
      )}
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-black/10 bg-white/55 p-3 shadow-sm transition hover:-translate-y-0.5 hover:border-black/15 hover:bg-white/75 hover:shadow-md dark:border-white/15 dark:bg-black/25 dark:hover:border-white/25 dark:hover:bg-black/35">
      <div className="text-[11px] font-medium uppercase tracking-wide text-black/45 dark:text-white/45">
        {label}
      </div>
      <div className="mt-1 text-sm font-semibold tabular-nums text-black/80 dark:text-white/85">{value}</div>
    </div>
  );
}

function RiskRow({ label, value, severity }: { label: string; value: string; severity: RiskSeverity }) {
  const c = severityClasses(severity);
  return (
    <div
      className={[
        "flex items-center justify-between gap-3 rounded-2xl border px-3 py-3 shadow-sm transition",
        "hover:-translate-y-0.5 hover:shadow-md",
        c.border,
        c.bg,
      ].join(" ")}
    >
      <div className="flex items-center gap-2">
        <div className={["text-xs font-medium uppercase tracking-wide", c.text].join(" ")}>{label}</div>
        <span className={["rounded-full px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide", c.badge].join(" ")}>
          {severity === "unknown" ? "—" : severity}
        </span>
      </div>
      <div className={["text-sm font-semibold tabular-nums", c.text].join(" ")}>{value}</div>
    </div>
  );
}

type SceneVariant = "sunrise" | "noon" | "sunset" | "cloudy" | "night";

function pickSceneVariant(cloudCoverPct: number | null): SceneVariant {
  const hour = new Date().getHours();
  const isNight = hour < 6 || hour >= 20;
  if (isNight) return "night";

  const isSunrise = hour >= 6 && hour < 9;
  const isNoon = hour >= 11 && hour < 15;
  const isSunset = hour >= 17 && hour < 20;

  if (cloudCoverPct !== null && cloudCoverPct >= 60) return "cloudy";
  if (isSunrise) return "sunrise";
  if (isSunset) return "sunset";
  if (isNoon) return "noon";
  return "noon";
}

function WeatherScene({ cloudCoverPct }: { cloudCoverPct: number | null }) {
  const variant = pickSceneVariant(cloudCoverPct);

  return (
    <div className="pointer-events-none absolute inset-0 z-0">
      {/* soft overlay so content stays readable */}
      <div className="absolute inset-0 bg-gradient-to-b from-white/55 via-white/20 to-transparent dark:from-black/40 dark:via-black/10" />

      {variant === "sunrise" ? (
        <>
          <div className="absolute inset-0 bg-gradient-to-r from-orange-400/12 via-rose-400/10 to-sky-400/10 dark:from-orange-300/10 dark:via-fuchsia-300/8 dark:to-sky-300/8" />
          <div className="ws-float absolute -bottom-20 -left-20 h-56 w-56 rounded-full bg-orange-300/25 blur-3xl dark:bg-orange-300/14" />
          <div className="ws-float absolute bottom-8 left-10 h-16 w-16 rounded-full bg-orange-300/65 shadow-[0_0_70px_rgba(251,146,60,0.38)] dark:bg-orange-200/50 dark:shadow-[0_0_80px_rgba(251,146,60,0.22)]" />
          <div className="ws-spin absolute bottom-2 left-2 h-32 w-32 rounded-full border border-orange-400/20 dark:border-orange-200/12" />
        </>
      ) : null}

      {variant === "noon" ? (
        <>
          <div className="absolute inset-0 bg-gradient-to-r from-sky-400/10 via-blue-400/8 to-fuchsia-400/8 dark:from-sky-300/10 dark:via-blue-300/8 dark:to-fuchsia-300/8" />
          <div className="ws-float absolute -top-12 -right-12 h-44 w-44 rounded-full bg-amber-300/22 blur-3xl dark:bg-amber-300/14" />
          <div className="ws-float absolute top-6 right-10 h-16 w-16 rounded-full bg-amber-300/65 shadow-[0_0_65px_rgba(251,191,36,0.35)] dark:bg-amber-200/50 dark:shadow-[0_0_75px_rgba(251,191,36,0.20)]" />
          <div className="ws-spin absolute top-0 right-4 h-28 w-28 rounded-full border border-amber-400/22 dark:border-amber-200/12" />
        </>
      ) : null}

      {variant === "sunset" ? (
        <>
          <div className="absolute inset-0 bg-gradient-to-l from-fuchsia-500/10 via-rose-500/10 to-amber-400/12 dark:from-fuchsia-300/10 dark:via-rose-300/10 dark:to-amber-300/10" />
          <div className="ws-float absolute -bottom-24 -right-24 h-64 w-64 rounded-full bg-rose-400/18 blur-3xl dark:bg-rose-300/12" />
          <div className="ws-float absolute bottom-10 right-12 h-14 w-14 rounded-full bg-amber-300/55 shadow-[0_0_70px_rgba(244,63,94,0.22)] dark:bg-amber-200/45 dark:shadow-[0_0_80px_rgba(244,63,94,0.18)]" />
          <div className="ws-spin absolute bottom-2 right-4 h-28 w-28 rounded-full border border-rose-400/18 dark:border-rose-200/10" />
        </>
      ) : null}

      {variant === "cloudy" ? (
        <>
          <Cloud className="ws-drift-1 absolute top-10 -left-40 opacity-70" />
          <Cloud className="ws-drift-2 absolute top-20 -left-64 opacity-55" />
          <Cloud className="ws-drift-2 absolute top-2 -left-80 opacity-35 scale-75" />
        </>
      ) : null}

      {variant === "night" ? (
        <>
          <div className="absolute inset-0 bg-gradient-to-b from-indigo-950/30 via-transparent to-transparent dark:from-indigo-950/35" />
          <Star className="ws-twinkle absolute top-10 left-10 opacity-70" />
          <Star className="ws-twinkle absolute top-16 left-1/2 opacity-50 [animation-delay:700ms]" />
          <Star className="ws-twinkle absolute top-6 right-24 opacity-60 [animation-delay:1200ms]" />
          <Star className="ws-twinkle absolute top-28 right-10 opacity-40 [animation-delay:1600ms]" />
          <Star className="ws-twinkle absolute top-36 left-24 opacity-45 [animation-delay:2000ms]" />
          <div className="ws-float absolute -top-16 -right-12 h-44 w-44 rounded-full bg-indigo-500/10 blur-3xl" />

          {/* falling stars (meteors) */}
          <div className="absolute inset-0 opacity-80 mix-blend-screen">
            <Meteor className="ws-meteor absolute top-8 right-10 [animation-delay:900ms]" />
            <Meteor className="ws-meteor absolute top-20 right-24 opacity-70 [animation-delay:2600ms]" />
            <Meteor className="ws-meteor absolute top-2 right-36 opacity-60 [animation-delay:4200ms]" />
            <Meteor className="ws-meteor absolute top-28 right-2 opacity-55 [animation-delay:6100ms]" />
          </div>
        </>
      ) : null}
    </div>
  );
}

function Cloud({ className }: { className?: string }) {
  return (
    <div className={["h-16 w-44", className ?? ""].join(" ")}>
      <div className="relative h-full w-full">
        <div className="absolute left-6 top-6 h-10 w-10 rounded-full bg-white/50 blur-[0.5px] dark:bg-white/15" />
        <div className="absolute left-14 top-2 h-12 w-12 rounded-full bg-white/55 blur-[0.5px] dark:bg-white/18" />
        <div className="absolute left-26 top-7 h-9 w-9 rounded-full bg-white/45 blur-[0.5px] dark:bg-white/14" />
        <div className="absolute left-10 top-8 h-10 w-28 rounded-full bg-white/55 blur-[0.5px] dark:bg-white/18" />
      </div>
    </div>
  );
}

function Star({ className }: { className?: string }) {
  return <div className={["h-1.5 w-1.5 rounded-full bg-white/80 shadow-[0_0_12px_rgba(255,255,255,0.35)]", className ?? ""].join(" ")} />;
}

function Meteor({ className }: { className?: string }) {
  return (
    <div className={["h-0.5 w-28 origin-top-right -rotate-[20deg] blur-[0.2px]", className ?? ""].join(" ")}>
      <div className="h-full w-full rounded-full bg-gradient-to-l from-white/0 via-white/60 to-white/95 shadow-[0_0_22px_rgba(255,255,255,0.22)]" />
    </div>
  );
}
