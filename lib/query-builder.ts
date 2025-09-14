// Helper functions to build Gmail search queries from natural language
export function buildGmailQuery(naturalLanguage: string): string {
  const query = naturalLanguage.toLowerCase()

  // Common patterns and their Gmail query equivalents
  const patterns = [
    // Date patterns
    { pattern: /last (\d+) days?/g, replacement: "newer_than:$1d" },
    { pattern: /past (\d+) days?/g, replacement: "newer_than:$1d" },
    { pattern: /last week/g, replacement: "newer_than:7d" },
    { pattern: /last month/g, replacement: "newer_than:30d" },
    { pattern: /this year/g, replacement: "newer_than:365d" },

    // Sender patterns
    { pattern: /from ([^\s]+@[^\s]+)/g, replacement: "from:$1" },
    { pattern: /emails from ([^\s]+)/g, replacement: "from:$1" },

    // Subject patterns
    { pattern: /subject contains? "([^"]+)"/g, replacement: 'subject:"$1"' },
    { pattern: /subject:? "([^"]+)"/g, replacement: 'subject:"$1"' },

    // Has attachment
    { pattern: /with attachments?/g, replacement: "has:attachment" },
    { pattern: /has attachments?/g, replacement: "has:attachment" },

    // Unread
    { pattern: /unread/g, replacement: "is:unread" },

    // Important
    { pattern: /important/g, replacement: "is:important" },
  ]

  let gmailQuery = query

  // Apply pattern replacements
  for (const { pattern, replacement } of patterns) {
    gmailQuery = gmailQuery.replace(pattern, replacement)
  }

  // Clean up the query
  gmailQuery = gmailQuery.replace(/\s+/g, " ").trim()

  // If no specific Gmail operators were added, treat as a general search
  if (!gmailQuery.includes(":") && !gmailQuery.includes("has:")) {
    return `"${naturalLanguage}"`
  }

  return gmailQuery
}

export function getQuerySuggestions(): string[] {
  return [
    "emails from last 7 days",
    "unread emails with attachments",
    "emails from support@company.com",
    "subject contains 'invoice'",
    "important emails from last month",
    "emails with PDF attachments",
    "newsletters from last week",
    "meeting invites from this month",
  ]
}
