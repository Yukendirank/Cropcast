import type { PredictionResponse } from "@/lib/gemini-api"

export interface SavedPrediction {
  id: string
  savedAt: string
  cropVariety: string
  soilType: string
  predictedYieldKgPerHectare: number
  confidenceScore: number
  modelUsed: string
  recommendations: string[]
}

const STORAGE_KEY = "cropcast_prediction_history"
const MAX_ENTRIES = 50

export function savePredictionToHistory(
  formData: { cropVariety: string; soilType: string },
  result: PredictionResponse,
) {
  if (typeof window === "undefined") return
  try {
    const entry: SavedPrediction = {
      id: `${Date.now()}`,
      savedAt: new Date().toISOString(),
      cropVariety: formData.cropVariety,
      soilType: formData.soilType,
      predictedYieldKgPerHectare: result.predicted_yield_kg_per_hectare,
      confidenceScore: result.confidence_score,
      modelUsed: result.model_used,
      recommendations: result.recommendations ?? [],
    }
    const existing = loadPredictionHistory()
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify([entry, ...existing].slice(0, MAX_ENTRIES)),
    )
  } catch {
    // History is a convenience feature; never break a prediction over it.
  }
}

export function loadPredictionHistory(): SavedPrediction[] {
  if (typeof window === "undefined") return []
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export function clearPredictionHistory() {
  if (typeof window === "undefined") return
  localStorage.removeItem(STORAGE_KEY)
}
