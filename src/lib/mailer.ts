import nodemailer from "nodemailer"

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
}

/**
 * Replaces placeholders such as `{{candidateName}}`, `{{position}}`, `{{jobTitle}}`,
 * `{{company}}`, `{{salary}}`, `{{date}}`, `{{hrName}}` with values from `variables`
 * using case-insensitive key matching.
 */
export function interpolateTemplate(
  templateText: string,
  variables: Record<string, string>
): string {
  if (!templateText) return ""

  const normalizedMap: Record<string, string> = {}
  for (const [key, value] of Object.entries(variables || {})) {
    normalizedMap[key.trim().toLowerCase()] = String(value ?? "")
  }

  return templateText.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (match, key: string) => {
    const lowerKey = key.trim().toLowerCase()
    if (Object.prototype.hasOwnProperty.call(normalizedMap, lowerKey)) {
      return normalizedMap[lowerKey]
    }
    return match
  })
}

/**
 * Wraps plain-text body content (converting newlines to `<br/>`) inside a clean
 * TalentaSync branded HTML card suitable for transactional recruitment emails.
 */
export function buildBrandedEmailHtml(title: string, bodyText: string): string {
  const safeTitle = escapeHtml(title || "TalentaSync Notification")
  const formattedBody = escapeHtml(bodyText || "").replace(/\r?\n/g, "<br/>")

  return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${safeTitle}</title>
  </head>
  <body style="margin:0;padding:0;background-color:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0f172a;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#f8fafc;padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background-color:#ffffff;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;box-shadow:0 4px 12px rgba(15,23,42,0.05);">
            <tr>
              <td style="background:linear-gradient(135deg,#0f172a 0%,#1e293b 100%);padding:24px 32px;">
                <span style="display:inline-block;font-size:18px;font-weight:700;letter-spacing:0.4px;color:#ffffff;">TalentaSync</span>
                <span style="display:block;font-size:12px;color:#94a3b8;margin-top:4px;">AI-Powered Recruitment &amp; Talent Matching</span>
              </td>
            </tr>
            <tr>
              <td style="padding:32px;">
                <h1 style="margin:0 0 16px 0;font-size:20px;font-weight:700;color:#0f172a;line-height:1.35;">${safeTitle}</h1>
                <div style="font-size:15px;line-height:1.65;color:#334155;">
                  ${formattedBody}
                </div>
              </td>
            </tr>
            <tr>
              <td style="padding:18px 32px;background-color:#f1f5f9;border-top:1px solid #e2e8f0;font-size:12px;color:#64748b;text-align:center;">
                Sent via TalentaSync Recruitment Platform. Please do not reply directly to automated system alerts.
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`
}

export interface SendEmailParams {
  to: string
  subject: string
  html: string
  text?: string
}

export interface SendEmailResult {
  success: boolean
  simulated?: boolean
  messageId?: string
  error?: string
}

/**
 * Sends a transactional email via Nodemailer SMTP when configured.
 * Gracefully degrades in local/demo environments without SMTP credentials (SRS NFR 3.5.2).
 */
export async function sendEmail(params: SendEmailParams): Promise<SendEmailResult> {
  const smtpHost = process.env.SMTP_HOST?.trim()
  const smtpUser = process.env.SMTP_USER?.trim()
  const smtpPass = process.env.SMTP_PASS?.trim()
  const smtpPortRaw = process.env.SMTP_PORT?.trim()
  const smtpFrom = process.env.SMTP_FROM?.trim()

  if (!params.to || !params.to.trim()) {
    return {
      success: false,
      error: "Recipient email address is missing.",
    }
  }

  // Graceful degradation when SMTP credentials are not configured (SRS NFR 3.5.2)
  if (!smtpHost || !smtpUser || !smtpPass) {
    return {
      success: true,
      simulated: true,
      messageId: "simulated-local",
    }
  }

  try {
    const port = Number(smtpPortRaw) || 587
    const secure = port === 465

    const transporter = nodemailer.createTransport({
      host: smtpHost,
      port,
      secure,
      auth: {
        user: smtpUser,
        pass: smtpPass,
      },
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 15000,
    })

    const plainTextFallback =
      params.text ||
      params.html
        .replace(/<br\s*\/?>/gi, "\n")
        .replace(/<[^>]+>/g, "")
        .trim()

    const info = await transporter.sendMail({
      from: smtpFrom || `"TalentaSync Recruitment" <${smtpUser}>`,
      to: params.to.trim(),
      subject: params.subject,
      html: params.html,
      text: plainTextFallback,
    })

    return {
      success: true,
      simulated: false,
      messageId: info.messageId,
    }
  } catch {
    return {
      success: false,
      error: "Email could not be sent. Please check SMTP configuration.",
    }
  }
}
