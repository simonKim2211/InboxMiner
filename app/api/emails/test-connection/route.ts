import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { getGmailClient } from "@/lib/gmail"

export async function GET() {
  try {
    const session = await getServerSession(authOptions)

    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const gmail = await getGmailClient()

    // Test the connection by getting user profile
    const profile = await gmail.users.getProfile({ userId: "me" })

    return NextResponse.json({
      connected: true,
      email: profile.data.emailAddress,
      messagesTotal: profile.data.messagesTotal,
      threadsTotal: profile.data.threadsTotal,
    })
  } catch (error) {
    console.error("Gmail connection test error:", error)
    return NextResponse.json({ error: "Failed to connect to Gmail", connected: false }, { status: 500 })
  }
}
