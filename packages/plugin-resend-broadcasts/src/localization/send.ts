import { APIError } from 'payload'

import type { CampaignContext } from '../campaigns.js'
import type { CampaignBroadcast, CampaignDoc, ListDoc, SanitizedLocalization } from '../types.js'

import {
  assertSendable,
  campaignList,
  hasCopy,
  loadCampaign,
  LOCKED_STATUSES,
  renderFor,
  scheduleTime,
  senders,
  writeCampaign,
} from '../campaigns.js'
import { isNotFound } from '../resend/client.js'
import { findSource } from '../sources/subscriber.js'
import { eachSubscriber } from '../sync/resync.js'
import { localeLabel } from './locales.js'

/** A broadcast Resend has and will (or did) send: never created twice for the same language. */
const HANDED_OVER = new Set(['queued', 'sent'])

/**
 * Subscribed members of a list per language, read from Payload now (not from the last sync), so a
 * send never misses a language that gained its first reader since.
 */
export async function membersByLocale(
  ctx: CampaignContext,
  list: ListDoc,
): Promise<Map<string, number>> {
  const counts = new Map<string, number>()
  const source = findSource(ctx.options, list.source)
  if (!source) {
    throw new APIError(`The list's source "${list.source}" is no longer configured.`, 400, undefined, true)
  }
  await eachSubscriber(ctx, source, list, (subscriber) => {
    if (subscriber.subscribed && subscriber.locale) {
      counts.set(subscriber.locale, (counts.get(subscriber.locale) ?? 0) + 1)
    }
  })
  return counts
}

/** Where each language of a campaign stands: written or not, and how many readers it has. */
export async function campaignLanguages(
  ctx: CampaignContext,
  id: number | string,
  list: ListDoc | null,
): Promise<Array<{ code: string; label: string; readers: null | number; translated: boolean }>> {
  const localization = ctx.options.localization!
  const counts = list ? await membersByLocale(ctx, list) : null
  const out = []
  for (const { code, label } of localization.locales) {
    const copy = await loadCampaign(ctx, id, { fallback: false, locale: code })
    out.push({
      code,
      label,
      readers: counts ? (counts.get(code) ?? 0) : null,
      translated: hasCopy(copy),
    })
  }
  return out
}

const describe = (localization: SanitizedLocalization, code: string) =>
  `${localeLabel(localization, code)} (${code})`

/**
 * Send a localized campaign: one Resend broadcast per language that has readers in the list, each
 * rendered in that language and sent to the list's segment for it. Nothing is sent unless every
 * one of those languages is written. All broadcasts are created as drafts first, so a failure there
 * sends nothing; only then are they sent (or scheduled) one after another. A retry after a failed
 * send skips the languages Resend already has.
 */
