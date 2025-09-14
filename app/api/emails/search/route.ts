import { type NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { searchEmails } from "@/lib/gmail"
import { z } from "zod"

const searchSchema = z.object({
  query: z.string().min(1, "Query is required"),
  maxResults: z.number().min(1).max(100).optional().default(50),
})

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)

    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const { query, maxResults } = searchSchema.parse(body)

    const emails = await searchEmails(query, maxResults)

    return NextResponse.json({
      emails,
      count: emails.length,
      query,
    })
  } catch (error) {
    console.error("Email search error:", error)

    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: "Invalid request data", details: error.errors }, { status: 400 })
    }

    return NextResponse.json({ error: "Failed to search emails" }, { status: 500 })
  }
}
