import { EMAIL_TOKENS, escapeHtml, getEmailLogoUrl, getPublicSiteUrl } from './tokens'

const C = EMAIL_TOKENS.colors
const F = EMAIL_TOKENS.fonts
const R = EMAIL_TOKENS.radii

export function CedarBrandLogo(): string {
  const logoUrl = escapeHtml(getEmailLogoUrl())
  return `
    <table role="presentation" cellspacing="0" cellpadding="0" border="0">
      <tr>
        <td style="vertical-align:middle;padding-right:10px;">
          <img
            src="${logoUrl}"
            alt="CEDAR ELEVATORS INDUSTRIES"
            width="28"
            height="28"
            style="display:block;width:28px;height:28px;border:0;outline:none;text-decoration:none;"
          />
        </td>
        <td style="vertical-align:middle;">
          <span style="font-family:${F.sans};font-size:13px;font-weight:700;letter-spacing:1.1px;color:${C.textMain};text-transform:uppercase;">
            CEDAR ELEVATORS
          </span>
        </td>
      </tr>
    </table>
  `
}

export function CedarEmailHeader(options?: { rightBadge?: string }): string {
  const badge = options?.rightBadge
    ? `<span style="display:inline-block;font-family:${F.sans};font-size:10px;font-weight:700;letter-spacing:0.8px;text-transform:uppercase;color:${C.primaryOrange};border:1px solid ${C.primaryOrange};border-radius:3px;padding:3px 8px;">${escapeHtml(options.rightBadge)}</span>`
    : ''

  return `
    <tr>
      <td class="cedar-pad-header" style="background-color:${C.cardBg};padding:0 0 24px 0;border-bottom:1px solid ${C.border};">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
          <tr>
            <td align="left" style="vertical-align:middle;">
              ${CedarBrandLogo()}
            </td>
            ${badge ? `<td align="right" style="vertical-align:middle;">${badge}</td>` : ''}
          </tr>
        </table>
      </td>
    </tr>
  `
}

export function EmailHeroBanner(options: {
  src: string
  alt: string
  fallbackBg: string
  heightPx?: number
}): string {
  const heightPx = options.heightPx ?? 130
  const safeSrc = escapeHtml(options.src)
  const safeAlt = escapeHtml(options.alt)
  return `
    <tr>
      <td bgcolor="${escapeHtml(options.fallbackBg)}" style="background-color:${escapeHtml(options.fallbackBg)};padding:0;line-height:0;font-size:0;">
        <img
          src="${safeSrc}"
          alt="${safeAlt}"
          width="600"
          style="display:block;width:100%;max-width:600px;height:auto;max-height:${heightPx}px;object-fit:cover;border:0;outline:none;text-decoration:none;"
        />
      </td>
    </tr>
  `
}

export function CedarEmailFooter(options?: {
  supportEmail?: string | null
  supportPhone?: string | null
  footerNote?: string | null
}): string {
  const year = new Date().getFullYear()
  const siteUrl = escapeHtml(getPublicSiteUrl('/'))
  const contactUrl = escapeHtml(getPublicSiteUrl('/contact'))
  const privacyUrl = escapeHtml(getPublicSiteUrl('/privacy-policy'))
  const supportEmail = options?.supportEmail?.trim()
  const supportPhone = options?.supportPhone?.trim()

  const supportParts: string[] = []
  if (supportEmail) {
    supportParts.push(
      `<a href="mailto:${escapeHtml(supportEmail)}" style="color:${C.primaryOrange};text-decoration:underline;">${escapeHtml(supportEmail)}</a>`
    )
  }
  if (supportPhone) {
    supportParts.push(`<span style="color:${C.textMain};font-weight:600;">${escapeHtml(supportPhone)}</span>`)
  }

  return `
    <tr>
      <td class="cedar-pad-footer" style="background-color:${C.cardBg};padding:28px 28px 0 28px;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
          <tr>
            <td style="border-top:1px solid ${C.border};padding-top:24px;">
              ${
                supportParts.length > 0
                  ? `<p style="margin:0 0 10px 0;font-family:${F.sans};font-size:13px;line-height:1.65;color:${C.textSecondary};">
                      Questions? Reach us at ${supportParts.join(' &middot; ')}
                    </p>`
                  : ''
              }
              <p style="margin:0 0 6px 0;font-family:${F.sans};font-size:13px;line-height:1.65;color:${C.textMain};">
                Thank you,<br />
                The Cedar Elevators Team
              </p>
              ${
                options?.footerNote
                  ? `<p style="margin:14px 0 0 0;font-family:${F.sans};font-size:12px;line-height:1.6;color:${C.textMuted};">${escapeHtml(options.footerNote)}</p>`
                  : ''
              }
              <p style="margin:24px 0 6px 0;font-family:${F.sans};font-size:11.5px;line-height:1.5;color:${C.textMuted};text-align:center;">
                &copy; ${year} Cedar Elevators Industries
              </p>
              <p style="margin:0;font-family:${F.sans};font-size:11.5px;line-height:1.5;color:${C.textMuted};text-align:center;">
                <a href="${siteUrl}" style="color:${C.primaryOrange};text-decoration:none;">Website</a>
                &nbsp;&middot;&nbsp;
                <a href="${contactUrl}" style="color:${C.primaryOrange};text-decoration:none;">Contact</a>
                &nbsp;&middot;&nbsp;
                <a href="${privacyUrl}" style="color:${C.primaryOrange};text-decoration:none;">Privacy</a>
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  `
}

