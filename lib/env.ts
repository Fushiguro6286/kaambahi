// Env values that are empty or still the .env.example placeholder ("your_...") count as unset.
export function env(name: string): string | undefined {
  const v = process.env[name]?.trim();
  return v && !v.startsWith("your_") ? v : undefined;
}

export const isDemoMode = () => {
  const v = env("DEMO_MODE");
  if (v !== undefined) return v === "1" || v === "true";
  // Demo mode is on by default when no provider key is set.
  return !env("ELEVENLABS_API_KEY") && !env("SARVAM_API_KEY") && !env("OPENAI_API_KEY");
};
