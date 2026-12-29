import { loadAvatarConfig } from "../avatar";
import SimliGemini from "../SimliGemini";

export const dynamic = "force-dynamic";

export default function EmbedPage() {
  let config;
  let configError: string | null = null;

  try {
    config = loadAvatarConfig();
  } catch (err) {
    configError = err instanceof Error ? err.message : "Could not load avatar configuration.";
  }

  return (
    <div className="bg-black min-h-screen w-full flex flex-col items-center justify-center p-3 sm:p-4 font-abc-repro font-normal text-sm text-white">
      {configError || !config ? (
        <div className="w-full max-w-[420px] rounded-lg border border-red-500/40 bg-red-950/30 p-4 text-red-200">
          <h1 className="text-base font-bold text-white mb-1">Configuration Error</h1>
          <p className="font-abc-repro-mono text-xs leading-relaxed">{configError}</p>
        </div>
      ) : (
        <main className="w-full max-w-[520px]">
          <SimliGemini avatarName={config.name} />
        </main>
      )}
    </div>
  );
}