export function CedarEmailLayout(options: {
  title: string
  preheader: string
  bodyHtml: string
  heroBannerHtml?: string
  headerRightBadge?: string
  supportEmail?: string | null
  supportPhone?: string | null
  footerNote?: string | null
  maxWidthPx?: number
}): string {
  const maxWidth = options.maxWidthPx ?? 600
  const safeTitle = escapeHtml(options.title)
  const safePreheader = escapeHtml(options.preheader)

  return `<!DOCTYPE html>
<html lang="en" xmlns="http://www.w3.org/1999/xhtml">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta http-equiv="X-UA-Compatible" content="IE=edge" />
    <meta name="x-apple-disable-message-reformatting" content="yes" />
    <meta name="color-scheme" content="light only" />
    <meta name="supported-color-schemes" content="light only" />
    <title>${safeTitle}</title>
    <link href="https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600;700&family=Geist+Mono:wght@500;700&display=swap" rel="stylesheet" />
    <style type="text/css">
      body, table, td, a { -webkit-text-size-adjust: 100%; -ms-text-size-adjust: 100%; }
      table, td { mso-table-lspace: 0pt; mso-table-rspace: 0pt; }
      img { -ms-interpolation-mode: bicubic; border: 0; height: auto; line-height: 100%; outline: none; text-decoration: none; }
      @media only screen and (max-width: 620px) {
        .cedar-outer { padding: 16px 0 32px 0 !important; }
        .cedar-pad-body { padding: 28px 20px 8px 20px !important; }
        .cedar-pad-footer { padding: 20px 20px 0 20px !important; }
        .cedar-cta-btn { display: block !important; width: 100% !important; text-align: center !important; box-sizing: border-box !important; }
        .cedar-cta-cell { display: block !important; width: 100% !important; padding: 0 0 12px 0 !important; }
      }
    </style>
  </head>
  <body style="margin:0;padding:0;background-color:#FFFFFF;font-family:${F.sans};color:${C.textMain};-webkit-font-smoothing:antialiased;">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;mso-hide:all;">
      ${safePreheader}&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;
    </div>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#FFFFFF;">
      <tr>
        <td align="center" class="cedar-outer" style="padding:28px 16px 48px 16px;background-color:#FFFFFF;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:${maxWidth}px;width:100%;background-color:#FFFFFF;">
            ${options.heroBannerHtml ? options.heroBannerHtml : CedarEmailHeader({ rightBadge: options.headerRightBadge })}
            <tr>
              <td class="cedar-pad-body" style="padding:36px 28px 8px 28px;background-color:#FFFFFF;">
                ${options.bodyHtml}
              </td>
            </tr>
            ${CedarEmailFooter({
              supportEmail: options.supportEmail,
              supportPhone: options.supportPhone,
              footerNote: options.footerNote,
            })}
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`
}

export function EmailEyebrow(text: string): string {
  return `<p style="margin:0 0 10px 0;font-family:${F.sans};font-size:11px;font-weight:700;letter-spacing:1.2px;text-transform:uppercase;color:${C.primaryOrange};">
    ${escapeHtml(text)}
  </p>`
}

