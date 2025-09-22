import { google } from "googleapis"
import { getServerSession } from "next-auth"
import { authOptions } from "./auth"
import * as chrono from "chrono-node";
import { buildGmailQuery } from "./query-builder";
import TurndownService from 'turndown'; // npm install turndown @types/turndown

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

// =====================================
// OPTIMIZED HTML TO MARKDOWN CONVERSION
// =====================================

// Create a single, reusable TurndownService instance with optimized settings
const turndownService = new TurndownService({
  // Optimize for structured data extraction
  headingStyle: 'atx',           // Use # headers (cleaner)
  codeBlockStyle: 'fenced',      // Use ``` for code blocks
  bulletListMarker: '-',         // Use - for lists (consistent)
  
  // Preserve important structural elements
  br: '\n',                      // Convert <br> to newlines
  preformattedCode: true,        // Keep code formatting
  
  // Remove unnecessary elements that slow processing
  blankReplacement: function (content, node) {
    return node.isBlock ? '\n\n' : ''
  },
  
  // Keep tables (important for e-transfer data)
  keepReplacement: function (content, node) {
    return node.isBlock ? '\n\n' + content + '\n\n' : content
  }
});

// Configure turndown to preserve table structure and remove style elements
turndownService.addRule('removeStyles', {
  filter: ['style', 'script', 'meta', 'link', 'title'],
  replacement: () => ''
});

turndownService.addRule('preserveStructure', {
  filter: ['table', 'tr', 'td', 'th'],
  replacement: function (content, node, options) {
    // Let turndown handle table conversion to markdown format
    return content;
  }
});

// Fast HTML to Markdown conversion
function htmlToMarkdown(html: string): string {
  if (!html?.trim()) return "";
  
  try {
    // Single optimized conversion call
    const markdown = turndownService.turndown(html);
    
    // Minimal cleanup (much faster than multiple regex operations)
    return markdown
      .replace(/\n{3,}/g, '\n\n')    // Max 2 consecutive newlines
      .trim();
      
  } catch (error) {
    console.warn('HTML to Markdown conversion failed:', error);
    // Fallback to simple tag removal for malformed HTML
    return html.replace(/<[^>]+>/g, ' ')
               .replace(/\s+/g, ' ')
               .trim();
  }
}

// =====================================
// OPTIMIZED ATTACHMENT EXTRACTION
// =====================================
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

    // Check for inline attachments with Content-Disposition header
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

// =====================================
// OPTIMIZED BODY EXTRACTION
// =====================================
function getBodyFromPayload(payload: any): string {
  if (!payload) return "";

  let extractedContent = "";
  const textParts: string[] = [];
  const htmlParts: string[] = [];

  // Collect all content parts in a single pass
  function collectParts(parts: any[]) {
    if (!parts) return;
    
    for (const part of parts) {
      // Skip attachments during body extraction
      if (part.filename && part.body?.attachmentId) {
        continue;
      }

      if (part.body?.data) {
        const content = Buffer.from(part.body.data, "base64").toString("utf-8");
        
        if (part.mimeType === "text/plain") {
          textParts.push(content);
        } else if (part.mimeType === "text/html") {
          htmlParts.push(content);
        }
      }
      
      // Recursively collect from nested parts
      if (part.parts) {
        collectParts(part.parts);
      }
    }
  }

  // Collect all parts
  if (payload.parts) {
    collectParts(payload.parts);
  } else if (payload.body?.data) {
    // Handle simple single-part emails
    const content = Buffer.from(payload.body.data, "base64").toString("utf-8");
    if (payload.mimeType === "text/html") {
      htmlParts.push(content);
    } else {
      textParts.push(content);
    }
  }

  // Process collected content
  // Prefer HTML content converted to markdown (better structure preservation)
  if (htmlParts.length > 0) {
    const combinedHtml = htmlParts.join('\n\n');
    extractedContent = htmlToMarkdown(combinedHtml);
  }
  
  // Add plain text content if available
  if (textParts.length > 0) {
    const plainText = textParts.join('\n\n');
    if (extractedContent) {
      extractedContent += '\n\n---\n\n' + plainText; // Separator for mixed content
    } else {
      extractedContent = plainText;
    }
  }

  return extractedContent.trim();
}

// =====================================
// MAIN SEARCH FUNCTION (Unchanged)
// =====================================
export async function searchEmails(query: string, maxResults: number): Promise<EmailData[]> {
  const gmail = await getGmailClient();
  const gmailQuery = buildGmailQuery(query);
  
  console.log(`Searching Gmail with query: "${gmailQuery}"`);
  
  const res = await gmail.users.messages.list({
    userId: "me",
    q: gmailQuery,
    maxResults,
  });
  
  const messages = res.data.messages || [];
  console.log(`Found ${messages.length} messages`);
  
  const emails: EmailData[] = [];
  
  for (const msg of messages) {
    try {
      const emailRes = await gmail.users.messages.get({ 
        userId: "me", 
        id: msg.id!,
        format: 'full'
      });
      
      const payload = emailRes.data.payload;
      const headers = payload?.headers || [];
      const subject = headers.find(h => h.name === "Subject")?.value || "";
      const from = headers.find(h => h.name === "From")?.value || "";
      const to = headers.find(h => h.name === "To")?.value || "";
      const date = headers.find(h => h.name === "Date")?.value || "";
      const snippet = emailRes.data.snippet || "";
      
      // Optimized body and attachment extraction
      const body = getBodyFromPayload(payload);
      const attachments = payload?.parts ? extractAttachments(payload.parts) : [];
      
      // Enhanced body with attachment information
      let enhancedBody = body;
      if (attachments.length > 0) {
        const attachmentList = attachments.map(att => 
          `- **${att.filename}** (${att.mimeType}, ${Math.round(att.size / 1024)}KB)`
        ).join('\n');
        enhancedBody += `\n\n## Attachments (${attachments.length}):\n${attachmentList}`;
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
    }
  }
  
  console.log(`Successfully processed ${emails.length} emails`);
  return emails;
}