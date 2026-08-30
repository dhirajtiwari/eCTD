/**
 * OpenAI / LangChain configuration (server-side only).
 * Cheapest default model: gpt-4o-mini
 */
import { ChatOpenAI } from "@langchain/openai";

export function getOpenAIApiKey(): string {
  const key = process.env.OPENAI_API_KEY?.trim();
  if (!key) {
    throw new Error(
      "OPENAI_API_KEY is not set. Add it to .env.local (see .env.example)."
    );
  }
  return key;
}

export function getDraftModelName(): string {
  return process.env.OPENAI_MODEL?.trim() || "gpt-4o-mini";
}

export function getCriticModelName(): string {
  return process.env.OPENAI_CRITIC_MODEL?.trim() || getDraftModelName();
}

export function createChatModel(opts?: {
  model?: string;
  temperature?: number;
  maxTokens?: number;
}): ChatOpenAI {
  return new ChatOpenAI({
    apiKey: getOpenAIApiKey(),
    model: opts?.model ?? getDraftModelName(),
    temperature: opts?.temperature ?? 0.2,
    maxTokens: opts?.maxTokens ?? 6000,
  });
}

export function llmEnabled(): boolean {
  return Boolean(process.env.OPENAI_API_KEY?.trim());
}
