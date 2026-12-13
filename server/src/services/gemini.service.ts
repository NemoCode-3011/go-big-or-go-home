import { env } from "../config/env";

export class GeminiError extends Error {}

// Asks Gemini for JSON in a fixed shape and returns it parsed.
// A plain HTTP call, like Brevo: easy to read, and nothing breaks when Google's SDK changes.
export async function askGemini(instructions: string, prompt: string, schema: object): Promise<unknown> {
  if (!env.gemini.apiKey) throw new GeminiError("GEMINI_API_KEY is not set");

  let response: Response;
  try {
    response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${env.gemini.model}:generateContent`,
      {
        method: "POST",
        headers: { "content-type": "application/json", "x-goog-api-key": env.gemini.apiKey },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: instructions }] },
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: {
            responseMimeType: "application/json",
            responseJsonSchema: schema, // Gemini has to answer in this shape
            temperature: 0.4, // a little variety, but mostly sensible picks
          },
        }),
        signal: AbortSignal.timeout(15_000), // shoppers won't wait longer than this
      },
    );
  } catch (err) {
    throw new GeminiError(`Gemini didn't answer: ${(err as Error).message}`);
  }

  if (!response.ok) {
    // The body says why (bad key, quota used up, model gone), which is what the logs need
    throw new GeminiError(`Gemini returned ${response.status}: ${await response.text()}`);
  }

  const body = (await response.json()) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[];
  };
  const text = body.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("");
  if (!text) throw new GeminiError("Gemini sent back an empty answer");

  try {
    return JSON.parse(text);
  } catch {
    throw new GeminiError("Gemini's answer wasn't valid JSON");
  }
}
