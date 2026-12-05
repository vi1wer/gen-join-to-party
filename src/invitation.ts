import { getVenue, type Venue, type VenueId } from './venues'

/** personal = именной (Приглашаю…), shared = один на всех (Приглашает…) */
export type InviteKind = 'personal' | 'shared'

export type InvitationData = {
  inviteKind: InviteKind
  guestName: string
  dateTime: string
  contactPhone: string
  contactName: string
  venueId: VenueId
}

/**
 * A5 portrait @ 300 dpi base, plus one footer line of bottom padding
 * so the site sits one line above the card edge.
 * 148 × 210 mm → 1748 × 2480 px (+ line gap)
 */
export const CARD_W = 1748
const DESIGN_H = 2480

/**
 * Layout is measured on the reference sample (724 × 1024 px).
 * All coordinates below are sample px: ink left / ink top / ink width.
 */
const SAMPLE_W = 724
const SAMPLE_H = 1024
const SX = CARD_W / SAMPLE_W
const SY = DESIGN_H / SAMPLE_H
const X = (v: number): number => v * SX
const Y = (v: number): number => v * SY
/** One footer text line — bottom margin under the site */
export const CARD_H = DESIGN_H + Y(17)

const PALETTE = {
  text: '#ffffff',
  soft: 'rgba(255,255,255,0.92)',
  gold: '#f9a602',
  line: 'rgba(255,255,255,0.75)',
  badgeGlyph: '#16233f',
}

/** Montserrat SemiBold — «ПРИГЛАШЕНИЕ» (жирность как на образце) */
const FONT_TITLE = 'Montserrat, sans-serif'
/** Rubik: 400 = Regular (ближе к образцу), 700 = Bold (жирный) */
const FONT_BODY = 'Rubik, sans-serif'
const MEDIUM = 400
const BOLD = 700
const TITLE = 600

type Assets = {
  bg: HTMLImageElement
  logo: HTMLImageElement
  icons: HTMLImageElement
  cta: HTMLImageElement
}

type Box = { x: number; y: number; w: number; h: number }
type Rect = { l: number; t: number; r: number; b: number }

/** Opaque content boxes inside the PNG assets (asset px) */
const LOGO_CONTENT: Box = { x: 20, y: 20, w: 1342, h: 847 }
const ICONS_CONTENT: Box = { x: 49, y: 16, w: 1005, h: 140 }
const CTA_CONTENT: Box = { x: 0, y: 0, w: 887, h: 320 }

let assets: Assets | null = null

async function loadImage(src: string): Promise<HTMLImageElement> {
  const img = new Image()
  img.src = src
  await img.decode()
  return img
}

export async function loadInvitationAssets(): Promise<void> {
  if (assets) return
  const bust = '?v=44'
  const base = import.meta.env.BASE_URL
  const [bg, logo, icons, cta] = await Promise.all([
    loadImage(`${base}bg.png${bust}`),
    loadImage(`${base}logo-use.png${bust}`),
    loadImage(`${base}icons-use.png${bust}`),
    loadImage(`${base}cta-use.png${bust}`),
  ])
  assets = { bg, logo, icons, cta }
}

export async function waitForFonts(): Promise<void> {
  if (!document.fonts) return
  await Promise.all([
    document.fonts.load(`${TITLE} 160px ${FONT_TITLE}`),
    document.fonts.load(`${BOLD} 60px ${FONT_BODY}`),
    document.fonts.load(`${MEDIUM} 60px ${FONT_BODY}`),
  ])
  await document.fonts.ready
}

function fontOf(weight: number, size: number, family = FONT_BODY): string {
  return `${weight} ${size}px ${family}`
}

function inkBox(ctx: CanvasRenderingContext2D, text: string, font: string) {
  ctx.font = font
  ctx.textAlign = 'left'
  const m = ctx.measureText(text)
  return {
    left: m.actualBoundingBoxLeft,
    right: m.actualBoundingBoxRight,
    ascent: m.actualBoundingBoxAscent,
    width: m.actualBoundingBoxLeft + m.actualBoundingBoxRight,
  }
}

/** Font size at which the ink of `text` is `inkW` sample px wide */
function sizeForInk(
  ctx: CanvasRenderingContext2D,
  text: string,
  weight: number,
  inkW: number,
  family = FONT_BODY,
): number {
  const probe = 200
  const box = inkBox(ctx, text, fontOf(weight, probe, family))
  return (probe * X(inkW)) / box.width
}

type Line = { size: number; baseline: number }

