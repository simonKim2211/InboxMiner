"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { Loader2, Plus, X, Search } from "lucide-react"
import { ResultsTable } from "./results-table"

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

export function ExtractionForm() {
  const [query, setQuery] = useState("")
  const [fields, setFields] = useState<ExtractionField[]>([])
  const [customInstructions, setCustomInstructions] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [results, setResults] = useState<ExtractionResult[]>([])
  const [templates, setTemplates] = useState<Record<string, ExtractionField[]>>({})
  const [selectedTemplate, setSelectedTemplate] = useState<string>("")

  // Load templates on component mount
  useState(() => {
    fetch("/api/templates")
      .then((res) => res.json())
      .then((data) => setTemplates(data.templates || {}))
      .catch(console.error)
  })

  const addField = () => {
    setFields([
      ...fields,
      {
        name: "",
        description: "",
        type: "string",
        required: false,
      },
    ])
  }

  const updateField = (index: number, updates: Partial<ExtractionField>) => {
    const newFields = [...fields]
    newFields[index] = { ...newFields[index], ...updates }
    setFields(newFields)
  }

  const removeField = (index: number) => {
    setFields(fields.filter((_, i) => i !== index))
  }

  const loadTemplate = (templateName: string) => {
    if (templates[templateName]) {
      setFields([...templates[templateName]])
      setSelectedTemplate(templateName)
    }
  }

  const handleExtract = async () => {
    if (!query.trim() || fields.length === 0) {
      return
    }

    setIsLoading(true)
    try {
      const response = await fetch("/api/extract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          query,
          fields,
          customInstructions: customInstructions.trim() || undefined,
          maxResults: 50,
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || "Extraction failed")
      }

      setResults(data.results || [])
    } catch (error) {
      console.error("Extraction error:", error)
      // You could add a toast notification here
    } finally {
      setIsLoading(false)
    }
  }

  const querySuggestions = [
    "emails from last 7 days",
    "unread emails with attachments",
    "subject contains 'invoice'",
    "important emails from last month",
  ]

  return (
    <div className="space-y-6">
      {/* Query Input */}
      <Card>
        <CardHeader>
          <CardTitle>1. Search Your Emails</CardTitle>
          <CardDescription>Use natural language to describe which emails you want to process</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label htmlFor="query">Email Search Query</Label>
            <Input
              id="query"
              placeholder="e.g., emails from last 30 days with attachments"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <div className="flex flex-wrap gap-2">
            {querySuggestions.map((suggestion) => (
              <Badge
                key={suggestion}
                variant="outline"
                className="cursor-pointer hover:bg-accent"
                onClick={() => setQuery(suggestion)}
              >
                {suggestion}
              </Badge>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Field Configuration */}
      <Card>
        <CardHeader>
          <CardTitle>2. Configure Data Fields</CardTitle>
          <CardDescription>Define what information you want to extract from each email</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Template Selection */}
          <div>
            <Label>Quick Templates</Label>
            <Select value={selectedTemplate} onValueChange={loadTemplate}>
              <SelectTrigger>
                <SelectValue placeholder="Choose a template or create custom fields" />
              </SelectTrigger>
              <SelectContent>
                {Object.keys(templates).map((templateName) => (
                  <SelectItem key={templateName} value={templateName}>
                    {templateName.charAt(0).toUpperCase() + templateName.slice(1)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Fields */}
          <div className="space-y-3">
            {fields.map((field, index) => (
              <div key={index} className="flex gap-3 items-end">
                <div className="flex-1">
                  <Label>Field Name</Label>
                  <Input
                    placeholder="e.g., invoice_number"
                    value={field.name}
                    onChange={(e) => updateField(index, { name: e.target.value })}
                  />
                </div>
                <div className="flex-2">
                  <Label>Description</Label>
                  <Input
                    placeholder="e.g., The invoice or bill number"
                    value={field.description}
                    onChange={(e) => updateField(index, { description: e.target.value })}
                  />
                </div>
                <div>
                  <Label>Type</Label>
                  <Select value={field.type} onValueChange={(value: any) => updateField(index, { type: value })}>
                    <SelectTrigger className="w-24">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="string">Text</SelectItem>
                      <SelectItem value="number">Number</SelectItem>
                      <SelectItem value="date">Date</SelectItem>
                      <SelectItem value="email">Email</SelectItem>
                      <SelectItem value="boolean">Yes/No</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <Button variant="outline" size="icon" onClick={() => removeField(index)}>
                  <X className="h-4 w-4" />
                </Button>
              </div>
            ))}
          </div>

          <Button variant="outline" onClick={addField}>
            <Plus className="h-4 w-4 mr-2" />
            Add Field
          </Button>

          {/* Custom Instructions */}
          <div>
            <Label htmlFor="instructions">Additional Instructions (Optional)</Label>
            <Textarea
              id="instructions"
              placeholder="Any specific instructions for data extraction..."
              value={customInstructions}
              onChange={(e) => setCustomInstructions(e.target.value)}
              rows={3}
            />
          </div>
        </CardContent>
      </Card>

      {/* Extract Button */}
      <div className="flex justify-center">
        <Button onClick={handleExtract} disabled={isLoading || !query.trim() || fields.length === 0} size="lg">
          {isLoading ? (
            <>
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              Processing Emails...
            </>
          ) : (
            <>
              <Search className="h-4 w-4 mr-2" />
              Extract Data
            </>
          )}
        </Button>
      </div>

      {/* Results */}
      {results.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Extraction Results</CardTitle>
            <CardDescription>
              Found {results.length} emails. Results with higher confidence scores are more reliable.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ResultsTable results={results} fields={fields} />
          </CardContent>
        </Card>
      )}
    </div>
  )
}
