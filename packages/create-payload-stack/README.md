# create-payload-stack

Scaffold a SaaS on Payload CMS in one command.

```bash
npx create-payload-stack@latest
```

Twelve prompts: project name, database (PostgreSQL, MongoDB, SQLite, Vercel Postgres), connection string, sign-in methods, organizations, billing, media storage (skip for local disk, or Vercel Blob, AWS S3, Cloudflare R2, Azure Blob Storage, Google Cloud Storage, Uploadthing), transactional emails (edit copy in the Payload admin, or keep React Email components in code) cookie consent (banner with audited legal pages, or plain legal pages), scheduled actions and what runs them, and the coding agents you use (Claude Code, Codex, Cursor: task skills and MCP servers on top of `AGENTS.md`). The CLI downloads [Payload Stack](https://payloadstack.com), writes your answers into `src/stack.config.ts`, swaps the Payload database adapter, wires the storage adapter into `payload.config.ts`, generates `.env` with fresh secrets, installs dependencies and initializes git.

```bash
# non-interactive
npx create-payload-stack@latest ridgeline -d postgres --auth email-password,magic-link,passkey --social github --billing organization --storage vercel-blob --emails --consent --agents claude,cursor -y
```

Run `npx create-payload-stack@latest --help` for every flag. Documentation: https://payload.solutions/docs/payload-stack

## Development

```bash
pnpm --filter create-payload-stack build
node packages/create-payload-stack/dist/index.js my-app --local-template templates/payload-stack --no-install
pnpm --filter create-payload-stack test
```

MIT. A [payload.solutions](https://payload.solutions) project.

## Payload Stack Pro

The last question offers the [Payload Stack Pro](https://payload.solutions/pro) verticals: finished products (the first is an AI chat app) installed on top of the scaffold as source code you own. Picking one opens payload.solutions in your browser to sign in with GitHub and claim a licence, which is free while Pro is in alpha.

For a project that already exists:

```bash
npx create-payload-stack@latest pro add ai-chat
```

This package holds no Pro code; the verticals are downloaded with your licence and are licensed separately. Docs: https://payload.solutions/docs/payload-stack-pro
