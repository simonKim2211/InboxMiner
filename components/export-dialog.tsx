"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Download, Loader2 } from "lucide-react"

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

interface ExportDialogProps {
  results: ExtractionResult[]
  fields: ExtractionField[]
}

export function ExportDialog({ results, fields }: ExportDialogProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [isExporting, setIsExporting] = useState(false)
  const [includeMetadata, setIncludeMetadata] = useState(true)
  const [includeConfidence, setIncludeConfidence] = useState(true)
  const [filename, setFilename] = useState("")

  const handleExport = async () => {
    setIsExporting(true)
    try {
      const response = await fetch("/api/export/csv", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          results,
          fields,
          includeMetadata,
          includeConfidence,
          filename: filename.trim() || undefined,
        }),
      })

      if (!response.ok) {
        throw new Error("Export failed")
      }

      // Download the file
      const blob = await response.blob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url
      a.download = filename.trim() || `gmail-extraction-${new Date().toISOString().split("T")[0]}.csv`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)

      setIsOpen(false)
    } catch (error) {
      console.error("Export error:", error)
      // You could add a toast notification here
    } finally {
      setIsExporting(false)
    }
  }

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button size="sm">
          <Download className="h-4 w-4 mr-2" />
          Export CSV
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Export to CSV</DialogTitle>
          <DialogDescription>Configure your CSV export options</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div>
            <Label htmlFor="filename">Filename (optional)</Label>
            <Input
              id="filename"
              placeholder="gmail-extraction-2024-01-15.csv"
              value={filename}
              onChange={(e) => setFilename(e.target.value)}
            />
          </div>

          <div className="space-y-3">
            <Label>Include in Export</Label>
            <div className="space-y-2">
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="metadata"
                  checked={includeMetadata}
                  onCheckedChange={(checked) => setIncludeMetadata(checked as boolean)}
                />
                <Label htmlFor="metadata" className="text-sm">
                  Email metadata (subject, from, date, snippet)
                </Label>
              </div>
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="confidence"
                  checked={includeConfidence}
                  onCheckedChange={(checked) => setIncludeConfidence(checked as boolean)}
                />
                <Label htmlFor="confidence" className="text-sm">
                  Confidence scores
                </Label>
              </div>
            </div>
          </div>

          <div className="text-sm text-muted-foreground">
            <p>
              <strong>Preview:</strong> Your CSV will include {results.length} rows with the following columns:
            </p>
            <ul className="list-disc list-inside mt-1 space-y-1">
              {includeMetadata && <li>Email metadata (4 columns)</li>}
              {includeConfidence && <li>Confidence score (1 column)</li>}
              <li>Extracted data ({fields.length} columns)</li>
            </ul>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => setIsOpen(false)}>
            Cancel
          </Button>
          <Button onClick={handleExport} disabled={isExporting}>
            {isExporting ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Exporting...
              </>
            ) : (
              <>
                <Download className="h-4 w-4 mr-2" />
                Export CSV
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
