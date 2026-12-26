"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { auth } from "@/lib/auth"
import {
  clearPredictionHistory,
  loadPredictionHistory,
  type SavedPrediction,
} from "@/lib/prediction-history"

export default function HistoryPage() {
  const router = useRouter()
  const [entries, setEntries] = useState<SavedPrediction[]>([])
  const [ready, setReady] = useState(false)

  useEffect(() => {
    if (!auth.isAuthenticated()) {
      router.replace("/signin")
      return
    }
    setEntries(loadPredictionHistory())
    setReady(true)
  }, [router])

  if (!ready) {
    return (
      <div className="container mx-auto px-4 py-16 text-center text-muted-foreground">
        Loading your prediction history…
      </div>
    )
  }

  return (
    <div className="container mx-auto max-w-4xl px-4 py-10 space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-[#0A4D3C]">Prediction History</h1>
          <p className="text-muted-foreground">
            Your saved yield predictions on this device.
          </p>
        </div>
        {entries.length > 0 && (
          <Button
            variant="outline"
            onClick={() => {
              clearPredictionHistory()
              setEntries([])
            }}
          >
            Clear history
          </Button>
        )}
      </div>

      {entries.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center space-y-4">
            <p className="text-muted-foreground">
              No saved predictions yet. Run a yield prediction and it will appear here.
            </p>
            <Button asChild className="bg-[#0A4D3C] hover:bg-[#083D2F]">
              <Link href="/predict">Predict yield</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        entries.map((entry) => (
          <Card key={entry.id}>
            <CardHeader>
              <CardTitle className="flex flex-wrap items-baseline justify-between gap-2">
                <span>{entry.cropVariety || "Crop prediction"}</span>
                <span className="text-sm font-normal text-muted-foreground">
                  {new Date(entry.savedAt).toLocaleString()}
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <p className="text-2xl font-bold">
                {Math.round(entry.predictedYieldKgPerHectare).toLocaleString()} kg/ha
                <span className="ml-3 text-base font-normal text-muted-foreground">
                  {Math.round(entry.confidenceScore * 100)}% confidence
                </span>
              </p>
              <p className="text-sm text-muted-foreground">
                Soil: {entry.soilType || "—"} · Model: {entry.modelUsed}
              </p>
              {entry.recommendations.length > 0 && (
                <ul className="list-disc pl-5 text-sm space-y-1">
                  {entry.recommendations.map((tip, i) => (
                    <li key={i}>{tip}</li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        ))
      )}
    </div>
  )
}
