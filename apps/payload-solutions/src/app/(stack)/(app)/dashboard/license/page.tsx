import { ArrowRightIcon, CheckIcon } from 'lucide-react'
import Link from 'next/link'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { requireSession } from '@/lib/auth/session'
import { paths } from '@/lib/paths'
import { PRO_AVAILABLE, PRO_OFFER, PRO_VERTICALS } from '@/lib/pro'
import { freeLicencesOpen, getLicence, licenceState } from '@/lib/pro-licence'

import { claimLicenceAction, rotateKeyAction } from './actions'
import { CopyField } from './key-field'

export const metadata = { title: 'Pro licence' }

const INCLUDED = [
  'Every Pro vertical, starting with AI chat',
  'The source code, installed into your project',
  'Use in your own products and in client work',
  'Valid through the alpha and beta',
]

const ENDED: Record<string, string> = {
  revoked: 'This licence has been revoked. Write to us if that is a mistake.',
  expired: 'This licence has reached its end date.',
  'free-period-ended':
    'The free alpha and beta period is over, and the free licence ended with it. A paid licence is needed to download verticals and updates.',
}

export default async function LicencePage() {
  const session = await requireSession(paths.dashboard.license)
  const licence = await getLicence(session.user.id)

  if (!licence && !freeLicencesOpen()) {
    return (
      <>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Payload Stack Pro</h1>
          <p className="text-muted-foreground">
            The free alpha and beta offer has ended. Paid licences are not on sale yet.
          </p>
        </div>
        <Button asChild variant="outline" size="sm" className="w-fit">
          <Link href="/pro">See the Pro page</Link>
        </Button>
      </>
    )
  }

  if (!licence) {
    return (
      <>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Payload Stack Pro</h1>
          <p className="text-muted-foreground">
            Finished products that install into a Payload Stack project as code you own.
          </p>
        </div>

        <Card className="max-w-xl">
          <CardHeader>
            <div className="flex items-center gap-2">
              <Badge>{PRO_OFFER.label}</Badge>
              <span className="text-xs text-muted-foreground">Limited-time offer</span>
            </div>
            <CardTitle className="mt-3 text-3xl">
              €0{' '}
              <span className="text-base font-normal text-muted-foreground">
                alpha and beta licence
              </span>
            </CardTitle>
            <CardDescription>{PRO_OFFER.note} No card is asked for.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <ul className="space-y-2 text-sm">
              {INCLUDED.map((item) => (
                <li key={item} className="flex gap-2">
                  <CheckIcon className="mt-0.5 size-4 shrink-0" />
                  {item}
                </li>
              ))}
            </ul>
            <form action={claimLicenceAction}>
              <Button type="submit" size="lg" className="w-full">
                Claim free licence
                <ArrowRightIcon />
              </Button>
            </form>
            <p className="text-xs text-muted-foreground">
              By claiming you accept the{' '}
              <Link href="/docs/payload-stack-pro/licence" className="underline underline-offset-2">
                licence terms
              </Link>
              .
            </p>
          </CardContent>
        </Card>
      </>
    )
  }

  const state = licenceState(licence)
  const active = state === 'active'

  return (
    <>
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Pro licence</h1>
        <p className="text-muted-foreground">
          {active
            ? 'Your licence is active. Install a vertical with one of the commands below.'
            : ENDED[state]}
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardDescription>Licence</CardDescription>
            <CardTitle className="flex items-center gap-2 text-xl">
              Free{' '}
              <Badge variant={active ? 'default' : 'destructive'}>
                {active ? 'Active' : 'Ended'}
              </Badge>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-1 text-sm text-muted-foreground">
            <p>Alpha and beta, €0.</p>
            <p>
              Claimed{' '}
              {new Date(licence.claimedAt).toLocaleDateString('en-GB', {
                day: 'numeric',
                month: 'long',
                year: 'numeric',
              })}
              .
            </p>
            <p>
              {licence.expiresAt
                ? `Valid until ${new Date(licence.expiresAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}.`
                : active
                  ? 'Ends when Pro leaves beta; a paid licence is needed after that.'
                  : null}
            </p>
          </CardContent>
        </Card>

        {active && (
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardDescription>Start a new project with a vertical</CardDescription>
              <CardTitle className="text-xl">One command</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <CopyField value="npx create-payload-stack@latest" label="scaffold command" />
              <p className="text-sm text-muted-foreground">
                Its last question offers the Pro verticals and signs this account in through your
                browser.
              </p>
            </CardContent>
          </Card>
        )}
      </div>

      {active && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardDescription>Add to an existing project</CardDescription>
              <CardTitle className="text-xl">Verticals</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {PRO_VERTICALS.map((vertical) => {
                const available = PRO_AVAILABLE.includes(vertical.value)
                return (
                  <div key={vertical.value} className="space-y-2">
                    <div className="flex items-center justify-between gap-3">
                      <p className="text-sm font-medium">{vertical.label}</p>
                      <Badge variant={available ? 'default' : 'outline'}>
                        {available ? 'Alpha' : 'Planned'}
                      </Badge>
                    </div>
                    {available && (
                      <CopyField
                        value={`npx create-payload-stack@latest pro add ${vertical.value}`}
                        label={`${vertical.label} install command`}
                      />
                    )}
                  </div>
                )
              })}
              <Button asChild variant="outline" size="sm">
                <Link href="/docs/payload-stack-pro">
                  Read the documentation
                  <ArrowRightIcon />
                </Link>
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardDescription>For CI and machines without a browser</CardDescription>
              <CardTitle className="text-xl">Licence key</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <CopyField value={licence.key} secret label="licence key" />
              <p className="text-sm text-muted-foreground">
                Set it as <code className="font-mono">PAYLOAD_STACK_PRO_KEY</code>. Anyone with the
                key can download Pro in your name, so keep it out of your repository.
              </p>
              <form action={rotateKeyAction}>
                <Button type="submit" variant="outline" size="sm">
                  Generate a new key
                </Button>
              </form>
              <p className="text-xs text-muted-foreground">
                The current key stops working as soon as a new one is generated.
              </p>
            </CardContent>
          </Card>
        </div>
      )}
    </>
  )
}
