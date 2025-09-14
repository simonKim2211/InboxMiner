import { GoogleGenerativeAI } from "@google/generative-ai"
import type { EmailData } from "./gmail"

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!)

export interface ExtractionField {
  name: string
  description: string
  type: "string" | "number" | "date" | "boolean" | "email"
  required?: boolean
}

export interface ExtractionResult {
  emailId: string
  extractedData: Record<string, any>
  confidence: number
  errors?: string[]
}

function levenshtein(a: string, b: string): number {
  const matrix = Array.from({ length: a.length + 1 }, () =>
    Array(b.length + 1).fill(0)
  );
  for (let i = 0; i <= a.length; i++) matrix[i][0] = i;
  for (let j = 0; j <= b.length; j++) matrix[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      matrix[i][j] = Math.min(
        matrix[i - 1][j] + 1,
        matrix[i][j - 1] + 1,
        matrix[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)
      );
    }
  }
  return matrix[a.length][b.length];
}

function fuzzyMatchField(requested: string, extracted: string): boolean {
  // Case-insensitive substring match or Levenshtein distance <= 3
  const a = requested.toLowerCase();
  const b = extracted.toLowerCase();
  return (
    a === b ||
    a.includes(b) ||
    b.includes(a) ||
    levenshtein(a, b) <= 3
  );
}

function mapExtractedFields(requestedFields: ExtractionField[], extractedData: Record<string, any>): Record<string, any> {
  const mapped: Record<string, any> = {};
  for (const field of requestedFields) {
    if (field.type === "date") {
      // Strict match for dates
      if (extractedData[field.name] && /^\d{4}-\d{2}-\d{2}$/.test(extractedData[field.name])) {
        mapped[field.name] = extractedData[field.name];
      } else {
        mapped[field.name] = null;
      }
    } else {
      // Flexible match for other fields
      const match = Object.keys(extractedData).find(
        key => fuzzyMatchField(field.name, key)
      );
      mapped[field.name] = match ? extractedData[match] : null;
    }
  }
  return mapped;
}

export async function extractDataFromEmails(
  emails: EmailData[],
  fields: ExtractionField[],
  customInstructions?: string,
): Promise<ExtractionResult[]> {
  const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });

  const results: ExtractionResult[] = [];

  const fieldDescriptions = fields
    .map((field) => `- ${field.name} (${field.type}${field.required ? ", required" : ""}): ${field.description}`)
    .join("\n");

  // Enhanced system prompt with specific instructions for reference numbers and structured data
  const systemPrompt = `You are an expert data extraction assistant specializing in finding reference numbers, transaction IDs, and structured data from emails. Extract the following information from emails and return it as valid JSON.

Fields to extract:
${fieldDescriptions}

${customInstructions ? `Additional instructions: ${customInstructions}` : ""}

CRITICAL EXTRACTION RULES:
1. Reference numbers, transaction IDs, confirmation codes, and similar identifiers are EXTREMELY important
2. Look for patterns like: Reference #, Transaction ID, Confirmation Code, Transfer ID, etc.
3. Reference numbers can be alphanumeric (e.g., "REF123456", "TXN-ABC-789", "CONF2024001")
4. Check ALL parts of the email content, including structured data sections
5. For e-transfers specifically, look for Interac reference numbers, transfer confirmations, and transaction details
6. Amounts should be extracted as numbers without currency symbols
7. Dates should be in ISO 8601 format (YYYY-MM-DD)
8. Be thorough - scan the entire email content for the requested information

JSON Response Rules:
1. Return only valid JSON with the extracted data
2. Do not include any additional text, formatting, or code blocks
3. Use null for missing values
4. For dates, use ISO 8601 format (YYYY-MM-DD)
5. For numbers, return actual numeric values, not strings
6. If you find multiple possible reference numbers, use the most specific/complete one

Response format:
{
  "data": {
    "field1": "value1",
    "field2": "value2",
    ...
  },
  "confidence": 0.95,
  "notes": "Any relevant notes about the extraction"
}`;

  for (const email of emails) {
    try {
      const emailContent = `
Subject: ${email.subject}
From: ${email.from}
To: ${email.to}
Date: ${email.date}

Full Email Content:
${email.body || email.snippet}
      `.trim();

      const prompt = `${systemPrompt}\n\nEmail to process:\n${emailContent}`;

      const result = await model.generateContent(prompt);
      const response = await result.response;
      const text = response.text();

      try {
        // Sanitize and parse the JSON response
        const sanitizedText = text.replace(/```json|```/g, "").trim();
        const parsed = JSON.parse(sanitizedText);

        const mappedData = mapExtractedFields(fields, parsed.data || {});
        results.push({
          emailId: email.id,
          extractedData: mappedData,
          confidence: parsed.confidence || 0.5,
          errors: parsed.notes ? [parsed.notes] : undefined,
        });
      } catch (parseError) {
        console.error(`Failed to parse Gemini response for email ${email.id}:`, parseError, "Raw response:", text);
        results.push({
          emailId: email.id,
          extractedData: {},
          confidence: 0,
          errors: ["Failed to parse AI response"],
        });
      }
    } catch (error) {
      console.error(`Error processing email ${email.id}:`, error);
      results.push({
        emailId: email.id,
        extractedData: {},
        confidence: 0,
        errors: ["Failed to process email with AI"],
      });
    }
  }

  return results;
}

