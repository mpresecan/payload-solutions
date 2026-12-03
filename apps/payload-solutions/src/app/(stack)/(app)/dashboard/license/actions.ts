'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'

import { requireSession } from '@/lib/auth/session'
import { paths } from '@/lib/paths'
import { approveCliRequest, claimLicence, licenceState, normalizeUserCode, rotateLicenceKey } from '@/lib/pro-licence'

/** Claims the free alpha licence for the signed-in account. */
export async function claimLicenceAction() {
  const session = await requireSession(paths.dashboard.license)
  await claimLicence({ id: session.user.id, email: session.user.email })
  revalidatePath(paths.dashboard.license)
}

/** Replaces the licence key; the old one stops working. */
export async function rotateKeyAction() {
  const session = await requireSession(paths.dashboard.license)
  await rotateLicenceKey(session.user.id)
  revalidatePath(paths.dashboard.license)
}

/**
 * Approves a waiting terminal, claiming the licence first if the account has none: someone who
 * came here from `create-payload-stack` does both with one click.
 */
export async function approveTerminalAction(formData: FormData) {
  const code = normalizeUserCode(String(formData.get('code') ?? ''))
  const target = `${paths.proConnect}?code=${encodeURIComponent(code)}`
  const session = await requireSession(target)

  const licence = await claimLicence({ id: session.user.id, email: session.user.email })
  // No licence to hand over (the free period is closed, or this one was ended): leave the terminal
  // waiting and let the page say why.
  if (!licence || licenceState(licence) !== 'active') redirect(target)
  const approved = await approveCliRequest(code, session.user.id)
  redirect(`${target}&${approved ? 'done=1' : 'error=expired'}`)
}