export function EmailHeading(text: string): string {
  return `<h1 style="margin:0 0 20px 0;font-family:${F.sans};font-size:24px;line-height:1.3;font-weight:700;color:${C.textMain};letter-spacing:-0.3px;">
    ${escapeHtml(text)}
  </h1>`
}

export function EmailParagraph(htmlText: string, options?: { muted?: boolean; marginBottomPx?: number }): string {
  const color = options?.muted ? C.textSecondary : C.textMain
  const mb = options?.marginBottomPx ?? 18
  return `<p style="margin:0 0 ${mb}px 0;font-family:${F.sans};font-size:15px;line-height:1.7;color:${color};">
    ${htmlText}
  </p>`
}

export function EmailDivider(): string {
  return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:28px 0;">
    <tr>
      <td style="height:1px;background-color:${C.border};font-size:0;line-height:0;">&nbsp;</td>
    </tr>
  </table>`
}

export function EmailPrimaryButton(options: {
  label: string
  href: string
  variant?: 'primary' | 'dark'
}): string {
  const bg = options.variant === 'dark' ? C.charcoal : C.primaryOrange
  const safeHref = escapeHtml(options.href)
  const safeLabel = escapeHtml(options.label)
  return `<table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:6px 0;">
    <tr>
      <td align="center" bgcolor="${bg}" style="border-radius:${R.button};background-color:${bg};">
        <a href="${safeHref}" class="cedar-cta-btn" style="display:inline-block;padding:13px 26px;font-family:${F.sans};font-size:14px;font-weight:700;line-height:1.2;color:#FFFFFF;text-decoration:none;border-radius:${R.button};background-color:${bg};">
          ${safeLabel}
        </a>
      </td>
    </tr>
  </table>`
}

export function EmailSecondaryLink(options: { label: string; href: string }): string {
  return `<a href="${escapeHtml(options.href)}" style="font-family:${F.sans};font-size:14px;font-weight:600;color:${C.primaryOrange};text-decoration:underline;word-break:break-all;overflow-wrap:anywhere;">
    ${escapeHtml(options.label)}
  </a>`
}

export function EmailStatusBanner(options: {
  tone: 'success' | 'warning' | 'error' | 'info' | 'test'
  title: string
  message?: string
}): string {
  const accent =
    options.tone === 'test' || options.tone === 'error' || options.tone === 'warning'
      ? C.primaryOrange
      : C.charcoal

  return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:8px 0 24px 0;">
    <tr>
      <td style="border-left:3px solid ${accent};padding:4px 0 4px 16px;">
        <p style="margin:0;font-family:${F.sans};font-size:13.5px;line-height:1.5;font-weight:700;color:${accent};letter-spacing:0.2px;">
          ${escapeHtml(options.title)}
        </p>
        ${
          options.message
            ? `<p style="margin:6px 0 0 0;font-family:${F.sans};font-size:14px;line-height:1.6;color:${C.textSecondary};">${escapeHtml(options.message)}</p>`
            : ''
        }
      </td>
    </tr>
  </table>`
}

export function EmailReferenceCard(options: {
  label: string
  value: string
  sublabel?: string
  accentValue?: boolean
}): string {
  return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:24px 0;">
    <tr>
      <td style="border-top:1px solid ${C.border};border-bottom:1px solid ${C.border};padding:18px 0;">
        <p style="margin:0;font-family:${F.sans};font-size:11px;font-weight:700;letter-spacing:1px;text-transform:uppercase;color:${C.textMuted};">
          ${escapeHtml(options.label)}
        </p>
        <p style="margin:6px 0 0 0;font-family:${F.mono};font-size:20px;font-weight:700;color:${options.accentValue ? C.primaryOrange : C.textMain};word-break:break-word;overflow-wrap:anywhere;">
          ${escapeHtml(options.value)}
        </p>
        ${
          options.sublabel
            ? `<p style="margin:6px 0 0 0;font-family:${F.sans};font-size:13px;color:${C.textSecondary};">${escapeHtml(options.sublabel)}</p>`
            : ''
        }
      </td>
    </tr>
  </table>`
}

export function EmailInfoCard(options: { title: string; bodyHtml: string }): string {
  return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:22px 0;">
    <tr>
      <td style="border-left:2px solid ${C.primaryOrange};padding:2px 0 2px 16px;">
        <p style="margin:0 0 6px 0;font-family:${F.sans};font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.9px;color:${C.textMuted};">
          ${escapeHtml(options.title)}
        </p>
        <div style="font-family:${F.sans};font-size:14.5px;line-height:1.65;color:${C.textMain};">
          ${options.bodyHtml}
        </div>
      </td>
    </tr>
  </table>`
}

