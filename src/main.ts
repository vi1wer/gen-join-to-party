import 'flatpickr/dist/flatpickr.min.css'
import './style.css'
import {
  CARD_H,
  CARD_W,
  downloadCanvas,
  loadInvitationAssets,
  renderInvitation,
  shareCanvas,
  waitForFonts,
  type InvitationData,
  type InviteKind,
} from './invitation'
import {
  bindPartyDateTimePicker,
  formatRuDateTime,
  readPickerIso,
} from './dateTime'
import { bindRuPhoneMask, normalizeRuPhoneDigits } from './phoneMask'
import { VENUES, type VenueId } from './venues'

const app = document.querySelector<HTMLDivElement>('#app')
if (!app) throw new Error('#app not found')

app.innerHTML = `
  <div class="page">
    <header class="hero">
      <h1>Создайте приглашение на праздник</h1>
      <p>
        Введите данные и нажмите кнопку сохранить или поделиться,
        чтобы отправить готовую картинку другу.
      </p>
    </header>

    <div class="layout">
      <section class="panel">
        <h2>Данные приглашения</h2>
        <form class="form" id="invite-form">
          <div class="field">
            <label for="inviteKind">Тип приглашения</label>
            <select id="inviteKind" name="inviteKind" class="venue-select" required>
              <option value="" selected disabled>Именной или один на всех?</option>
              <option value="personal">Именной</option>
              <option value="shared">Один на всех</option>
            </select>
          </div>

          <div class="field">
            <label for="guestName" id="guestNameLabel">Имя гостя</label>
            <input id="guestName" name="guestName" type="text" maxlength="40"
              placeholder="Например: Маша" value="" autocomplete="off"
              enterkeyhint="next" />
          </div>

          <div class="field">
            <label for="dateTime">Дата и время</label>
            <input id="dateTime" name="dateTime" type="text"
              class="datetime-input" placeholder="Когда праздник?" required
              autocomplete="off" enterkeyhint="next" />
          </div>

          <div class="field">
            <label for="venueId">Адрес центра</label>
            <select id="venueId" name="venueId" class="venue-select" required>
              <option value="" selected disabled>Куда приезжать?</option>
              ${VENUES.map(
                (v) =>
                  `<option value="${v.id}">${escapeAttr(v.label)}</option>`,
              ).join('')}
            </select>
          </div>

          <div class="field">
            <label for="contactPhone">Телефон для связи</label>
            <input id="contactPhone" name="contactPhone" type="tel"
              value="" autocomplete="tel" inputmode="tel" maxlength="18"
              placeholder="+7 (___) ___-__-__" required enterkeyhint="next" />
          </div>

          <div class="field">
            <label for="contactName">Имя для связи</label>
            <input id="contactName" name="contactName" type="text" maxlength="24"
              placeholder="Например: Мама Юля" value="" autocomplete="name"
              enterkeyhint="done" />
          </div>

          <div class="actions">
            <button type="button" class="btn-primary" id="download-btn">
              Сохранить
            </button>
            <button type="button" class="btn-share" id="share-btn" title="Поделиться" aria-label="Поделиться">
              <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                <path
                  fill="currentColor"
                  d="M18 16.08c-.76 0-1.44.3-1.96.77L8.91 12.7c.05-.23.09-.46.09-.7s-.04-.47-.09-.7l7.05-4.11c.54.5 1.25.81 2.04.81 1.66 0 3-1.34 3-3s-1.34-3-3-3-3 1.34-3 3c0 .24.04.47.09.7L8.04 9.81C7.5 9.31 6.79 9 6 9c-1.66 0-3 1.34-3 3s1.34 3 3 3c.79 0 1.5-.31 2.04-.81l7.12 4.16c-.05.21-.08.43-.08.65 0 1.61 1.31 2.92 2.92 2.92s2.92-1.31 2.92-2.92-1.31-2.92-2.92-2.92z"
                />
              </svg>
            </button>
          </div>
          <p class="status" id="status" aria-live="polite" hidden></p>
        </form>
      </section>

      <section class="panel preview-panel">
        <div class="preview-wrap">
          <canvas id="preview" width="${CARD_W}" height="${CARD_H}"></canvas>
        </div>
      </section>
    </div>
  </div>
`

function escapeAttr(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
}

const inviteKindSelect = document.querySelector('#inviteKind') as HTMLSelectElement
const guestNameInput = document.querySelector('#guestName') as HTMLInputElement
const guestNameLabel = document.querySelector('#guestNameLabel') as HTMLLabelElement
const dateTimeInput = document.querySelector('#dateTime') as HTMLInputElement
const phoneInput = document.querySelector('#contactPhone') as HTMLInputElement
const venueSelect = document.querySelector('#venueId') as HTMLSelectElement

function readInviteKind(): InviteKind {
  return inviteKindSelect.value === 'shared' ? 'shared' : 'personal'
}

function syncInviteKindUi(): void {
  const shared = inviteKindSelect.value === 'shared'
  guestNameLabel.textContent = shared ? 'Имя именинника' : 'Имя гостя'
  guestNameInput.placeholder = shared ? 'Например: Гоша' : 'Например: Маша'
  inviteKindSelect.classList.toggle('is-placeholder', !inviteKindSelect.value)
}

