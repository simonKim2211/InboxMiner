export function sanitizeCSVValue(value: any): string {
  if (value === null || value === undefined) return ""

  const stringValue = String(value)

  // Escape quotes by doubling them
  const escaped = stringValue.replace(/"/g, '""')

  // Wrap in quotes if contains comma, newline, or quote
  if (escaped.includes(",") || escaped.includes("\n") || escaped.includes('"')) {
    return `"${escaped}"`
  }

  return escaped
}

export function formatCSVDate(dateValue: any): string {
  if (!dateValue) return ""

  try {
    const date = new Date(dateValue)
    if (isNaN(date.getTime())) return String(dateValue)
    return date.toISOString().split("T")[0] // YYYY-MM-DD format
  } catch {
    return String(dateValue)
  }
}

export function generateCSVFilename(prefix = "gmail-extraction"): string {
  const timestamp = new Date().toISOString().split("T")[0]
  return `${prefix}-${timestamp}.csv`
}