export async function sendLocalizedCampaign(
  ctx: CampaignContext,
  id: number | string,
  { scheduledAt }: { scheduledAt?: Date | string } = {},
): Promise<CampaignDoc> {
  const localization = ctx.options.localization!
  const campaign = await loadCampaign(ctx, id)
  if (LOCKED_STATUSES.has(campaign.status ?? 'draft')) {
    throw new APIError(`This campaign is already ${campaign.status}.`, 409, undefined, true)
  }
  const list = campaignList(campaign)
  if (!list) {
    throw new APIError('Choose a list before sending.', 400, undefined, true)
  }
  const when = scheduleTime(scheduledAt)

  const done = (campaign.broadcasts ?? []).filter((b) => HANDED_OVER.has(b.status ?? ''))
  const counts = await membersByLocale(ctx, list)
  const targets = localization.locales
    .map((l) => l.code)
    .filter((code) => (counts.get(code) ?? 0) > 0 && !done.some((b) => b.locale === code))
  if (!targets.length) {
    throw new APIError(
      done.length
        ? 'Every language of this campaign has already been handed to Resend.'
        : `Nobody in "${list.name}" is subscribed yet.`,
      400,
      undefined,
      true,
    )
  }

  const segments = new Map((list.localeSegments ?? []).map((s) => [s.locale, s.segmentId]))
  const noSegment = targets.filter((code) => !segments.get(code))
  if (noSegment.length) {
    throw new APIError(
      `The list "${list.name}" has no Resend segment for ${noSegment.map((c) => describe(localization, c)).join(', ')} yet. Resync it first.`,
      400,
      undefined,
      true,
    )
  }

  // Every language is checked and rendered before Resend hears of any of them.
  const copies = new Map<string, CampaignDoc>()
  const missing: string[] = []
  for (const code of targets) {
    const copy = await loadCampaign(ctx, id, { fallback: false, locale: code })
    if (hasCopy(copy)) {
      copies.set(code, copy)
    } else {
      const readers = counts.get(code) ?? 0
      missing.push(`${describe(localization, code)}, ${readers} ${readers === 1 ? 'reader' : 'readers'}`)
    }
  }
  if (missing.length) {
    throw new APIError(
      `Write or translate the campaign into every language its readers read before sending. Missing: ${missing.join('; ')}.`,
      400,
      undefined,
      true,
    )
  }
  const rendered = new Map<string, Awaited<ReturnType<typeof renderFor>>>()
  for (const code of targets) {
    const result = await renderFor(ctx, copies.get(code)!, { locale: code, mode: 'broadcast' })
    assertSendable(ctx, result, describe(localization, code))
    rendered.set(code, result)
  }
  const { from, replyTo } = await senders(ctx, campaign)

  // Drafts left by an earlier failed attempt are replaced.
  for (const stale of (campaign.broadcasts ?? []).filter((b) => !HANDED_OVER.has(b.status ?? ''))) {
    await removeDraft(ctx, stale.broadcastId)
  }

  const created: CampaignBroadcast[] = []
  try {
    for (const code of targets) {
      const email = rendered.get(code)!
      const draft = await ctx.client.call('create broadcast', (r) =>
        r.broadcasts.create({
          name: `${campaign.name} (${code})`,
          from,
          html: email.html,
          previewText: email.preheader,
          replyTo,
          segmentId: segments.get(code)!,
          subject: email.subject,
          text: email.text,
        } as never),
      )
      created.push({
        broadcastId: draft.id,
        locale: code,
        recipients: counts.get(code) ?? 0,
        status: 'draft',
      })
    }
  } catch (error) {
    for (const draft of created) {
      await removeDraft(ctx, draft.broadcastId)
    }
    await writeCampaign(ctx, campaign.id, {
      broadcasts: done,
      lastError: error instanceof Error ? error.message : String(error),
      status: 'failed',
    })
    throw error
  }

  const failures: string[] = []
  for (const broadcast of created) {
    try {
      await ctx.client.call('send broadcast', (r) =>
        r.broadcasts.send(broadcast.broadcastId, when ? { scheduledAt: when } : {}),
      )
      broadcast.status = 'queued'
    } catch (error) {
      failures.push(
        `${describe(localization, broadcast.locale)}: ${error instanceof Error ? error.message : String(error)}`,
      )
    }
  }

  const broadcasts = [...done, ...created]
  if (failures.length) {
    const sent = broadcasts.filter((b) => HANDED_OVER.has(b.status ?? ''))
    await writeCampaign(ctx, campaign.id, {
      broadcasts,
      lastError: `${sent.length ? `Handed to Resend: ${sent.map((b) => b.locale).join(', ')}. ` : ''}Not sent: ${failures.join('; ')}. Send again to retry only those languages.`,
      scheduledAt: when ?? null,
      status: 'failed',
    })
    throw new APIError(`Some languages were not sent. ${failures.join('; ')}`, 502, undefined, true)
  }
  return writeCampaign(ctx, campaign.id, {
    broadcastId: null,
    broadcasts,
    lastError: null,
    scheduledAt: when ?? null,
    sentAt: null,
    status: when ? 'scheduled' : 'sending',
  })
}

