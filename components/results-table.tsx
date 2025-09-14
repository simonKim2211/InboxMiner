"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Eye } from "lucide-react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { ExportDialog } from "./export-dialog"

interface ExtractionField {
  name: string
  description: string
  type: "string" | "number" | "date" | "boolean" | "email"
  required?: boolean
}

interface ExtractionResult {
  emailId: string
  extractedData: Record<string, any>
  confidence: number
  errors?: string[]
  email?: {
    subject: string
    from: string
    date: string
    snippet: string
  }
}

interface ResultsTableProps {
  results: ExtractionResult[]
  fields: ExtractionField[]
}

export function ResultsTable({ results, fields }: ResultsTableProps) {
  const [selectedEmail, setSelectedEmail] = useState<ExtractionResult | null>(null)

  const getConfidenceBadge = (confidence: number) => {
    if (confidence >= 0.8) return <Badge className="bg-green-500">High</Badge>
    if (confidence >= 0.5) return <Badge className="bg-yellow-500">Medium</Badge>
    return <Badge variant="destructive">Low</Badge>
  }

  const formatValue = (value: any, type: string) => {
    if (value === null || value === undefined) return "-"
    if (type === "date" && value) {
      try {
        return new Date(value).toLocaleDateString()
      } catch {
        return value
      }
    }
    return String(value)
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <p className="text-sm text-muted-foreground">
          {results.length} results • {results.filter((r) => r.confidence >= 0.5).length} high confidence
        </p>
        <ExportDialog results={results} fields={fields} />
      </div>

      <div className="border rounded-lg overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Email</TableHead>
              <TableHead>Confidence</TableHead>
              {fields.map((field) => (
                <TableHead key={field.name}>{field.name}</TableHead>
              ))}
              <TableHead>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {results.map((result) => (
              <TableRow key={result.emailId}>
                <TableCell>
                  <div className="max-w-xs">
                    <p className="font-medium truncate">{result.email?.subject || "No subject"}</p>
                    <p className="text-sm text-muted-foreground truncate">{result.email?.from}</p>
                  </div>
                </TableCell>
                <TableCell>{getConfidenceBadge(result.confidence)}</TableCell>
                {fields.map((field) => (
                  <TableCell key={field.name}>{formatValue(result.extractedData[field.name], field.type)}</TableCell>
                ))}
                <TableCell>
                  <Dialog>
                    <DialogTrigger asChild>
                      <Button variant="outline" size="sm" onClick={() => setSelectedEmail(result)}>
                        <Eye className="h-4 w-4" />
                      </Button>
                    </DialogTrigger>
                    <DialogContent className="max-w-2xl">
                      <DialogHeader>
                        <DialogTitle>{result.email?.subject}</DialogTitle>
                        <DialogDescription>
                          From: {result.email?.from} • {result.email?.date}
                        </DialogDescription>
                      </DialogHeader>
                      <div className="space-y-4">
                        <div>
                          <h4 className="font-medium mb-2">Email Preview</h4>
                          <p className="text-sm text-muted-foreground bg-muted p-3 rounded">{result.email?.snippet}</p>
                        </div>
                        <div>
                          <h4 className="font-medium mb-2">Extracted Data</h4>
                          <div className="grid grid-cols-2 gap-2 text-sm">
                            {fields.map((field) => (
                              <div key={field.name}>
                                <span className="font-medium">{field.name}:</span>{" "}
                                {formatValue(result.extractedData[field.name], field.type)}
                              </div>
                            ))}
                          </div>
                        </div>
                        {result.errors && (
                          <div>
                            <h4 className="font-medium mb-2 text-destructive">Errors</h4>
                            <ul className="text-sm text-destructive">
                              {result.errors.map((error, i) => (
                                <li key={i}>• {error}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    </DialogContent>
                  </Dialog>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
