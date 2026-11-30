import { parseRichTextLink, RICH_TEXT_TOKEN } from '@/lib/rich-text'
import { GoogleAuth } from 'google-auth-library'

const CALENDAR_ID = process.env.GOOGLE_CALENDAR_ID ?? ''
const SERVICE_ACCOUNT_JSON = process.env.GOOGLE_SERVICE_ACCOUNT_JSON ?? ''
const TIMEZONE = 'America/Los_Angeles'
const API_BASE = 'https://www.googleapis.com/calendar/v3/calendars'

export function gcalEnabled(): boolean {
  return CALENDAR_ID !== '' && SERVICE_ACCOUNT_JSON !== ''
}

// Google event ids are base32hex: lowercase a-v and 0-9 only, min length 5. Keyed off
// the session's stable PK, so no stored column and edits keep their event.
export function sessionEventId(sessionIndex: number): string {
  return `lsession${sessionIndex}`
}

export type CalendarSession = {
  index: number
  startsAt: string // 'YYYY-MM-DD HH:MM:SS', club local
  endsAt: string // inclusive
  allDay: boolean
  location: string
}

export type CalendarLesson = {
  title: string
  description: string
  requirements: string
  instructors: string[]
  colorId?: string // Google's fixed palette; unset = calendar default
}

let auth: GoogleAuth | undefined
function getAuth(): GoogleAuth {
  auth ??= new GoogleAuth({
    credentials: JSON.parse(SERVICE_ACCOUNT_JSON),
    scopes: ['https://www.googleapis.com/auth/calendar'],
    // Workers' native fetch handles compressed Google token responses.
    clientOptions: { transporterOptions: { fetchImplementation: fetch } },
  })
  return auth
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

async function gcalFetch(path: string, init: RequestInit): Promise<Response> {
  const token = await getAuth().getAccessToken()
  const url = `${API_BASE}/${encodeURIComponent(CALENDAR_ID)}/events${path}`
  const headers = {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
    ...init.headers,
  }
  // Calendar's short-term quota rejects bursts (a resync touches many events at once).
  // Only rate-limit 403s retry; a permission 403 is terminal.
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(url, { ...init, headers })
    if (attempt >= 5 || (res.status !== 429 && res.status !== 403)) return res
    if (res.status === 403 && !/rateLimitExceeded/.test(await res.clone().text())) return res
    await sleep(2 ** attempt * 500 + Math.random() * 250)
  }
}

// Google's all-day end date is exclusive; lesson_sessions.endsAt is inclusive.
function nextDay(date: string): string {
  const d = new Date(`${date}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + 1)
  return d.toISOString().slice(0, 10)
}

function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

// Calendar renders the description as HTML, so the rich-text markers become
// tags and newlines become <br>. Of the tags used here, only b/i/s/br survive its sanitiser.
function richTextHtml(description: string): string {
  return description
    .split(RICH_TEXT_TOKEN)
    .map((part, i) => {
      const link = parseRichTextLink(part)
      if (link) return `${escapeHtml(link.label)} (${escapeHtml(link.href)})`
      const escaped = escapeHtml(part)
      if (i % 2 === 0) return escaped
      if (part.startsWith('[')) return escaped
      if (escaped.startsWith('**')) return `<b>${escaped.slice(2, -2)}</b>`
      if (escaped.startsWith('~~')) return `<s>${escaped.slice(2, -2)}</s>`
      return `<i>${escaped.slice(1, -1)}</i>`
    })
    .join('')
    .replace(/\n/g, '<br>')
}

function calendarDescriptionHtml(lesson: CalendarLesson): string {
  const { instructors } = lesson
  return [
    lesson.description && richTextHtml(lesson.description),
    instructors.length > 0 &&
      `<b>Instructor${instructors.length > 1 ? 's' : ''}:</b> ${escapeHtml(instructors.join(', '))}`,
    lesson.requirements && `<b>Requirements:</b> ${escapeHtml(lesson.requirements)}`,
  ]
    .filter(Boolean)
    .join('<br><br>')
}

function eventBody(lesson: CalendarLesson, session: CalendarSession) {
  const timePoint = session.allDay
    ? {
        start: { date: session.startsAt.slice(0, 10) },
        end: { date: nextDay(session.endsAt.slice(0, 10)) },
      }
    : {
        start: { dateTime: session.startsAt.replace(' ', 'T'), timeZone: TIMEZONE },
        end: { dateTime: session.endsAt.replace(' ', 'T'), timeZone: TIMEZONE },
      }
  return {
    id: sessionEventId(session.index),
    status: 'confirmed',
    summary: lesson.title,
    location: session.location,
    description: calendarDescriptionHtml(lesson),
    ...(lesson.colorId ? { colorId: lesson.colorId } : {}),
    ...timePoint,
  }
}

export async function upsertSessionEvent(
  lesson: CalendarLesson,
  session: CalendarSession,
): Promise<void> {
  if (!gcalEnabled()) return
  const body = JSON.stringify(eventBody(lesson, session))
  const id = sessionEventId(session.index)

  const res = await gcalFetch(`/${id}`, { method: 'PUT', body })
  if (res.ok) return
  if (res.status === 404 || res.status === 410) {
    const created = await gcalFetch('', { method: 'POST', body })
    if (created.status === 409) {
      const updated = await gcalFetch(`/${id}`, { method: 'PUT', body })
      if (!updated.ok) throw new Error(`gcal update ${updated.status}: ${await updated.text()}`)
    } else if (!created.ok) {
      throw new Error(`gcal insert ${created.status}: ${await created.text()}`)
    }
    return
  }
  throw new Error(`gcal update ${res.status}: ${await res.text()}`)
}

export async function deleteSessionEvent(sessionIndex: number): Promise<void> {
  if (!gcalEnabled()) return
  const res = await gcalFetch(`/${sessionEventId(sessionIndex)}`, { method: 'DELETE' })
  // Already gone is the desired end state.
  if (res.ok || res.status === 404 || res.status === 410) return
  throw new Error(`gcal delete ${res.status}: ${await res.text()}`)
}
