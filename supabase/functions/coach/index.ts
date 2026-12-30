import { GatewayError, streamChatCompletion } from "npm:@lovable.dev/ai-gateway@0.4.1";
import type {} from "../_shared/ai-gateway/models.d.ts";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { z } from "npm:zod@3";

/** The one place the coach's prompt version is named. Add a new entry to PROMPTS and change this to switch. */
const COACH_PROMPT_VERSION = "v3";

const PROMPTS: Record<string, string> = {
  v1: "You are a warm, plain-spoken coach for older adults playing gentle brain games. In at most 2 short sentences, praise one specific thing from the data, then suggest one next game and level. Never mention health, memory loss, dementia or improvement in ability. Never invent facts.",
  v2: "You are a warm, plain-spoken coach for older adults playing gentle brain games. In at most 2 short sentences, praise one specific thing from the data, then suggest exactly the game and level given. Never mention health, memory loss, dementia or ability. Never invent facts.",
  v3: "You are a warm, plain-spoken coach for older adults playing gentle brain games. In at most 2 short sentences, kindly acknowledge the round's hints, then suggest exactly the game and level given. Explain only the supplied rule reason, never invent a cause. Never say a perfect round is why a level stays the same. Never mention health, memory loss, dementia or ability. Never invent facts.",
};

const GAMES = ["sudoku", "memory", "maths", "spot"] as const;
const MAX_LEVEL = 5;

// Only these fields are accepted: no names and no free text can reach the model.
const Body = z
  .object({
    game: z.enum(GAMES),
    level: z.number().int().min(1).max(MAX_LEVEL),
    recent: z
      .array(
        z
          .object({
            completed: z.boolean(),
            hints: z.number().int().min(0).max(999),
            mistakes: z.number().int().min(0).max(999),
          })
          .strict(),
      )
      .max(5),
    daysThisWeek: z.number().int().min(0).max(7),
    // Chosen by the app's level rules; the model only puts it into words.
    next: z.object({ game: z.enum(GAMES), level: z.number().int().min(1).max(MAX_LEVEL), reasonCode: z.enum(["no_data", "used_hints", "made_mistakes", "needs_more_good_rounds", "moved_up", "moved_down", "top_level", "unfinished"]) }).strict(),
    reasonSentence: z.enum([
      "This is a comfortable place to start.",
      "You used hints, so another round at this level gives you room to practise.",
      "A few answers took another try, so this level gives you room to practise.",
      "Moving up takes two good rounds in a row, so there is no need to rush.",
      "Two good rounds in a row earned you one step up.",
      "That round took extra help or tries, so a gentler level may feel more comfortable.",
      "You are already at the highest level, so you can enjoy another round here.",
      "You can try this level again whenever you feel ready.",
    ]),
  })
  .strict();

const FORMAT =
  'Reply with JSON only: {"message": string, "reason": one short sentence saying why this game and level suit the player}. ' +
  'The game and level to suggest are in "next". Name that game and "Level" with its number, and name no other game and no other level number. ' +
  'Copy reasonSentence exactly into reason; it is the true reason chosen by the rules, not a suggestion to reinterpret. ' +
  'The last item in recent is the current round and contains its exact hint and mistake counts. If hints is 1, start message exactly with "You used one hint, and that\'s fine." If hints is more than 1, start exactly with "You used N hints, and that\'s fine." replacing N with the digit count. Then suggest the next game and level. Make no other claims about hints, help, perfection or mistake counts. With zero hints, simply acknowledge finishing if completed; do not mention hints. ' +
  "Game names for people: sudoku = Sudoku, memory = Memory Match, maths = Quick Maths, spot = Spot It.";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return json({ error: "Invalid request", fields: parsed.error.flatten().fieldErrors }, 400);

  try {
    const stream = await streamChatCompletion({
      model: "google/gemini-3.8-flash",
      messages: [
        { role: "system", content: PROMPTS[COACH_PROMPT_VERSION] },
        { role: "system", content: FORMAT },
        { role: "user", content: JSON.stringify(parsed.data) },
      ],
      response_format: {
        type: "json_schema",
        json_schema: {
          name: "coach_suggestion",
          strict: true,
          schema: {
            type: "object",
            additionalProperties: false,
            required: ["message", "reason"],
            properties: {
              message: { type: "string" },
              reason: { type: "string" },
            },
          },
        },
      },
    });
    let text = "";
    for await (const event of stream) text += event.choices?.[0]?.delta?.content ?? "";
    // The app checks the words before showing them; here we only make sure it is JSON.
    const suggestion = JSON.parse(text);
    return json({ promptVersion: COACH_PROMPT_VERSION, suggestion });
  } catch (err) {
    if (err instanceof GatewayError) console.error("coach: AI call failed", err.code, err.httpStatus, err.ids);
    else console.error("coach: reply was not usable", err instanceof Error ? err.message : err);
    return json({ error: "Coach unavailable", promptVersion: COACH_PROMPT_VERSION }, 502);
  }
});
