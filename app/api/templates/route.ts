import { NextResponse } from "next/server"
import { getCommonExtractionTemplates } from "@/lib/gemini"

export async function GET() {
  try {
    const templates = getCommonExtractionTemplates()

    return NextResponse.json({
      templates,
      templateNames: Object.keys(templates),
    })
  } catch (error) {
    console.error("Error fetching templates:", error)
    return NextResponse.json({ error: "Failed to fetch templates" }, { status: 500 })
  }
}
