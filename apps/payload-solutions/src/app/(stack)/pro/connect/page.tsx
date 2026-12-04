import { CheckCircle2Icon, TerminalIcon } from 'lucide-react'
import Link from 'next/link'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { StackLogo } from '@/components/stack-logo'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { requireSession } from '@/lib/auth/session'
import { paths } from '@/lib/paths'
import { PRO_OFFER } from '@/lib/pro'
import {
  findCliRequest,
  freeLicencesOpen,
  getLicence,
  licenceState,
  normalizeUserCode,
} from '@/lib/pro-licence'

import { approveTerminalAction } from '@/app/(stack)/(app)/dashboard/license/actions'

export const metadata = { title: 'Connect your terminal' }

type Props = { searchParams: Promise<{ code?: string; done?: string; error?: string }> }

/**
 * Where `create-payload-stack` and `create-payload-stack pro login` send the browser. One click claims
 * the licence (if the account has none) and hands it to the waiting terminal.
 */
function Shell({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-dvh flex-col items-center gap-6 p-6 pt-16">
      <StackLogo />
      {children}
    </main>
  )
}

export default async function CliApprovePage({ searchParams }: Props) {
  const { code: rawCode, done, error } = await searchParams
  const code = rawCode ? normalizeUserCode(rawCode) : ''
  const session = await requireSession(
    code ? `${paths.proConnect}?code=${encodeURIComponent(code)}` : paths.proConnect,
  )

  if (done) {
    return (
      <Shell>
        <Card className="w-full max-w-md text-center">
          <CardHeader>
            <CheckCircle2Icon className="mx-auto size-10" />
            <CardTitle className="mt-2 text-xl">Terminal connected</CardTitle>
            <CardDescription>
              Go back to your terminal. It continues by itself; you can close this tab.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild variant="outline" size="sm">
              <Link href={paths.dashboard.license}>See your licence</Link>
            </Button>
          </CardContent>
        </Card>
      </Shell>
    )
  }

  const request = code ? await findCliRequest(code) : null
  const usable = request?.status === 'pending'

  if (!usable || error) {
    return (
      <Shell>
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle className="text-xl">This code is no longer valid</CardTitle>
            <CardDescription>
              Codes last ten minutes and work once. Run the command again in your terminal to get a
              new one.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild variant="outline" size="sm">
              <Link href={paths.dashboard.license}>Go to your licence</Link>
            </Button>
          </CardContent>
        </Card>
      </Shell>
    )
  }

  const licence = await getLicence(session.user.id)
  const blocked = licence ? licenceState(licence) !== 'active' : !freeLicencesOpen()

  if (blocked) {
    return (
      <Shell>
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle className="text-xl">No licence to connect</CardTitle>
            <CardDescription>
              {licence
                ? 'The licence on this account has ended, so it cannot be used to install Payload Stack Pro.'
                : 'The free alpha and beta offer has ended, and this account has no licence.'}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild variant="outline" size="sm">
              <Link href={paths.dashboard.license}>Go to your licence</Link>
            </Button>
          </CardContent>
        </Card>
      </Shell>
    )
  }

  return (
    <Shell>
      <Card className="w-full max-w-md">
        <CardHeader>
          <TerminalIcon className="size-8" />
          <CardTitle className="mt-2 text-xl">Connect your terminal</CardTitle>
          <CardDescription>
            A terminal{request.client ? ` (${request.client})` : ''} is asking to install Payload
            Stack Pro as {session.user.email}.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="rounded-lg border bg-muted/40 p-4 text-center">
            <p className="text-xs text-muted-foreground">
              Check that your terminal shows this code
            </p>
            <p className="mt-1 font-mono text-2xl font-semibold tracking-[0.2em]">{code}</p>
          </div>

          {!licence && (
            <div className="rounded-lg border p-4 text-sm">
              <div className="flex items-center gap-2">
                <Badge>{PRO_OFFER.label}</Badge>
                <span className="font-medium">€0 alpha and beta licence</span>
              </div>
              <p className="mt-2 text-muted-foreground">
                You have no licence yet. Continuing claims the free licence for this account.{' '}
                {PRO_OFFER.note}
              </p>
            </div>
          )}

          <form action={approveTerminalAction}>
            <input type="hidden" name="code" value={code} />
            <Button type="submit" size="lg" className="w-full">
              {licence ? 'Connect this terminal' : 'Claim free licence and connect'}
            </Button>
          </form>
          <p className="text-xs text-muted-foreground">
            Only continue if you started this from your own terminal. If someone sent you this link,
            close the page.
          </p>
        </CardContent>
      </Card>
    </Shell>
  )
}
