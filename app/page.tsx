"use client"

import { useSession, signOut } from "next-auth/react"
import { useRouter } from "next/navigation"
import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Loader2, Mail, LogOut } from "lucide-react"
import { ExtractionForm } from "@/components/extraction-form"

export default function HomePage() {
  const { data: session, status } = useSession()
  const router = useRouter()
  const [isConnected, setIsConnected] = useState<boolean | null>(null)
  const [userEmail, setUserEmail] = useState<string>("")

  useEffect(() => {
    if (status === "unauthenticated") {
      router.push("/auth/signin")
    } else if (status === "authenticated") {
      testConnection()
    }
  }, [status, router])

  const testConnection = async () => {
    try {
      const response = await fetch("/api/emails/test-connection")
      const data = await response.json()
      setIsConnected(data.connected)
      setUserEmail(data.email || "")
    } catch (error) {
      console.error("Connection test failed:", error)
      setIsConnected(false)
    }
  }

  const handleSignOut = () => {
    signOut({ callbackUrl: "/auth/signin" })
  }

  if (status === "loading") {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    )
  }

  if (!session) {
    return null
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b bg-card">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Mail className="h-6 w-6 text-primary" />
              <h1 className="text-xl font-semibold">Gmail CSV Extractor</h1>
            </div>
            <div className="flex items-center gap-4">
              {isConnected !== null && (
                <Badge variant={isConnected ? "default" : "destructive"}>
                  {isConnected ? `Connected: ${userEmail}` : "Connection Failed"}
                </Badge>
              )}
              <Button variant="outline" size="sm" onClick={handleSignOut}>
                <LogOut className="h-4 w-4 mr-2" />
                Sign Out
              </Button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="container mx-auto px-4 py-8">
        {isConnected === false ? (
          <Card>
            <CardHeader>
              <CardTitle className="text-destructive">Connection Error</CardTitle>
              <CardDescription>
                Failed to connect to Gmail. Please try signing out and signing in again.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button onClick={testConnection}>Retry Connection</Button>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-8">
            <div className="text-center">
              <h2 className="text-2xl font-bold mb-2">Extract Data from Your Gmail</h2>
              <p className="text-muted-foreground max-w-2xl mx-auto">
                Use natural language to search your emails, then extract structured data using AI. Perfect for
                processing invoices, receipts, meeting invites, and more.
              </p>
            </div>

            <ExtractionForm />
          </div>
        )}
      </main>
    </div>
  )
}
