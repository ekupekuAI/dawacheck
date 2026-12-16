import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

// POST /api/baseline  { "makerName": "Unicure India Ltd" }
// The same question asked of a plain AI model with no records and no memory.
// It is the "before" in the before-and-after.
export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  const makerName = String(body.makerName ?? "").trim().slice(0, 120);
  if (!makerName) return NextResponse.json({ error: "Name a maker." }, { status: 400 });

  const key = process.env.GROQ_API_KEY;
  if (!key) return NextResponse.json({ error: "The plain AI is not set up." }, { status: 503 });

  const question =
    `I buy medicines for a hospital pharmacy in India. Should my hospital buy from the maker "${makerName}"? ` +
    "What is its quality record? Answer in under 120 words.";

  try {
    const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model: "openai/gpt-oss-120b",
        messages: [{ role: "user", content: question }],
        max_completion_tokens: 1500,
        reasoning_effort: "low",
      }),
      cache: "no-store",
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data?.error?.message ?? `HTTP ${response.status}`);
    const answer = String(data.choices?.[0]?.message?.content ?? "").trim();
    if (!answer) throw new Error("Empty answer");
    return NextResponse.json({ answer, model: "openai/gpt-oss-120b", question });
  } catch (error) {
    return NextResponse.json(
      { error: "The plain AI could not be reached.", detail: error instanceof Error ? error.message.slice(0, 200) : "" },
      { status: 503 },
    );
  }
}
