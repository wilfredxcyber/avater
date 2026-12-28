import "server-only";

import fs from "node:fs";
import path from "node:path";
import { ConfigError } from "@/lib/server-env";

const CONFIG_PATH = path.join(process.cwd(), "avatar.config.json");
const KNOWLEDGE_DIR = path.join(process.cwd(), "knowledge");
const DEFAULT_GEMINI_MODEL = "gemini-3.8-live";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface RawAvatarSettings {
  name?: unknown;
  faceId?: unknown;
  voice?: unknown;
  pageTitle?: unknown;
  pageSubtitle?: unknown;
  knowledgeFile?: unknown;
  personality?: unknown;
  rules?: unknown;
  model?: unknown;
}

export interface AvatarConfig {
  name: string;
  faceId: string;
  gemini_model: string;
  gemini_voice: string;
  pageTitle: string;
  pageSubtitle: string;
  knowledgeFile: string;
  initialPrompt: string;
}

function requireNonEmptyString(value: unknown, field: string): string {
  if (typeof value !== "string" || !value.trim()) {
    throw new ConfigError(`avatar.config.json is missing a non-empty "${field}" string.`);
  }
  return value.trim();
}

function requireStringArray(value: unknown, field: string): string[] {
  if (!Array.isArray(value) || value.length === 0) {
    throw new ConfigError(`avatar.config.json must have a non-empty "${field}" list.`);
  }
  return value.map((item, index) => {
    if (typeof item !== "string" || !item.trim()) {
      throw new ConfigError(`avatar.config.json "${field}[${index}]" must be a non-empty string.`);
    }
    return item.trim();
  });
}

/**
 * Loads avatar.config.json and the active file in knowledge/ fresh from disk.
 * Throws ConfigError with a clear message if any file is missing, invalid, or empty.
 */
export function loadAvatarConfig(): AvatarConfig {
  let rawText: string;
  try {
    rawText = fs.readFileSync(CONFIG_PATH, "utf8");
  } catch (err) {
    const code = (err as NodeJS.ErrnoException).code;
    if (code === "ENOENT") {
      throw new ConfigError("avatar.config.json is missing in the project root.");
    }
    throw new ConfigError(`Could not read avatar.config.json: ${(err as Error).message}`);
  }

  let parsed: RawAvatarSettings;
  try {
    parsed = JSON.parse(rawText) as RawAvatarSettings;
  } catch (err) {
    throw new ConfigError(`avatar.config.json is not valid JSON: ${(err as Error).message}`);
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new ConfigError("avatar.config.json must be a JSON object.");
  }

  const name = requireNonEmptyString(parsed.name, "name");
  const faceId = requireNonEmptyString(parsed.faceId, "faceId");
  if (!UUID.test(faceId)) {
    throw new ConfigError(`avatar.config.json "faceId" ("${faceId}") is not a valid UUID.`);
  }

  const gemini_voice = requireNonEmptyString(parsed.voice, "voice");
  const pageTitle = requireNonEmptyString(parsed.pageTitle, "pageTitle");
  const pageSubtitle = typeof parsed.pageSubtitle === "string" ? parsed.pageSubtitle.trim() : "";
  const knowledgeFile = requireNonEmptyString(parsed.knowledgeFile, "knowledgeFile");
  const personality = requireNonEmptyString(parsed.personality, "personality");
  const rules = requireStringArray(parsed.rules, "rules");
  const gemini_model =
    typeof parsed.model === "string" && parsed.model.trim() ? parsed.model.trim() : DEFAULT_GEMINI_MODEL;

  // Keep knowledgeFile inside knowledge/ (no path traversal).
  if (knowledgeFile !== path.basename(knowledgeFile) || knowledgeFile.includes("..")) {
    throw new ConfigError(
      `avatar.config.json "knowledgeFile" ("${knowledgeFile}") must be a filename inside knowledge/.`,
    );
  }

  const knowledgePath = path.join(KNOWLEDGE_DIR, knowledgeFile);
  let knowledge: string;
  try {
    knowledge = fs.readFileSync(knowledgePath, "utf8").trim();
  } catch (err) {
    const code = (err as NodeJS.ErrnoException).code;
    if (code === "ENOENT") {
      throw new ConfigError(`Active knowledge file "knowledge/${knowledgeFile}" is missing.`);
    }
    throw new ConfigError(`Could not read "knowledge/${knowledgeFile}": ${(err as Error).message}`);
  }

  if (!knowledge) {
    throw new ConfigError(`Active knowledge file "knowledge/${knowledgeFile}" is empty.`);
  }

  const initialPrompt = [
    personality,
    "",
    "Rules:",
    ...rules.map((rule) => `- ${rule}`),
    "",
    `Active knowledge (${knowledgeFile}):`,
    knowledge,
  ].join("\n");

  return {
    name,
    faceId,
    gemini_model,
    gemini_voice,
    pageTitle,
    pageSubtitle,
    knowledgeFile,
    initialPrompt,
  };
}
