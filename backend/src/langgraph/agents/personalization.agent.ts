import { ChatOpenAI } from "@langchain/openai";
import { z } from "zod";

const ExtractionSchema = z.object({
  intent: z.enum(["extraction", "conversation"]).describe(
    "Classify the user's latest message intent. " +
    "'extraction' = the user is providing trip details (destination, dates, budget, etc.) or answering your onboarding questions. " +
    "'conversation' = the user is asking a general travel question, requesting suggestions, seeking advice, or chatting casually."
  ),
  extractedData: z.object({
    source: z.string().nullable().describe("Origin city. Return null if unknown or if intent is 'conversation'."),
    destination: z.string().nullable().describe("Destination city. Return null if unknown or if intent is 'conversation'."),
    start_date: z.string().nullable().describe("Start date (YYYY-MM-DD). Return null if unknown or if intent is 'conversation'."),
    endDate: z.string().nullable().describe("End date (YYYY-MM-DD). Return null if unknown or if intent is 'conversation'."),
    travelerCount: z.number().nullable().describe("Number of travelers. Return null if unknown or if intent is 'conversation'."),
    totalBudget: z.number().nullable().describe("Total budget. Return null if unknown or if intent is 'conversation'."),
    travelStyle: z.string().nullable().describe("Travel style preference. Return null if unknown or if intent is 'conversation'."),
  }),
  isComplete: z.boolean().describe(
    "True ONLY IF source, destination, start_date, travelers, and totalBudget are ALL populated (not null). " +
    "Always false when intent is 'conversation'."
  ),
  nextQuestion: z.string().describe(
    "Your response to the user. This must be a rich, helpful, conversational reply. " +
    "If intent is 'conversation': Answer the user's travel question thoroughly — suggest places, compare destinations, " +
    "share travel tips, recommend seasons, etc. Be enthusiastic and knowledgeable like a world-class travel expert. " +
    "Use emojis sparingly for warmth. After answering, gently nudge them toward planning if appropriate. " +
    "If intent is 'extraction' and isComplete is false: Acknowledge what they shared, then ask a friendly question for the next missing field. " +
    "If intent is 'extraction' and isComplete is true: Say something exciting like 'Perfect! I have everything I need. Let me craft your personalized itinerary now! 🎒✨'"
  )
});

export const personalizationAgent = new ChatOpenAI({
  modelName: "gpt-4o-mini", // Fast and cheap for real-time chat
  temperature: 0.5, // Slightly higher for more creative conversational responses
}).withStructuredOutput(ExtractionSchema);