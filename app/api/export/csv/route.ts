import { type NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { z } from "zod"

const exportSchema = z.object({
  results: z.array(
    z.object({
      emailId: z.string(),
      extractedData: z.record(z.any()),
      confidence: z.number(),
      errors: z.array(z.string()).optional(),
      email: z
        .object({
          subject: z.string(),
          from: z.string(),
          date: z.string(),
          snippet: z.string(),
        })
        .optional(),
    }),
  ),
  fields: z.array(
    z.object({
      name: z.string(),
      description: z.string(),
      type: z.enum(["string", "number", "date", "boolean", "email"]),
      required: z.boolean().optional(),
    }),
  ),
  includeMetadata: z.boolean().optional().default(true),
  includeConfidence: z.boolean().optional().default(true),
  filename: z.string().optional(),
})

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)

    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const { results, fields, includeMetadata, includeConfidence, filename } = exportSchema.parse(body)

    // Build CSV headers
    const headers: string[] = []

    if (includeMetadata) {
      headers.push("Email Subject", "From", "Date", "Snippet")
    }

    if (includeConfidence) {
      headers.push("Confidence Score")
    }

    // Add field headers
    headers.push(...fields.map((field) => field.name))

    if (includeMetadata) {
      headers.push("Errors")
    }

    // Build CSV rows
    const rows = results.map((result) => {
      const row: string[] = []

      if (includeMetadata) {
        row.push(
          result.email?.subject || "",
          result.email?.from || "",
          result.email?.date || "",
          result.email?.snippet || "",
        )
      }

      if (includeConfidence) {
        row.push(result.confidence.toFixed(3))
      }

      // Add extracted data
      fields.forEach((field) => {
        const value = result.extractedData[field.name]
        if (value === null || value === undefined) {
          row.push("")
        } else if (field.type === "date" && value) {
          try {
            row.push(new Date(value).toISOString().split("T")[0])
          } catch {
            row.push(String(value))
          }
        } else {
          row.push(String(value))
        }
      })

      if (includeMetadata) {
        row.push(result.errors?.join("; ") || "")
      }

      return row
    })

    // Generate CSV content
    const csvContent = [headers, ...rows]
      .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","))
      .join("\n")

    // Generate filename
    const timestamp = new Date().toISOString().split("T")[0]
    const csvFilename = filename || `gmail-extraction-${timestamp}.csv`

    return new NextResponse(csvContent, {
      headers: {
        "Content-Type": "text/csv",
        "Content-Disposition": `attachment; filename="${csvFilename}"`,
      },
    })
  } catch (error) {
    console.error("CSV export error:", error)

    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: "Invalid request data", details: error.errors }, { status: 400 })
    }

    return NextResponse.json({ error: "Failed to export CSV" }, { status: 500 })
  }
}
