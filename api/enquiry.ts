interface EnquiryPayload {
  name?: string
  phone?: string
  email?: string
  occasion?: string
  eventDate?: string
  guestCount?: string
  venue?: string
  notes?: string
  selectedLine?: string
}

interface NodeHttpRequest {
  method?: string
  body?: unknown
}

interface NodeHttpResponse {
  status: (code: number) => NodeHttpResponse
  json: (body: unknown) => void
  setHeader: (name: string, value: string) => void
}

function sanitizeText(value: unknown, maxLength = 400): string {
  if (typeof value !== 'string') return ''
  return value.trim().slice(0, maxLength)
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

export default async function handler(req: NodeHttpRequest, res: NodeHttpResponse) {
  res.setHeader('Cache-Control', 'no-store')

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    res.status(405).json({ ok: false, error: 'Method not allowed' })
    return
  }

  let rawBody: EnquiryPayload = {}
  if (typeof req.body === 'string') {
    try {
      rawBody = JSON.parse(req.body) as EnquiryPayload
    } catch {
      res.status(400).json({ ok: false, error: 'Invalid JSON payload' })
      return
    }
  } else if (req.body && typeof req.body === 'object') {
    rawBody = req.body as EnquiryPayload
  }

  const name = sanitizeText(rawBody.name, 120)
  const phone = sanitizeText(rawBody.phone, 40)
  const email = sanitizeText(rawBody.email, 160)
  const occasion = sanitizeText(rawBody.occasion, 120) || 'Catering Enquiry'
  const eventDate = sanitizeText(rawBody.eventDate, 40)
  const guestCount = sanitizeText(rawBody.guestCount, 40)
  const venue = sanitizeText(rawBody.venue, 200)
  const notes = sanitizeText(rawBody.notes, 1000)
  const selectedLine = sanitizeText(rawBody.selectedLine, 20) || '917867813000'

  const env =
    (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env ?? {}
  const toEmail = env.ENQUIRY_TO_EMAIL?.trim() || 'mskshahulbhaibiriyani@gmail.com'
  const fromEmail = env.ENQUIRY_FROM_EMAIL?.trim() || 'MSK Website <onboarding@resend.dev>'

  const subject = `[MSK Enquiry] ${occasion}${name ? ` - ${name}` : ''}`
  const summaryLines = [
    'New Website Enquiry – MSK Shahul Bhai Biryani (mskshahulbhaibiriyani.com)',
    '',
    name ? `Customer Name: ${name}` : null,
    phone ? `Phone / WhatsApp: ${phone}` : null,
    email ? `Customer Email: ${email}` : null,
    `Occasion Type: ${occasion}`,
    eventDate ? `Preferred Date: ${eventDate}` : null,
    guestCount ? `Estimated Guests: ${guestCount}` : null,
    venue ? `Venue / Area: ${venue}` : null,
    `Preferred WhatsApp Line: +${selectedLine}`,
    notes ? `Details / Notes:\n${notes}` : null,
  ].filter(Boolean)

  const textBody = summaryLines.join('\n')
  const htmlBody = `
    <div style="font-family:Inter,Arial,sans-serif;max-width:600px;margin:0 auto;border:1px solid #d8ab67;border-radius:12px;overflow:hidden;">
      <div style="background:#6E1423;color:#ffffff;padding:18px 24px;">
        <h2 style="margin:0;font-size:18px;">MSK Shahul Bhai Biryani – Website Enquiry</h2>
        <p style="margin:4px 0 0;font-size:12px;color:#F2DFC2;">Submitted via mskshahulbhaibiriyani.com</p>
      </div>
      <div style="padding:20px 24px;background:#ffffff;color:#2B0D12;font-size:14px;line-height:1.6;">
        ${name ? `<p><strong>Name:</strong> ${escapeHtml(name)}</p>` : ''}
        ${phone ? `<p><strong>Phone / WhatsApp:</strong> ${escapeHtml(phone)}</p>` : ''}
        ${email ? `<p><strong>Customer Email:</strong> ${escapeHtml(email)}</p>` : ''}
        <p><strong>Occasion:</strong> ${escapeHtml(occasion)}</p>
        ${eventDate ? `<p><strong>Preferred Date:</strong> ${escapeHtml(eventDate)}</p>` : ''}
        ${guestCount ? `<p><strong>Estimated Guests:</strong> ${escapeHtml(guestCount)}</p>` : ''}
        ${venue ? `<p><strong>Venue / Area:</strong> ${escapeHtml(venue)}</p>` : ''}
        <p><strong>Target WhatsApp Line:</strong> +${escapeHtml(selectedLine)}</p>
        ${notes ? `<p><strong>Notes:</strong><br/>${escapeHtml(notes).replaceAll('\n', '<br/>')}</p>` : ''}
      </div>
    </div>
  `

  const resendApiKey = env.RESEND_API_KEY?.trim()
  if (resendApiKey) {
    try {
      const resendRes = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: fromEmail,
          to: [toEmail],
          reply_to: email || undefined,
          subject,
          text: textBody,
          html: htmlBody,
        }),
      })

      if (resendRes.ok) {
        res.status(200).json({ ok: true, emailSent: true, provider: 'resend', to: toEmail })
        return
      }
    } catch {
      // Fall through gracefully to optional webhook or client mailto fallback
    }
  }

  const webhookUrl = env.EMAIL_WEBHOOK_URL?.trim()
  if (webhookUrl) {
    try {
      const hookRes = await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to: toEmail,
          subject,
          name,
          phone,
          email,
          occasion,
          eventDate,
          guestCount,
          venue,
          notes,
          selectedLine,
          text: textBody,
        }),
      })

      if (hookRes.ok) {
        res.status(200).json({ ok: true, emailSent: true, provider: 'webhook', to: toEmail })
        return
      }
    } catch {
      // Fall through to client mailto fallback
    }
  }

  res.status(200).json({
    ok: true,
    emailSent: false,
    mode: 'mailto-fallback',
    to: toEmail,
  })
}
