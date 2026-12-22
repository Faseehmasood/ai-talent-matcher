import { NextRequest, NextResponse } from "next/server"
import crypto from "crypto"

export const dynamic = "force-dynamic"

function resolveAppOrigin(req: NextRequest): string {
  const configured = process.env.NEXTAUTH_URL?.trim().replace(/\/+$/, "")
  const forwardedHost = req.headers
    .get("x-forwarded-host")
    ?.split(",")[0]
    ?.trim()
  const forwardedProto =
    req.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() ||
    req.nextUrl.protocol.replace(":", "") ||
    "https"

  const requestHostname = forwardedHost
    ? forwardedHost.split(":")[0]
    : req.nextUrl.hostname
  const isLocalRequest =
    requestHostname === "localhost" || requestHostname === "127.0.0.1"

  const dynamicOrigin = (
    forwardedHost ? `${forwardedProto}://${forwardedHost}` : req.nextUrl.origin
  ).replace(/\/+$/, "")

  if (
    !configured ||
    ((configured.includes("localhost") || configured.includes("127.0.0.1")) &&
      !isLocalRequest)
  ) {
    return dynamicOrigin
  }

  return configured
}

export async function GET(req: NextRequest) {
  const origin = resolveAppOrigin(req)

  try {
    const clientId = process.env.GOOGLE_CLIENT_ID?.trim()
    if (!clientId) {
      return NextResponse.redirect(
        new URL("/login?error=oauth_not_configured", origin)
      )
    }

    const state = crypto.randomUUID()
    const googleAuthUrl = new URL(
      "https://accounts.google.com/o/oauth2/v2/auth"
    )

    googleAuthUrl.searchParams.set("client_id", clientId)
    googleAuthUrl.searchParams.set(
      "redirect_uri",
      `${origin}/api/auth/google/callback`
    )
    googleAuthUrl.searchParams.set("response_type", "code")
    googleAuthUrl.searchParams.set("scope", "openid email profile")
    googleAuthUrl.searchParams.set("access_type", "offline")
    googleAuthUrl.searchParams.set("prompt", "select_account")
    googleAuthUrl.searchParams.set("state", state)

    const response = NextResponse.redirect(googleAuthUrl.toString())
    response.cookies.set("oauth_state", state, {
      httpOnly: true,
      secure:
        process.env.NODE_ENV === "production" || origin.startsWith("https://"),
      sameSite: "lax",
      maxAge: 10 * 60,
      path: "/",
    })

    return response
  } catch {
    return NextResponse.redirect(new URL("/login?error=server_error", origin))
  }
}
