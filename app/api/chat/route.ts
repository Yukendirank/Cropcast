import { NextResponse } from "next/server"
import { GoogleGenAI } from "@google/genai"
import { getGeminiApiKey, geminiUnavailableResponse } from "@/lib/gemini-server"

interface ChatMessage {
  role: 'user' | 'assistant' | string
  content: string
}

export async function POST(req: Request) {
  const apiKey = getGeminiApiKey()
  if (!apiKey) {
    return geminiUnavailableResponse(new Error("Missing GOOGLE_GEMINI_API_KEY"), "Chatbot")
  }

  const ai = new GoogleGenAI({ apiKey })

  try {
    const body = await req.json()
    const messages: ChatMessage[] = Array.isArray(body.messages) ? body.messages : []

    if (!messages.length) {
      return NextResponse.json({ error: "Chat history is required" }, { status: 400 })
    }

    const conversation = messages
      .map((message) => {
        const role = message.role === 'assistant' ? 'Assistant' : 'User'
        return `${role}: ${message.content}`
      })
      .join('\n\n')

    const prompt = `You are CropCast, a friendly agriculture expert for farmers.
Help users with practical guidance on crops, soil, fertilizer, weather, pests, irrigation, and farm management. Answer clearly and avoid unnecessary marketing.

${conversation}

Assistant:`

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash-lite",
      contents: prompt,
    })

    const reply = response.text?.trim() ?? ""
    if (!reply) {
      throw new Error("Empty response from Gemini")
    }

    return NextResponse.json({ reply })
  } catch (error) {
    return geminiUnavailableResponse(error, "Chatbot")
  }
}
