// Which AI the Home section uses. Server-only: reads the API keys, never import it in client components.
// GEMINI_API_KEY (used first if set) or ANTHROPIC_API_KEY. Without either, Home uses its rule-based fallbacks.
import Anthropic from "@anthropic-ai/sdk";

const CLAUDE_MODEL = "claude-haiku-5-5";
// Same model and setting as Storie moderation (lib/stories/moderation.ts). GEMINI_MODEL changes both.
const GEMINI_MODEL = "gemini-3.8-flash";
const TIMEOUT_MS = 20_000;

export function hasAiKey() {
  return !!(process.env.GEMINI_API_KEY || process.env.ANTHROPIC_API_KEY);
}

type JsonRequest = {
  system: string;
  /** What the person said or asked, already reduced to what the AI needs. */
  user: string;
  /** JSON Schema of the answer (used by Claude; Gemini gets the shape from the prompt). */
  schema: Record<string, unknown>;
  maxTokens: number;
  temperature?: number;
};

/** One request to the configured AI. Returns the parsed JSON answer; throws on any failure so callers can fall back. */
export async function askAiForJson(request: JsonRequest): Promise<unknown> {
  const text = process.env.GEMINI_API_KEY ? await askGemini(request) : await askClaude(request);
  try {
    return JSON.parse(text.replace(/```json|```/g, "").trim());
  } catch {
    // Not the parser's message: it quotes the answer, which can repeat the person's words.
    throw new Error("AI answer was not valid JSON");
  }
}

/** Why the AI could not be used, safe for the logs (never the person's words). */
export function aiErrorReason(error: unknown) {
  return error instanceof Error && !(error instanceof SyntaxError) ? error.message.slice(0, 200) : "unknown error";
}

async function askGemini({ system, user, temperature = 0 }: JsonRequest): Promise<string> {
  const model = process.env.GEMINI_MODEL || GEMINI_MODEL;
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
    {
      method: "POST",
      // The key goes in a header, never in the address (addresses end up in logs).
      headers: { "Content-Type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY ?? "" },
      signal: AbortSignal.timeout(TIMEOUT_MS),
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: "user", parts: [{ text: user }] }],
        generationConfig: { temperature, responseMimeType: "application/json" },
      }),
    },
  );
  if (!res.ok) throw new Error(`Gemini HTTP ${res.status} (model ${model})`);
  const data = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string; thought?: boolean }> } }>;
  };
  const text = (data.candidates?.[0]?.content?.parts ?? [])
    .filter((part) => !part.thought)
    .map((part) => part.text ?? "")
    .join("");
  if (!text) throw new Error("Gemini gave an empty answer");
  return text;
}

async function askClaude({ system, user, schema, maxTokens }: JsonRequest): Promise<string> {
  const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY, timeout: TIMEOUT_MS, maxRetries: 1 });
  const message = await client.messages.create({
    model: CLAUDE_MODEL,
    max_tokens: maxTokens,
    system,
    messages: [{ role: "user", content: user }],
    output_config: { format: { type: "json_schema", schema } },
  });
  return message.content.flatMap((block) => (block.type === "text" ? [block.text] : [])).join("");
}
