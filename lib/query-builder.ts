// Helper functions to build Gmail search queries from natural language
export function buildGmailQuery(naturalLanguage: string): string {
  let query = naturalLanguage.toLowerCase().trim()

  // Common patterns and their Gmail query equivalents - ordered by specificity
  const patterns = [
    // Specific attachment types first (more specific patterns should come first)
    { pattern: /with pdf attachments?/g, replacement: "has:attachment filename:pdf" },
    { pattern: /pdf attachments?/g, replacement: "has:attachment filename:pdf" },
    { pattern: /with excel attachments?/g, replacement: "has:attachment filename:xlsx OR filename:xls" },
    { pattern: /excel attachments?/g, replacement: "has:attachment filename:xlsx OR filename:xls" },
    { pattern: /with word attachments?/g, replacement: "has:attachment filename:docx OR filename:doc" },
    { pattern: /word attachments?/g, replacement: "has:attachment filename:docx OR filename:doc" },

    // General attachment patterns
    { pattern: /emails?\s+with\s+attachments?/g, replacement: "has:attachment" },
    { pattern: /with\s+attachments?/g, replacement: "has:attachment" },
    { pattern: /has\s+attachments?/g, replacement: "has:attachment" },

    // Date patterns
    { pattern: /last\s+(\d+)\s+days?/g, replacement: "newer_than:$1d" },
    { pattern: /past\s+(\d+)\s+days?/g, replacement: "newer_than:$1d" },
    { pattern: /last\s+week/g, replacement: "newer_than:7d" },
    { pattern: /last\s+month/g, replacement: "newer_than:30d" },
    { pattern: /this\s+year/g, replacement: "newer_than:365d" },

    // Sender patterns
    { pattern: /from\s+([^\s]+@[^\s]+)/g, replacement: "from:$1" },
    { pattern: /emails?\s+from\s+([^\s]+)/g, replacement: "from:$1" },

    // Subject patterns
    { pattern: /subject\s+contains?\s+"([^"]+)"/g, replacement: 'subject:"$1"' },
    { pattern: /subject:?\s+"([^"]+)"/g, replacement: 'subject:"$1"' },

    // Status patterns
    { pattern: /unread/g, replacement: "is:unread" },
    { pattern: /important/g, replacement: "is:important" },
  ]

  // Apply pattern replacements
  for (const { pattern, replacement } of patterns) {
    query = query.replace(pattern, replacement)
  }

  // Clean up extra whitespace
  query = query.replace(/\s+/g, " ").trim()

  // Remove common stop words but keep Gmail operators
  const stopWords = ['emails', 'email', 'messages', 'message', 'find', 'search', 'get', 'show', 'list', 'the', 'and', 'or', 'with']
  const words = query.split(' ')
  const filteredWords = words.filter(word => {
    const trimmedWord = word.trim()
    // Keep Gmail operators, meaningful terms, and non-stop words
    return trimmedWord.includes(':') || 
           trimmedWord === 'OR' || 
           trimmedWord === 'AND' ||
           !stopWords.includes(trimmedWord.toLowerCase())
  })

  query = filteredWords.join(' ').trim()

  // If the query is empty after filtering, return a basic attachment search
  if (!query || query.length === 0) {
    return 'has:attachment'
  }

  return query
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
    "emails with attachments from last 5 days",
    "Excel attachments from last month",
    "Word documents with attachments",
  ]
}