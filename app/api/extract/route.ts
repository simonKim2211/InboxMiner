import { type NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { searchEmails } from "@/lib/gmail"
import { extractDataFromEmails } from "@/lib/gemini"
import { z } from "zod"

const extractSchema = z.object({
  query: z.string().min(1, "Email query is required"),
  fields: z.array(
    z.object({
      name: z.string(),
      description: z.string(),
      type: z.enum(["string", "number", "date", "boolean", "email"]),
      required: z.boolean().optional(),
    }),
  ),
  customInstructions: z.string().optional(),
  maxResults: z.number().min(1).max(100).optional().default(50),
})

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)

    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const { query, fields, customInstructions, maxResults } = extractSchema.parse(body)

    // Search for emails
    const emails = await searchEmails(query, maxResults)

    if (emails.length === 0) {
      return NextResponse.json({
        results: [],
        emailCount: 0,
        message: "No emails found matching the query",
      })
    }

    // Extract data using Gemini
    const extractionResults = await extractDataFromEmails(emails, fields, customInstructions)

    // Combine email metadata with extraction results
    const combinedResults = extractionResults.map((result) => {
      const email = emails.find((e) => e.id === result.emailId)
      return {
        ...result,
        email: email
          ? {
              subject: email.subject,
              from: email.from,
              date: email.date,
              snippet: email.snippet,
            }
          : null,
      }
    })

    return NextResponse.json({
      results: combinedResults,
      emailCount: emails.length,
      successCount: extractionResults.filter((r) => r.confidence > 0.3).length,
      query,
      fields,
    })
  } catch (error) {
    console.error("Extraction error:", error)

    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: "Invalid request data", details: error.errors }, { status: 400 })
    }

    return NextResponse.json({ error: "Failed to extract data from emails" }, { status: 500 })
  }
}