/** Size from the sample text width, baseline from the sample ink top */
function lineFromRef(
  ctx: CanvasRenderingContext2D,
  ref: string,
  weight: number,
  inkW: number,
  inkTop: number,
  family = FONT_BODY,
): Line {
  const size = sizeForInk(ctx, ref, weight, inkW, family)
  const box = inkBox(ctx, ref, fontOf(weight, size, family))
  return { size, baseline: Y(inkTop) + box.ascent }
}

/** Shrink so real (user) text never exceeds maxW canvas px */
function capToWidth(
  ctx: CanvasRenderingContext2D,
  text: string,
  weight: number,
  size: number,
  maxW: number,
  family = FONT_BODY,
): number {
  const box = inkBox(ctx, text, fontOf(weight, size, family))
  return box.width > maxW ? (size * maxW) / box.width : size
}

/** Ink starts at x; returns ink right edge */
function drawLeft(ctx: CanvasRenderingContext2D, text: string, font: string, x: number, baseline: number): number {
  const box = inkBox(ctx, text, font)
  ctx.fillText(text, x + box.left, baseline)
  return x + box.width
}

/** Ink ends at xRight */
function drawRight(ctx: CanvasRenderingContext2D, text: string, font: string, xRight: number, baseline: number): void {
  const box = inkBox(ctx, text, font)
  ctx.fillText(text, xRight - box.right, baseline)
}

/** Ink centered on cx */
function drawCenter(ctx: CanvasRenderingContext2D, text: string, font: string, cx: number, baseline: number): void {
  const box = inkBox(ctx, text, font)
  ctx.fillText(text, cx - box.width / 2 + box.left, baseline)
}

function drawCoverBackground(ctx: CanvasRenderingContext2D, img: HTMLImageElement, w: number, h: number): void {
  const scale = Math.max(w / img.width, h / img.height)
  const dw = img.width * scale
  const dh = img.height * scale
  ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh)

  // Tone bg.png (cyan-blue) to the sample's dark navy, darker toward the bottom
  ctx.save()
  ctx.globalCompositeOperation = 'color'
  ctx.fillStyle = 'rgb(18, 32, 62)'
  ctx.fillRect(0, 0, w, h)
  ctx.globalCompositeOperation = 'source-over'
  const shade = ctx.createLinearGradient(0, 0, 0, h)
  shade.addColorStop(0, 'rgba(0,0,0,0)')
  shade.addColorStop(1, 'rgba(0,0,0,0.2)')
  ctx.fillStyle = shade
  ctx.fillRect(0, 0, w, h)
  ctx.restore()
}

/** Fit the asset's content box into a sample rect (contained, centered) */
function drawContent(ctx: CanvasRenderingContext2D, img: HTMLImageElement, content: Box, rect: Rect): void {
  const s = Math.min(X(rect.r - rect.l) / content.w, Y(rect.b - rect.t) / content.h)
  const cx = X((rect.l + rect.r) / 2)
  const cy = Y((rect.t + rect.b) / 2)
  const dx = cx - (content.x + content.w / 2) * s
  const dy = cy - (content.y + content.h / 2) * s
  ctx.drawImage(img, dx, dy, img.width * s, img.height * s)
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.min(r, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + radius, y)
  ctx.arcTo(x + w, y, x + w, y + h, radius)
  ctx.arcTo(x + w, y + h, x, y + h, radius)
  ctx.arcTo(x, y + h, x, y, radius)
  ctx.arcTo(x, y, x + w, y, radius)
  ctx.closePath()
}

