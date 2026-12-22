import { NextRequest, NextResponse } from "next/server"
import crypto from "crypto"
import connectDB from "@/src/lib/db"
import { User } from "@/src/models/users.model"
import {
  signAccessAndRefreshTokens,
  setAuthCookiesOnResponse,
} from "@/src/lib/auth-server"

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
  const { searchParams } = req.nextUrl
  const code = searchParams.get("code")
  const incomingState = searchParams.get("state")
  const storedState = req.cookies.get("oauth_state")?.value

  const clientId = process.env.GOOGLE_CLIENT_ID?.trim()
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim()

  if (!clientId || !clientSecret) {
    return NextResponse.redirect(
      new URL("/login?error=oauth_not_configured", origin)
    )
  }

  if (!code) {
    return NextResponse.redirect(new URL("/login?error=no_code", origin))
  }

  if (!incomingState || !storedState || incomingState !== storedState) {
    const csrfRes = NextResponse.redirect(
      new URL("/login?error=invalid_oauth_state", origin)
    )
    csrfRes.cookies.delete("oauth_state")
    return csrfRes
  }

  try {
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: `${origin}/api/auth/google/callback`,
        grant_type: "authorization_code",
      }),
    })

    const tokenData = await tokenRes.json()

    if (!tokenData.access_token) {
      return NextResponse.redirect(
        new URL("/login?error=token_failed", origin)
      )
    }

    const userRes = await fetch(
      "https://www.googleapis.com/oauth2/v2/userinfo",
      {
        headers: { Authorization: `Bearer ${tokenData.access_token}` },
      }
    )

    const googleUser = await userRes.json()

    if (!googleUser.email || googleUser.verified_email === false) {
      return NextResponse.redirect(
        new URL("/login?error=unverified_email", origin)
      )
    }

    await connectDB()
    let user = await User.findOne({ email: googleUser.email.toLowerCase() })
    const isNewUser = !user

    if (user && user.isActive === false) {
      return NextResponse.redirect(
        new URL("/login?error=account_suspended", origin)
      )
    }

    if (!user) {
      try {
        user = await User.create({
          name: String(googleUser.name || "Google User").slice(0, 50),
          email: googleUser.email.toLowerCase(),
          password: `google_${crypto.randomBytes(24).toString("hex")}A1`,
          role: "candidate",
          avatar: googleUser.picture || "",
          isGoogleUser: true,
          needsRoleSelection: true,
          isActive: true,
        })
      } catch {
        return NextResponse.redirect(
          new URL("/login?error=user_create_failed", origin)
        )
      }
    }

    const { accessToken, refreshToken } = await signAccessAndRefreshTokens({
      _id: user._id.toString(),
      email: user.email,
      role: user.role,
      name: user.name,
      needsRoleSelection: Boolean(user.needsRoleSelection),
    })

    user.refreshToken = refreshToken
    await user.save({ validateBeforeSave: false })

    const redirectPath =
      isNewUser || user.needsRoleSelection
        ? "/select-role"
        : `/${user.role}/dashboard`

    const response = NextResponse.redirect(new URL(redirectPath, origin))
    response.cookies.delete("oauth_state")
    setAuthCookiesOnResponse(response, accessToken, refreshToken)

    return response
  } catch {
    return NextResponse.redirect(new URL("/login?error=server_error", origin))
  }
}
