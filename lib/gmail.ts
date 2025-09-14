import { google } from "googleapis"
import { getServerSession } from "next-auth"
import { authOptions } from "./auth"
import * as chrono from "chrono-node";
import { buildGmailQuery } from "./query-builder";

export async function getGmailClient() {
  const session = await getServerSession(authOptions)

  if (!session?.accessToken) {
    throw new Error("No access token available")
  }

  const oauth2Client = new google.auth.OAuth2(process.env.GOOGLE_CLIENT_ID, process.env.GOOGLE_CLIENT_SECRET)

  oauth2Client.setCredentials({
    access_token: session.accessToken,
    refresh_token: session.refreshToken,
  })

  return google.gmail({ version: "v1", auth: oauth2Client })
}

export interface AttachmentInfo {
  filename: string
  mimeType: string
  size: number
  attachmentId?: string
}

export interface EmailData {
  id: string
  threadId: string
  subject: string
  from: string
  to: string
  date: string
  body: string
  snippet: string
  attachments: AttachmentInfo[]
}

export function parseDateRangeFromQuery(query: string): { after?: string, before?: string } {
  const results = chrono.parse(query);
  if (results.length === 0) return {};

  const range = results[0];
  let after: string | undefined;
  let before: string | undefined;

  if (range.start) {
    after = range.start.date().toISOString().slice(0, 10); // YYYY-MM-DD
  }
  if (range.end) {
    before = range.end.date().toISOString().slice(0, 10); // YYYY-MM-DD
  }

  // If only start date, assume "after" is start and "before" is today
  if (after && !before) {
    before = new Date().toISOString().slice(0, 10);
  }

  return { after, before };
}

// Enhanced HTML to text conversion that preserves important content
function htmlToText(html: string): string {
  if (!html) return "";

  let text = html;

  // Preserve important spacing around common elements
  text = text.replace(/<\/?(div|p|br|tr|td|th|li|h[1-6])[^>]*>/gi, ' ');
  text = text.replace(/<\/?(table|tbody|thead|tfoot)[^>]*>/gi, '\n');
  
  // Remove all other HTML tags
  text = text.replace(/<[^>]+>/g, ' ');
  
  // Decode common HTML entities
  const entities: Record<string, string> = {
    '&amp;': '&',
    '&lt;': '<',
    '&gt;': '>',
    '&quot;': '"',
    '&#39;': "'",
    '&nbsp;': ' ',
    '&copy;': '©',
    '&reg;': '®',
    '&trade;': '™'
  };
  
  Object.entries(entities).forEach(([entity, replacement]) => {
    text = text.replace(new RegExp(entity, 'gi'), replacement);
  });
  
  // Clean up whitespace but preserve line breaks
  text = text.replace(/[ \t]+/g, ' '); // Multiple spaces/tabs to single space
  text = text.replace(/\n\s+/g, '\n'); // Remove spaces after newlines
  text = text.replace(/\s+\n/g, '\n'); // Remove spaces before newlines
  text = text.replace(/\n{3,}/g, '\n\n'); // Multiple newlines to double newlines
  
  return text.trim();
}

// Extract attachment information from email parts
function extractAttachments(parts: any[], attachments: AttachmentInfo[] = []): AttachmentInfo[] {
  if (!parts) return attachments;

  for (const part of parts) {
    // Check if this part is an attachment
    if (part.filename && part.body?.attachmentId) {
      attachments.push({
        filename: part.filename,
        mimeType: part.mimeType || 'application/octet-stream',
        size: part.body.size || 0,
        attachmentId: part.body.attachmentId
      });
    }

    // Check for inline attachments or parts with Content-Disposition
    if (part.headers) {
      const disposition = part.headers.find((h: any) => 
        h.name.toLowerCase() === 'content-disposition'
      )?.value;
      
      if (disposition && disposition.includes('attachment') && part.filename) {
        attachments.push({
          filename: part.filename,
          mimeType: part.mimeType || 'application/octet-stream',
          size: part.body?.size || 0,
          attachmentId: part.body?.attachmentId
        });
      }
    }

    // Recursively check nested parts
    if (part.parts) {
      extractAttachments(part.parts, attachments);
    }
  }

  return attachments;
}