function drawFooter(ctx: CanvasRenderingContext2D, venue: Venue): void {
  ctx.fillStyle = PALETTE.line
  ctx.fillRect(X(60), Y(886), X(670 - 60), Y(2))

  // LASERLAND (обычный) + КАЗАНЬ (жирный)
  ctx.fillStyle = PALETTE.text
  const brand = lineFromRef(ctx, 'LASERLAND', MEDIUM, 142, 907)
  const brandRight = drawLeft(ctx, 'LASERLAND', fontOf(MEDIUM, brand.size), X(61), brand.baseline)
  drawLeft(ctx, 'КАЗАНЬ', fontOf(BOLD, brand.size), brandRight + X(10), brand.baseline)

  // Address: sample has one line; extra venue lines push phone/site down by one row each
  ctx.fillStyle = PALETTE.soft
  const addr = lineFromRef(ctx, 'Казань, проспект Ямашева, 115А', MEDIUM, 243, 935)
  const addrStep = Y(17)
  venue.addressLines.forEach((line, i) => {
    const size = capToWidth(ctx, line, MEDIUM, addr.size, X(500 - 60))
    drawLeft(ctx, line, fontOf(MEDIUM, size), X(60), addr.baseline + i * addrStep)
  })
  const extraRows = Math.max(0, venue.addressLines.length - 1) * addrStep

  ctx.fillStyle = PALETTE.text
  const phone = lineFromRef(ctx, '+7 (843) 211-06-99', MEDIUM, 155, 965)
  drawLeft(ctx, venue.phone, fontOf(MEDIUM, phone.size), X(60), phone.baseline + extraRows)

  const site = lineFromRef(ctx, 'KAZAN.LASER-LAND.RU', MEDIUM, 243, 966)
  drawRight(ctx, venue.site, fontOf(MEDIUM, site.size), X(669), site.baseline + extraRows)

  // Social rows: badge Ø21 at x 513–533, handle ink ends at 670
  const handle = lineFromRef(ctx, 'LASERLANDKZN', MEDIUM, 130, 913)
  const handleFont = fontOf(MEDIUM, handle.size)
  const badgeR = X(10.5)
  const badgeX = X(523)
  const drawBadge = (cy: number, glyph: (cx: number, cy: number) => void) => {
    ctx.fillStyle = 'rgba(255,255,255,0.95)'
    ctx.beginPath()
    ctx.arc(badgeX, cy, badgeR, 0, Math.PI * 2)
    ctx.fill()
    glyph(badgeX, cy)
  }

  drawBadge(Y(917), (cx, cy) => {
    ctx.fillStyle = PALETTE.badgeGlyph
    ctx.font = fontOf(BOLD, badgeR * 0.9)
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText('VK', cx, cy)
    ctx.textAlign = 'left'
    ctx.textBaseline = 'alphabetic'
  })
  ctx.fillStyle = PALETTE.soft
  drawRight(ctx, venue.vk, handleFont, X(670), handle.baseline)

  const igShift = Y(940 - 913)
  drawBadge(Y(946.5), (cx, cy) => {
    ctx.strokeStyle = PALETTE.badgeGlyph
    ctx.fillStyle = PALETTE.badgeGlyph
    ctx.lineWidth = badgeR * 0.12
    ctx.lineJoin = 'round'
    const s = badgeR * 0.58
    roundRectPath(ctx, cx - s, cy - s, s * 2, s * 2, s * 0.32)
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(cx, cy, s * 0.42, 0, Math.PI * 2)
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(cx + s * 0.5, cy - s * 0.5, s * 0.12, 0, Math.PI * 2)
    ctx.fill()
  })
  ctx.fillStyle = PALETTE.soft
  drawRight(ctx, venue.instagram, handleFont, X(670), handle.baseline + igShift)
}

