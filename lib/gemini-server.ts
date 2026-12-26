import { NextResponse } from "next/server"

export function getGeminiApiKey(): string | undefined {
  return process.env.GOOGLE_GEMINI_API_KEY || process.env.GEMINI_API_KEY
}

export function geminiUnavailableResponse(error: unknown, feature: string) {
  // Log the real provider error on the server only. Raw Gemini errors can
  // expose project/permission details and are not useful to farmers.
  console.error(`${feature} error:`, error)
  return NextResponse.json(
    {
      error:
        "The AI service is temporarily unavailable. Please try again later. If this continues, the site owner needs to check the Gemini API key configuration.",
    },
    { status: 503 },
  )
}
