import { ArrowRightIcon } from 'lucide-react'
import Link from 'next/link'

import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { requireSession } from '@/lib/auth/session'
import { billingReady } from '@/lib/env'
import { paths } from '@/lib/paths'
import { getLicence } from '@/lib/pro-licence'
import { getActiveOrganization } from '@/lib/tenancy'
import stack from '@/stack.config'

export const metadata = { title: 'Dashboard' }

export default async function DashboardPage() {
  const session = await requireSession(paths.dashboard.home)
  const organization = await getActiveOrganization()
  const licence = await getLicence(session.user.id)

  const firstName = session.user.name?.split(' ')[0] || session.user.email
  const showBilling = stack.features.billing && billingReady

  return (
    <>
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Welcome, {firstName}</h1>
        <p className="text-muted-foreground">
          {organization ? `You are working in ${organization.name}.` : `This is your ${stack.name} account.`}
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader>
            <CardDescription>Payload Stack Pro</CardDescription>
            <CardTitle className="text-xl">{licence ? 'Free licence' : 'Free during alpha and beta'}</CardTitle>
          </CardHeader>
          <CardContent>
            <Button asChild variant={licence ? 'outline' : 'default'} size="sm">
              <Link href={paths.dashboard.license}>
                {licence ? 'Install a vertical' : 'Claim your licence'}
                <ArrowRightIcon />
              </Link>
            </Button>
          </CardContent>
        </Card>

        {stack.features.organizations ? (
          <Card>
            <CardHeader>
              <CardDescription>Organization</CardDescription>
              <CardTitle className="truncate text-xl">{organization?.name ?? 'None selected'}</CardTitle>
            </CardHeader>
            <CardContent>
              <Button asChild variant="outline" size="sm">
                <Link href={paths.dashboard.organizationPeople}>
                  Invite people
                  <ArrowRightIcon />
                </Link>
              </Button>
            </CardContent>
          </Card>
        ) : null}

        {showBilling ? (
          <Card>
            <CardHeader>
              <CardDescription>Billing</CardDescription>
              <CardTitle className="text-xl">Plans and invoices</CardTitle>
            </CardHeader>
            <CardContent>
              <Button asChild variant="outline" size="sm">
                <Link
                  href={
                    stack.features.billingAttachedTo === 'organization'
                      ? paths.dashboard.organizationBilling
                      : paths.dashboard.billing
                  }
                >
                  Manage billing
                  <ArrowRightIcon />
                </Link>
              </Button>
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardHeader>
              <CardDescription>Account</CardDescription>
              <CardTitle className="text-xl">Security and sessions</CardTitle>
            </CardHeader>
            <CardContent>
              <Button asChild variant="outline" size="sm">
                <Link href={paths.dashboard.security}>
                  Review security
                  <ArrowRightIcon />
                </Link>
              </Button>
            </CardContent>
          </Card>
        )}
      </div>

      <Card className="border-dashed">
        <CardHeader>
          <CardTitle>Licences will appear here</CardTitle>
          <CardDescription>
            When Payload Stack Pro ships, your organization&apos;s licence and the verticals it unlocks will be listed
            on this page. Until then the free Payload Stack is one command away:{' '}
            <code className="rounded bg-muted px-1 py-0.5 text-xs">npx create-payload-stack@latest</code>
          </CardDescription>
        </CardHeader>
      </Card>
    </>
  )
}