export function getCommonExtractionTemplates(): Record<string, ExtractionField[]> {
  return {
    etransfers: [
      { name: "reference_number", description: "E-transfer reference number, transaction ID, or confirmation code", type: "string", required: true },
      { name: "amount", description: "Transfer amount", type: "number", required: true },
      { name: "sender", description: "Person or entity sending the money", type: "string", required: true },
      { name: "recipient", description: "Person or entity receiving the money", type: "string", required: true },
      { name: "date", description: "Transfer date", type: "date", required: true },
      { name: "message", description: "Message or memo attached to the transfer", type: "string" },
      { name: "status", description: "Transfer status (sent, received, pending, etc.)", type: "string" },
    ],
    invoices: [
      { name: "invoice_number", description: "Invoice or bill number", type: "string", required: true },
      { name: "amount", description: "Total amount due", type: "number", required: true },
      { name: "due_date", description: "Payment due date", type: "date" },
      { name: "vendor", description: "Company or person issuing the invoice", type: "string", required: true },
      { name: "description", description: "Description of goods or services", type: "string" },
    ],
    receipts: [
      { name: "merchant", description: "Store or business name", type: "string", required: true },
      { name: "amount", description: "Total amount paid", type: "number", required: true },
      { name: "date", description: "Purchase date", type: "date", required: true },
      { name: "items", description: "Items purchased", type: "string" },
      { name: "payment_method", description: "How payment was made", type: "string" },
    ],
    meetings: [
      { name: "meeting_title", description: "Title or subject of the meeting", type: "string", required: true },
      { name: "date", description: "Meeting date", type: "date", required: true },
      { name: "time", description: "Meeting time", type: "string" },
      { name: "attendees", description: "List of attendees", type: "string" },
      { name: "location", description: "Meeting location or video link", type: "string" },
      { name: "agenda", description: "Meeting agenda or topics", type: "string" },
    ],
    orders: [
      { name: "order_number", description: "Order or tracking number", type: "string", required: true },
      { name: "total", description: "Order total amount", type: "number" },
      { name: "order_date", description: "Date order was placed", type: "date" },
      { name: "delivery_date", description: "Expected delivery date", type: "date" },
      { name: "items", description: "Items ordered", type: "string" },
      { name: "status", description: "Order status", type: "string" },
    ],
    support: [
      { name: "ticket_number", description: "Support ticket or case number", type: "string" },
      { name: "issue_type", description: "Type of issue or category", type: "string", required: true },
      { name: "priority", description: "Priority level", type: "string" },
      { name: "status", description: "Current status", type: "string" },
      { name: "description", description: "Issue description", type: "string", required: true },
      { name: "resolution", description: "Resolution or next steps", type: "string" },
    ],
  }
}