function readForm(): InvitationData {
  const iso = readPickerIso(dateTimeInput)
  const venueValue = venueSelect.value
  return {
    inviteKind: inviteKindSelect.value ? readInviteKind() : 'personal',
    guestName: guestNameInput.value,
    dateTime: iso ? formatRuDateTime(iso) : '',
    contactPhone: phoneInput.value,
    contactName: (document.querySelector('#contactName') as HTMLInputElement).value,
    venueId: (venueValue || 'yamasheva') as VenueId,
  }
}

function setStatus(message: string, isError = false): void {
  const el = document.querySelector('#status') as HTMLParagraphElement
  if (!el) return
  el.textContent = message
  el.classList.toggle('error', isError)
  el.hidden = !message
}

function setFieldInvalid(el: HTMLElement, invalid: boolean): void {
  el.closest('.field')?.classList.toggle('is-invalid', invalid)
}

function validateRequired(): boolean {
  const kindOk = Boolean(inviteKindSelect.value)
  const dateOk = Boolean(readPickerIso(dateTimeInput))
  const venueOk = Boolean(venueSelect.value)
  const phoneOk = normalizeRuPhoneDigits(phoneInput.value).length === 11

  setFieldInvalid(inviteKindSelect, !kindOk)
  setFieldInvalid(dateTimeInput, !dateOk)
  setFieldInvalid(venueSelect, !venueOk)
  setFieldInvalid(phoneInput, !phoneOk)

  const missing: string[] = []
  if (!kindOk) missing.push('тип приглашения')
  if (!dateOk) missing.push('дату и время')
  if (!venueOk) missing.push('адрес центра')
  if (!phoneOk) missing.push('телефон для связи')

  if (!missing.length) {
    setStatus('')
    return true
  }

  const message =
    missing.length === 1
      ? `Укажите ${missing[0]}`
      : missing.length === 2
        ? `Укажите ${missing[0]} и ${missing[1]}`
        : `Укажите ${missing.slice(0, -1).join(', ')} и ${missing[missing.length - 1]}`
  setStatus(message, true)

  if (!kindOk) inviteKindSelect.focus()
  else if (!dateOk) dateTimeInput.focus()
  else if (!venueOk) venueSelect.focus()
  else phoneInput.focus()

  return false
}

const canvas = document.querySelector('#preview') as HTMLCanvasElement
const downloadBtn = document.querySelector('#download-btn') as HTMLButtonElement
const shareBtn = document.querySelector('#share-btn') as HTMLButtonElement

let ready = false
let renderTimer = 0

function refresh(): void {
  if (!ready) return
  renderInvitation(canvas, readForm())
}

function scheduleRefresh(): void {
  window.clearTimeout(renderTimer)
  renderTimer = window.setTimeout(refresh, 60)
}

function invitationFilename(): string {
  const guest = readForm().guestName.trim() || 'gost'
  const safe =
    guest
      .replace(/[^\p{L}\p{N}\-_ ]/gu, '')
      .trim()
      .replace(/\s+/g, '-') || 'priglashenie'
  return `priglashenie-${safe}.png`
}

function setBusy(busy: boolean): void {
  downloadBtn.disabled = busy
  shareBtn.disabled = busy
}

async function init(): Promise<void> {
  setBusy(true)
  setStatus('Загрузка макета…')
  try {
    await Promise.all([waitForFonts(), loadInvitationAssets()])
    ready = true
    refresh()
    setBusy(false)
    setStatus('')
  } catch (error) {
    console.error(error)
    setStatus('Не удалось загрузить макет', true)
  }
}

const datePicker = bindPartyDateTimePicker(dateTimeInput, () => {
  setFieldInvalid(dateTimeInput, false)
  scheduleRefresh()
})

// Desktop Enter / some keyboards: move guest → date explicitly
guestNameInput.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter') return
  e.preventDefault()
  dateTimeInput.focus()
  datePicker.open()
})

bindRuPhoneMask(phoneInput, () => {
  if (normalizeRuPhoneDigits(phoneInput.value).length === 11) {
    setFieldInvalid(phoneInput, false)
  }
  scheduleRefresh()
})

function syncSelectPlaceholder(select: HTMLSelectElement): void {
  select.classList.toggle('is-placeholder', !select.value)
}

syncInviteKindUi()
inviteKindSelect.addEventListener('change', () => {
  syncInviteKindUi()
  setFieldInvalid(inviteKindSelect, false)
  scheduleRefresh()
})

syncSelectPlaceholder(venueSelect)
venueSelect.addEventListener('change', () => {
  syncSelectPlaceholder(venueSelect)
  setFieldInvalid(venueSelect, false)
  scheduleRefresh()
})

for (const selector of ['#guestName', '#contactName']) {
  const input = document.querySelector(selector) as HTMLInputElement
  input.addEventListener('input', scheduleRefresh)
}

downloadBtn.addEventListener('click', () => {
  if (!validateRequired()) return
  refresh()
  downloadCanvas(canvas, invitationFilename())
  setStatus('Готово — файл скачан')
})

shareBtn.addEventListener('click', () => {
  void (async () => {
    if (!validateRequired()) return
    refresh()
    const filename = invitationFilename()
    try {
      const result = await shareCanvas(canvas, filename)
      if (result === 'unsupported') {
        downloadCanvas(canvas, filename)
        setStatus('Поделиться недоступно — файл скачан, отправьте из галереи', true)
        return
      }
      setStatus('Откройте мессенджер в меню «Поделиться»')
    } catch (error) {
      console.error(error)
      setStatus('Не удалось поделиться картинкой', true)
    }
  })()
})

void init()
