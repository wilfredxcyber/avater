import { avatar } from "./avatar";
import SimliGemini from "./SimliGemini";

// The avatar (name, prompt, voice, model) is configured in app/avatar.ts, and the
// face in SIMLI_FACE_ID. Both are read on the server; only the name reaches the page.
export default function Demo() {
  return (
    <div className="bg-black min-h-screen flex flex-col font-abc-repro font-normal text-sm text-white">
      <main className="flex-1 w-full max-w-[1100px] mx-auto flex flex-col items-center px-6 py-10">
        <div className="text-center mb-6">
          <h1 className="text-2xl font-bold leading-tight">Meet your crypto guide</h1>
          <p className="text-gray-400 mt-2">Ask anything about crypto in real time.</p>
        </div>

        <div className="w-full max-w-[960px]">
          <SimliGemini avatarName={avatar.name} />
        </div>
      </main>
    </div>
  );
}
