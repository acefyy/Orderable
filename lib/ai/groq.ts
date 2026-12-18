import Groq from "groq-sdk";
import { env } from "@/lib/env";
import { aiExtractionJsonSchema, aiExtractionSchema, type AiExtraction } from "@/lib/ai/schema";

export async function extractOrderFromMessages(
  messages: Array<{ role: "user" | "assistant"; content: string }>,
): Promise<AiExtraction> {
  if (!env.GROQ_API_KEY) {
    throw new Error("GROQ_API_KEY is not configured");
  }

  const instructions = env.GROQ_EXTRACTION_INSTRUCTIONS;
  if (!instructions) throw new Error("GROQ_EXTRACTION_INSTRUCTIONS is not configured");

  const client = new Groq({ apiKey: env.GROQ_API_KEY });
  const completion = await client.chat.completions.create({
    model: env.GROQ_MODEL,
    temperature: 0,
    messages: [{ role: "system", content: instructions }, ...messages],
    response_format: {
      type: "json_schema",
      json_schema: { name: "orderable_extraction", strict: true, schema: aiExtractionJsonSchema },
    },
  });
  const content = completion.choices[0]?.message?.content;
  if (!content) throw new Error("Groq returned an empty response");
  return aiExtractionSchema.parse(JSON.parse(content));
}