export function EmailDetailsTable(
  rows: Array<{ label: string; value: string; mono?: boolean; highlight?: boolean } | null | undefined | false>
): string {
  const validRows = rows.filter(
    (r): r is { label: string; value: string; mono?: boolean; highlight?: boolean } =>
      Boolean(r && r.value !== undefined && r.value !== null && String(r.value).trim() !== '')
  )
  if (validRows.length === 0) return ''

  const rowsHtml = validRows
    .map((row) => {
      const valueColor = row.highlight ? C.primaryOrange : C.textMain
      const valueFont = row.mono ? F.mono : F.sans
      const valueWeight = row.highlight || row.mono ? '700' : '600'
      return `
        <tr>
          <td style="padding:12px 0;border-bottom:1px solid ${C.border};font-family:${F.sans};font-size:13.5px;color:${C.textSecondary};width:42%;vertical-align:top;">
            ${escapeHtml(row.label)}
          </td>
          <td style="padding:12px 0;border-bottom:1px solid ${C.border};font-family:${valueFont};font-size:13.5px;font-weight:${valueWeight};color:${valueColor};text-align:right;vertical-align:top;word-break:break-word;overflow-wrap:anywhere;">
            ${escapeHtml(row.value)}
          </td>
        </tr>
      `
    })
    .join('')

  return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:18px 0 24px 0;border-collapse:collapse;">
    ${rowsHtml}
  </table>`
}

export function EmailProductTable(options: {
  columns: Array<{ label: string; align?: 'left' | 'center' | 'right' }>
  rows: Array<Array<{ text: string; subtext?: string | null; align?: 'left' | 'center' | 'right'; bold?: boolean; mono?: boolean }>>
  emptyText?: string
}): string {
  const headerCells = options.columns
    .map(
      (col) =>
        `<th align="${col.align || 'left'}" style="padding:10px 0;border-bottom:1px solid ${C.charcoal};font-family:${F.sans};font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.8px;color:${C.textMain};text-align:${col.align || 'left'};">${escapeHtml(col.label)}</th>`
    )
    .join('')

  const bodyRows =
    options.rows.length > 0
      ? options.rows
          .map((cells) => {
            const tds = cells
              .map((cell) => {
                const font = cell.mono ? F.mono : F.sans
                const weight = cell.bold ? '600' : '400'
                return `<td align="${cell.align || 'left'}" style="padding:13px 0;border-bottom:1px solid ${C.border};font-family:${font};font-size:14px;font-weight:${weight};line-height:1.5;color:${C.textMain};text-align:${cell.align || 'left'};vertical-align:top;word-break:break-word;overflow-wrap:anywhere;">
                  ${escapeHtml(cell.text)}
                  ${
                    cell.subtext
                      ? `<span style="display:block;font-family:${F.sans};font-size:12.5px;font-weight:400;color:${C.textSecondary};margin-top:3px;">${escapeHtml(cell.subtext)}</span>`
                      : ''
                  }
                </td>`
              })
              .join('')
            return `<tr>${tds}</tr>`
          })
          .join('')
      : `<tr><td colspan="${options.columns.length}" style="padding:14px 0;border-bottom:1px solid ${C.border};font-family:${F.sans};font-size:14px;color:${C.textSecondary};">${escapeHtml(options.emptyText || 'No items listed')}</td></tr>`

  return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:20px 0 24px 0;border-collapse:collapse;">
    <thead><tr>${headerCells}</tr></thead>
    <tbody>${bodyRows}</tbody>
  </table>`
}

