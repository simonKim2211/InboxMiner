# Gmail Gemini CSV Extractor

A Next.js TypeScript application that authenticates with Gmail via OAuth, fetches emails based on natural language queries, processes them through Gemini AI for structured data extraction, and exports results as downloadable CSV files.

## Quick Start

1. Clone and install dependencies:
\`\`\`bash
npm install
\`\`\`

2. Copy environment variables:
\`\`\`bash
cp .env.example .env.local
\`\`\`

3. Configure your environment variables (see setup instructions below)

4. Run the development server:
\`\`\`bash
npm run dev
\`\`\`

5. Open [http://localhost:3000](http://localhost:3000)

## Setup Instructions

### Google Cloud Console Setup

1. **Create Google Cloud Project**
   - Go to [Google Cloud Console](https://console.cloud.google.com/)
   - Create a new project or select existing one

2. **Enable Gmail API**
   - Navigate to "APIs & Services" > "Library"
   - Search for "Gmail API" and enable it

3. **Configure OAuth Consent Screen**
   - Go to "APIs & Services" > "OAuth consent screen"
   - Choose "External" for testing or "Internal" for organization use
   - Fill in required fields (App name, User support email, Developer contact)
   - Add scopes: `https://www.googleapis.com/auth/gmail.readonly`

4. **Create OAuth 2.0 Credentials**
   - Go to "APIs & Services" > "Credentials"
   - Click "Create Credentials" > "OAuth 2.0 Client IDs"
   - Choose "Web application"
   - Add authorized redirect URIs:
     - `http://localhost:3000/api/auth/callback/google` (for local development)
     - `https://your-app.vercel.app/api/auth/callback/google` (for production)
   - Copy Client ID and Client Secret to your `.env.local`

### Gemini API Setup

1. Get your Gemini API key from [Google AI Studio](https://makersuite.google.com/app/apikey)
2. Add the key to your `.env.local` file

### Environment Variables

Update your `.env.local` with the following variables:

\`\`\`env
NEXTAUTH_URL=http://localhost:3000
NEXTAUTH_SECRET=your-random-secret-string
GOOGLE_CLIENT_ID=your-google-client-id.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=your-google-client-secret
GEMINI_API_KEY=your-gemini-api-key
\`\`\`

### Vercel Deployment

1. Push your code to GitHub
2. Connect your repository to Vercel
3. Add environment variables in Vercel dashboard:
   - Set `NEXTAUTH_URL` to your production URL
   - Add all other environment variables from your `.env.local`
4. Update Google OAuth redirect URIs to include your Vercel domain

## Usage

1. **Sign In**: Click "Sign in with Google" to authenticate
2. **Enter Query**: Use natural language to describe what emails to search for
   - Example: "Find e-transfer emails from September 2024"
   - Example: "Show me all invoice emails from last month"
3. **Run Extraction**: Click "Run Extraction" to process emails
4. **Download CSV**: Once processing is complete, download your structured data

## Example Queries

The app converts natural language queries to Gmail search syntax:

- "e-transfer emails from September 2024" → `e-transfer after:2024/09/01 before:2024/10/01`
- "invoices from last week" → `invoice after:2024/01/01` (with date calculation)
- "receipts from Amazon" → `receipt from:amazon`

## Data Extraction

The app extracts structured data including:
- Sender email and name
- Amount and currency
- Date of transaction
- Confirmation numbers
- Raw email text

Results are validated and include confidence scoring. Failed extractions fall back to regex-based heuristics.

## Security Notes

- Uses OAuth 2.0 for secure Gmail access
- Tokens are stored in encrypted session cookies
- No persistent storage of sensitive data
- Read-only Gmail permissions
- Environment variables for all secrets

## Development

### Running Tests

\`\`\`bash
npm test
\`\`\`

### Project Structure

\`\`\`
/app
  /api
    /auth/[...nextauth]/route.ts  # NextAuth configuration
    /emails/search/route.ts       # Gmail search endpoint
    /extract/route.ts             # Gemini extraction endpoint
    /export/csv/route.ts          # CSV export endpoint
  page.tsx                        # Main application page
/components
  extraction-form.tsx             # Query input form
  results-table.tsx               # Results display
  export-dialog.tsx               # CSV export options
/lib
  auth.ts                         # Authentication configuration
  gmail.ts                        # Gmail API helpers
  gemini.ts                       # Gemini AI integration
  csv-utils.ts                    # CSV generation utilities
\`\`\`

## Troubleshooting

- **OAuth Error**: Verify redirect URIs match exactly in Google Cloud Console
- **Gmail API Error**: Ensure Gmail API is enabled and scopes are correct
- **Gemini Error**: Check API key and quota limits
- **CSV Download Issues**: Verify browser allows file downloads

## Support

For issues with the application, check the browser console for error messages and verify all environment variables are set correctly.