async function removeDraft(ctx: CampaignContext, broadcastId: string) {
  try {
    await ctx.client.call('delete draft broadcast', (r) => r.broadcasts.remove(broadcastId))
  } catch (error) {
    if (!isNotFound(error)) {
      ctx.payload.logger.warn({
        err: error,
        msg: '[plugin-resend-broadcasts] Could not delete a draft broadcast.',
      })
    }
  }
}

/** Cancel every scheduled language and return the campaign to draft. */
export async function cancelLocalizedCampaign(
  ctx: CampaignContext,
  id: number | string,
): Promise<CampaignDoc> {
  const campaign = await loadCampaign(ctx, id)
  const queued = (campaign.broadcasts ?? []).filter((b) => b.status === 'queued')
  if (campaign.status !== 'scheduled' || !queued.length) {
    throw new APIError('Only a scheduled campaign can be cancelled.', 409, undefined, true)
  }
  const failures: string[] = []
  for (const broadcast of queued) {
    try {
      await ctx.client.call('cancel broadcast', (r) => r.broadcasts.cancel(broadcast.broadcastId))
      broadcast.status = 'cancelled'
      await removeDraft(ctx, broadcast.broadcastId)
    } catch (error) {
      failures.push(`${broadcast.locale}: ${error instanceof Error ? error.message : String(error)}`)
    }
  }
  if (failures.length) {
    // Whatever could not be cancelled is probably on its way already: record where things stand.
    await writeCampaign(ctx, campaign.id, { broadcasts: campaign.broadcasts })
    await refreshLocalizedCampaign(ctx, id)
    throw new APIError(`Could not cancel ${failures.join('; ')}.`, 502, undefined, true)
  }
  return writeCampaign(ctx, campaign.id, {
    broadcastId: null,
    broadcasts: [],
    lastError: null,
    scheduledAt: null,
    status: 'draft',
  })
}

/** Ask Resend where each language's broadcast is, and derive the campaign's status from them. */
export async function refreshLocalizedCampaign(
  ctx: CampaignContext,
  id: number | string,
): Promise<CampaignDoc> {
  const campaign = await loadCampaign(ctx, id)
  const broadcasts = (campaign.broadcasts ?? []).map((b) => ({ ...b }))
  if (!broadcasts.some((b) => b.status === 'queued')) {
    return campaign
  }
  let latestSent = ''
  let scheduled = false
  for (const broadcast of broadcasts.filter((b) => b.status === 'queued')) {
    try {
      const remote = (await ctx.client.call('get broadcast', (r) =>
        r.broadcasts.get(broadcast.broadcastId),
      )) as { scheduled_at: null | string; sent_at: null | string; status: string }
      if (remote.status === 'sent') {
        broadcast.status = 'sent'
        const sentAt = remote.sent_at ?? new Date().toISOString()
        latestSent = sentAt > latestSent ? sentAt : latestSent
      } else if (remote.status === 'draft') {
        broadcast.status = 'cancelled' // cancelled from the Resend dashboard
      } else if (remote.scheduled_at && new Date(remote.scheduled_at).getTime() > Date.now()) {
        scheduled = true
      }
    } catch (error) {
      if (!isNotFound(error)) {
        throw error
      }
      broadcast.status = 'missing'
    }
  }

  const queued = broadcasts.some((b) => b.status === 'queued')
  const sent = broadcasts.filter((b) => b.status === 'sent')
  if (queued) {
    return writeCampaign(ctx, campaign.id, {
      broadcasts,
      status: scheduled ? 'scheduled' : 'sending',
    })
  }
  if (sent.length) {
    const lost = broadcasts.filter((b) => b.status !== 'sent')
    return writeCampaign(ctx, campaign.id, {
      broadcasts,
      lastError: lost.length
        ? `Not delivered in ${lost.map((b) => b.locale).join(', ')}: the broadcast was cancelled or deleted in Resend.`
        : null,
      sentAt: latestSent || new Date().toISOString(),
      status: 'sent',
    })
  }
  return writeCampaign(ctx, campaign.id, {
    broadcasts: [],
    lastError: 'Every broadcast was cancelled or deleted in Resend.',
    scheduledAt: null,
    status: 'draft',
  })
}
