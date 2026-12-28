import { loadAvatarConfig } from "./avatar";
import SimliGemini from "./SimliGemini";

export const dynamic = "force-dynamic";

// Reads avatar.config.json and the active knowledge file on the server per request.
export default function Demo() {
  let config;
  let configError: string | null = null;

  try {
    config = loadAvatarConfig();
  } catch (err) {
    configError = err instanceof Error ? err.message : "Could not load avatar configuration.";
  }

  return (
    <div className="bg-black min-h-screen flex flex-col font-abc-repro font-normal text-sm text-white">
      <main className="flex-1 w-full max-w-[1100px] mx-auto flex flex-col items-center px-6 py-10">
        {configError || !config ? (
          <div className="w-full max-w-[640px] mt-16 rounded-lg border border-red-500/40 bg-red-950/30 p-6 text-red-200">
            <h1 className="text-lg font-bold text-white mb-2">Configuration Error</h1>
            <p className="font-abc-repro-mono text-xs leading-relaxed">{configError}</p>
          </div>
        ) : (
          <>
            <div className="text-center mb-6">
              <h1 className="text-2xl font-bold leading-tight">{config.pageTitle}</h1>
              {config.pageSubtitle ? <p className="text-gray-400 mt-2">{config.pageSubtitle}</p> : null}
            </div>

            <div className="w-full max-w-[960px]">
              <SimliGemini avatarName={config.name} />
            </div>
          </>
        )}
      </main>
    </div>
  );
}