// Enhanced body extraction that handles both plain text and HTML content
function getBodyFromPayload(payload: any): string {
  if (!payload) return "";

  let extractedText = "";
  const parts: any[] = [];

  // Collect all parts to process
  if (payload.parts) {
    parts.push(...payload.parts);
  } else if (payload.body?.data) {
    parts.push(payload);
  }

  // Process each part
  for (const part of parts) {
    // Skip attachments when extracting body text
    if (part.filename && part.body?.attachmentId) {
      continue;
    }

    if (part.body?.data) {
      const content = Buffer.from(part.body.data, "base64").toString("utf-8");
      
      if (part.mimeType === "text/plain") {
        extractedText += content + "\n\n";
      } else if (part.mimeType === "text/html") {
        // Convert HTML to readable text while preserving structure
        const htmlText = htmlToText(content);
        if (htmlText.trim()) {
          extractedText += htmlText + "\n\n";
        }
      }
    }
    
    // Recursively process nested parts (for complex MIME structures)
    if (part.parts) {
      const nestedText = getBodyFromPayload(part);
      if (nestedText.trim()) {
        extractedText += nestedText + "\n\n";
      }
    }
  }

  // If no parts found, try direct body extraction
  if (!extractedText.trim() && payload.body?.data) {
    const content = Buffer.from(payload.body.data, "base64").toString("utf-8");
    if (payload.mimeType === "text/html") {
      extractedText = htmlToText(content);
    } else {
      extractedText = content;
    }
  }

  // Clean up final text
  return extractedText.replace(/\n{3,}/g, '\n\n').trim();
}

export async function searchEmails(query: string, maxResults: number): Promise<EmailData[]> {
  const gmail = await getGmailClient();
  const gmailQuery = buildGmailQuery(query);
  
  console.log(`Searching Gmail with query: "${gmailQuery}"`); // Debug logging
  
  const res = await gmail.users.messages.list({
    userId: "me",
    q: gmailQuery,
    maxResults,
  });
  
  const messages = res.data.messages || [];
  console.log(`Found ${messages.length} messages`); // Debug logging
  
  const emails: EmailData[] = [];
  
  for (const msg of messages) {
    try {
      const emailRes = await gmail.users.messages.get({ 
        userId: "me", 
        id: msg.id!,
        format: 'full' // Ensure we get the full message with all parts
      });
      
      const payload = emailRes.data.payload;
      const headers = payload?.headers || [];
      const subject = headers.find(h => h.name === "Subject")?.value || "";
      const from = headers.find(h => h.name === "From")?.value || "";
      const to = headers.find(h => h.name === "To")?.value || "";
      const date = headers.find(h => h.name === "Date")?.value || "";
      const snippet = emailRes.data.snippet || "";
      
      // Extract body text
      const body = getBodyFromPayload(payload);
      
      // Extract attachments
      const attachments = payload?.parts ? extractAttachments(payload.parts) : [];
      
      // Include attachment information in body text for AI processing
      let enhancedBody = body;
      if (attachments.length > 0) {
        const attachmentList = attachments.map(att => 
          `- ${att.filename} (${att.mimeType}, ${Math.round(att.size / 1024)}KB)`
        ).join('\n');
        enhancedBody += `\n\nAttachments (${attachments.length}):\n${attachmentList}`;
      }
      
      emails.push({
        id: msg.id!,
        threadId: emailRes.data.threadId!,
        subject,
        from,
        to,
        date,
        body: enhancedBody,
        snippet,
        attachments,
      });
    } catch (error) {
      console.error(`Error fetching email ${msg.id}:`, error);
      // Continue with other emails even if one fails
    }
  }
  
  console.log(`Successfully processed ${emails.length} emails`); // Debug logging
  return emails;
}