export function EmailSummaryCard(options: {
  rows: Array<{ label: string; value: string; emphasize?: boolean } | null | undefined | false>
}): string {
  const validRows = options.rows.filter(
    (r): r is { label: string; value: string; emphasize?: boolean } =>
      Boolean(r && r.value !== undefined && r.value !== null && String(r.value).trim() !== '')
  )
  if (validRows.length === 0) return ''

  const rowsHtml = validRows
    .map((row, idx) => {
      const topRule = row.emphasize && idx > 0 ? `border-top:1px solid ${C.charcoal};padding-top:14px;` : ''
      const fontSize = row.emphasize ? '16px' : '14px'
      const valueColor = row.emphasize ? C.primaryOrange : C.textMain
      return `
        <tr>
          <td style="padding:7px 0;${topRule}font-family:${F.sans};font-size:${fontSize};font-weight:${row.emphasize ? '700' : '400'};color:${row.emphasize ? C.textMain : C.textSecondary};">
            ${escapeHtml(row.label)}
          </td>
          <td align="right" style="padding:7px 0;${topRule}font-family:${F.mono};font-size:${fontSize};font-weight:700;color:${valueColor};">
            ${escapeHtml(row.value)}
          </td>
        </tr>
      `
    })
    .join('')

  return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:20px 0 24px 0;border-collapse:collapse;">
    ${rowsHtml}
  </table>`
}

export function EmailAttachmentCard(options: {
  filename: string
  description?: string
  formatLabel?: string
}): string {
  const format = options.formatLabel || 'PDF'
  return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:24px 0;">
    <tr>
      <td style="border-top:1px solid ${C.border};border-bottom:1px solid ${C.border};padding:18px 0;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
          <tr>
            <td width="46" style="vertical-align:middle;padding-right:14px;">
              <table role="presentation" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td align="center" bgcolor="${C.charcoal}" style="width:40px;height:40px;background-color:${C.charcoal};border-radius:4px;font-family:${F.mono};font-size:11px;font-weight:700;letter-spacing:0.6px;color:#FFFFFF;text-align:center;vertical-align:middle;">
                    ${escapeHtml(format)}
                  </td>
                </tr>
              </table>
            </td>
            <td style="vertical-align:middle;">
              <p style="margin:0;font-family:${F.sans};font-size:11px;font-weight:700;letter-spacing:0.9px;text-transform:uppercase;color:${C.primaryOrange};">
                Attached ${escapeHtml(format)} Document &bull; ${escapeHtml(format)} Format
              </p>
              <p style="margin:4px 0 0 0;font-family:${F.mono};font-size:14px;font-weight:700;color:${C.textMain};word-break:break-word;overflow-wrap:anywhere;">
                ${escapeHtml(options.filename)}
              </p>
              ${
                options.description
                  ? `<p style="margin:4px 0 0 0;font-family:${F.sans};font-size:13px;color:${C.textSecondary};">${escapeHtml(options.description)}</p>`
                  : ''
              }
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>`
}

export function EmailOTPCard(options: {
  code: string
  expiresInMinutes: number
  label?: string
}): string {
  const minutes = Math.max(1, Math.round(options.expiresInMinutes))
  return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:28px 0;">
    <tr>
      <td align="left" style="border-top:1px solid ${C.border};border-bottom:1px solid ${C.border};padding:26px 0;">
        ${
          options.label
            ? `<p style="margin:0 0 10px 0;font-family:${F.sans};font-size:11px;font-weight:700;letter-spacing:1.2px;text-transform:uppercase;color:${C.textMuted};">${escapeHtml(options.label)}</p>`
            : ''
        }
        <div style="font-family:${F.mono};font-size:38px;line-height:1.1;font-weight:700;letter-spacing:10px;color:${C.primaryOrange};">
          ${escapeHtml(options.code)}
        </div>
        <p style="margin:12px 0 0 0;font-family:${F.sans};font-size:13px;color:${C.textSecondary};">
          Expires in <strong style="color:${C.textMain};">${minutes} minute${minutes === 1 ? '' : 's'}</strong> &middot; Single-use only
        </p>
      </td>
    </tr>
  </table>`
}

export function EmailSecurityNotice(message: string): string {
  return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:20px 0 24px 0;">
    <tr>
      <td style="border-left:2px solid ${C.primaryOrange};padding:2px 0 2px 14px;">
        <p style="margin:0;font-family:${F.sans};font-size:13.5px;line-height:1.65;color:${C.textSecondary};">
          <strong style="color:${C.textMain};">Security notice:</strong> ${escapeHtml(message)}
        </p>
      </td>
    </tr>
  </table>`
}
