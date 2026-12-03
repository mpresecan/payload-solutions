import { CheckIcon } from 'lucide-react'

/**
 * The right half of the sign-in and sign-up screens: what the account is for.
 *
 * Always dark, whatever the visitor's theme, so the two halves read as form and statement. Every
 * line here is a claim about the product: keep it true when the product changes.
 */
const POINTS = [
  {
    title: 'Licences and billing in one place',
    body: 'Payload Stack Pro is bought, renewed and invoiced from this account.',
  },
  {
    title: 'You get the source',
    body: 'Pro verticals are installed into your project as code you own and can change, not as a hosted service.',
  },
  {
    title: 'Open source needs no account',
    body: 'Payload Stack and the plugins are MIT. Sign in only when you want Pro.',
  },
]

export function AuthAside() {
  return (
    <aside className="relative hidden overflow-hidden bg-zinc-950 text-zinc-50 lg:flex lg:flex-col lg:justify-between lg:p-12 xl:p-16">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-60 [background:radial-gradient(60%_50%_at_80%_0%,rgba(255,255,255,0.10),transparent_70%)]"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-[0.07] [background-image:linear-gradient(to_right,white_1px,transparent_1px),linear-gradient(to_bottom,white_1px,transparent_1px)] [background-size:56px_56px] [mask-image:linear-gradient(to_bottom,black,transparent_85%)]"
      />

      <div className="relative max-w-md">
        <p className="font-mono text-xs tracking-widest text-zinc-400 uppercase">Your account</p>
        <h2 className="mt-4 text-3xl leading-tight font-semibold tracking-tight text-balance xl:text-4xl">
          The SaaS layer for Payload CMS, and the products built on it.
        </h2>

        <ul className="mt-10 space-y-6">
          {POINTS.map((point) => (
            <li key={point.title} className="flex gap-4">
              <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-white/10 ring-1 ring-white/15">
                <CheckIcon className="size-3" />
              </span>
              <div>
                <p className="text-sm font-medium">{point.title}</p>
                <p className="mt-1 text-sm leading-relaxed text-zinc-400">{point.body}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>

      <div className="relative max-w-md">
        <p className="text-xs text-zinc-500">Start a project without an account:</p>
        <pre className="mt-2 overflow-x-auto rounded-lg border border-white/10 bg-white/5 px-4 py-3 font-mono text-sm text-zinc-200">
          <span className="text-zinc-500 select-none">$ </span>npx create-payload-stack@latest
        </pre>
      </div>
    </aside>
  )
}