export function renderInvitation(canvas: HTMLCanvasElement, data: InvitationData): void {
  if (!assets) return

  canvas.width = CARD_W
  canvas.height = CARD_H
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'

  const shared = data.inviteKind === 'shared'
  const guest = data.guestName.trim() || (shared ? 'Именинник' : 'Дорогой Друг')
  const when = data.dateTime.trim() || '25 октября в 17:00'
  const phone = (data.contactPhone.trim() || '+7(___)___-__-__').replace(/\s+/g, '')
  const host = data.contactName.trim() || 'Имя'
  const venue = getVenue(data.venueId)

  drawCoverBackground(ctx, assets.bg, CARD_W, CARD_H)
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'

  drawContent(ctx, assets.logo, LOGO_CONTENT, { l: 301, t: 36, r: 443, b: 125 })

  // Title: cap height 169–221 and width 74–657 — match both via letter spacing
  ctx.fillStyle = PALETTE.gold
  const titleText = 'ПРИГЛАШЕНИЕ'
  const probe = inkBox(ctx, titleText, fontOf(TITLE, 200, FONT_TITLE))
  const titleSize = (200 * Y(221 - 169)) / probe.ascent
  const titleFont = fontOf(TITLE, titleSize, FONT_TITLE)
  const natural = inkBox(ctx, titleText, titleFont)
  ctx.letterSpacing = `${(X(657 - 74) - natural.width) / (titleText.length - 1)}px`
  const titleBox = inkBox(ctx, titleText, titleFont)
  ctx.fillText(titleText, X(74) + titleBox.left, Y(169) + titleBox.ascent)
  ctx.letterSpacing = '0px'

  ctx.fillStyle = PALETTE.text
  const guestLine = lineFromRef(ctx, 'Дорогой Друг', MEDIUM, 452, 249)
  const guestSize = capToWidth(ctx, guest, MEDIUM, guestLine.size, X(667 - 67))
  drawCenter(ctx, guest, fontOf(MEDIUM, guestSize), X(361.5), guestLine.baseline)

  // Two-line invite, left edge 66–67, second line baseline +37
  // Shared («один на всех»): Приглашает; personal («именной»): Приглашаю
  const invite1 = shared
    ? 'Приглашает тебя на свой День рождения,'
    : 'Приглашаю тебя на свой День рождения,'
  const inv = lineFromRef(ctx, 'Приглашаю тебя на свой День рождения,', BOLD, 601, 335)
  const inviteSize = capToWidth(ctx, invite1, BOLD, inv.size, X(670 - 67))
  drawLeft(ctx, invite1, fontOf(BOLD, inviteSize), X(67), inv.baseline)
  const inv2Baseline = inv.baseline + Y(37)
  const boldRight = drawLeft(ctx, 'который состоится', fontOf(BOLD, inviteSize), X(66), inv2Baseline)
  const dateX = boldRight + X(20)
  const dateRefSize = sizeForInk(ctx, '25 октября в 17:00', MEDIUM, 261)
  const dateSize = capToWidth(ctx, when, MEDIUM, dateRefSize, X(670) - dateX)
  drawLeft(ctx, when, fontOf(MEDIUM, dateSize), dateX, inv2Baseline)

  // Half-line gap under the date/time; keep relative spacing of everything below
  ctx.save()
  ctx.translate(0, Y(37) * 0.5)

  const adventure = 'В LaserLand нас ждет космическое приключение,'
  const adv = lineFromRef(ctx, adventure, MEDIUM, 579, 435)
  drawLeft(ctx, adventure, fontOf(MEDIUM, adv.size), X(66), adv.baseline)

  // Icon strip: content 64–671 wide, glyph tops at ~478 (spacing matches the sample)
  const iconScale = X(671 - 64) / ICONS_CONTENT.w
  ctx.drawImage(
    assets.icons,
    X(64) - ICONS_CONTENT.x * iconScale,
    Y(475) - ICONS_CONTENT.y * iconScale,
    assets.icons.width * iconScale,
    assets.icons.height * iconScale,
  )

  const moreText = 'и многое другое!'
  const more = lineFromRef(ctx, moreText, MEDIUM, 192, 576)
  drawLeft(ctx, moreText, fontOf(MEDIUM, more.size), X(66), more.baseline)

  drawContent(ctx, assets.cta, CTA_CONTENT, { l: 93, t: 613, r: 630, b: 805 })

  // «По всем вопросам звоните:» + phone — host (gap 14 after colon)
  const contactLabel = 'По всем вопросам звоните:'
  const contact = lineFromRef(ctx, contactLabel, MEDIUM, 317, 847)
  const labelRight = drawLeft(ctx, contactLabel, fontOf(MEDIUM, contact.size), X(61), contact.baseline)
  const contactTail = `${phone} - ${host}`
  const tailX = labelRight + X(14)
  const tailRefSize = sizeForInk(ctx, '+7(___)___-__-__ - Имя', MEDIUM, 266)
  const tailSize = capToWidth(ctx, contactTail, MEDIUM, tailRefSize, X(670) - tailX)
  drawLeft(ctx, contactTail, fontOf(MEDIUM, tailSize), tailX, contact.baseline)

  drawFooter(ctx, venue)
  ctx.restore()
}

export function downloadCanvas(canvas: HTMLCanvasElement, filename: string): void {
  const link = document.createElement('a')
  link.download = filename
  link.href = canvas.toDataURL('image/png')
  link.click()
}

function canvasToPngFile(canvas: HTMLCanvasElement, filename: string): Promise<File> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error('Не удалось подготовить картинку'))
        return
      }
      resolve(new File([blob], filename, { type: 'image/png' }))
    }, 'image/png')
  })
}

/** Shares the invitation PNG via the system sheet (messengers on phone). */
export async function shareCanvas(canvas: HTMLCanvasElement, filename: string): Promise<'shared' | 'unsupported'> {
  const file = await canvasToPngFile(canvas, filename)
  const payload: ShareData = { files: [file] }
  if (typeof navigator.share !== 'function' || !navigator.canShare?.(payload)) {
    return 'unsupported'
  }
  try {
    await navigator.share(payload)
    return 'shared'
  } catch (error) {
    // User dismissed the sheet — not an error for the UI
    if (error instanceof DOMException && error.name === 'AbortError') {
      return 'shared'
    }
    throw error
  }
}

export function defaultData(): InvitationData {
  return {
    inviteKind: 'personal',
    guestName: '',
    dateTime: '',
    contactPhone: '',
    contactName: '',
    venueId: 'yamasheva',
  }
}
