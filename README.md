# Afzali website: admin panel

The React app where the owner of hasamuddinafzali.com manages the website: posts, projects,
pages, CV, media, messages and settings.

It talks to the API, which lives in a separate private repository. Clone both next to each
other, in folders named `api` and `panel`.

## Stack

Vite, React 19, TypeScript, TanStack Router, Query and Table, Tailwind CSS 4, Radix UI,
react-hook-form with zod, CodeMirror 6, dnd-kit and Recharts.

## Local setup

You need Node 22 or newer. Start the API first (see its README), then:

```bash
corepack pnpm install && corepack pnpm dev
```

Open http://localhost:5173. To use other addresses, copy `.env.example` to `.env.local`.

## Scripts

| Command                    | What it does                                                   |
| -------------------------- | -------------------------------------------------------------- |
| `pnpm dev`                 | Development server                                             |
| `pnpm build`               | Type check and production build                                |
| `pnpm lint`, `pnpm format` | ESLint and Prettier                                            |
| `pnpm test`                | Unit tests                                                     |
| `pnpm e2e`                 | End to end and accessibility tests with the local API          |
| `pnpm gen:api`             | Recreates the typed API client from the API's OpenAPI document |
| `pnpm check:content`       | Writing and colour rules                                       |
| `sh scripts/e2e-stack.sh`  | End to end tests against the production Docker images          |

Run them with `corepack pnpm <command>`. The end to end tests need Docker, the .NET 10 SDK
(except the Docker stack run), the API repository and a browser:

```bash
corepack pnpm exec playwright install chromium && corepack pnpm e2e
```

## How it is organised

- `src/routes/`: one file for each screen.
- `src/features/`: editors, media library and other parts used by the screens.
- `src/components/`: layout and small UI components.
- `src/api/`: typed client, sign in session and generated types.

The access token is kept in memory only. The refresh token is an httpOnly cookie set by the
API. The preview never runs MDX.

## Docker and deploy

`Dockerfile` builds an nginx image that does not run as root and sends a strict content
security policy. `.github/workflows/docker.yml` publishes `ghcr.io/<owner>/afzali-admin`.
The API address is built in; set the repository variables `VITE_API_URL` and
`VITE_WEBSITE_URL` for other domains.

`.github/workflows/deploy.yml` updates the server only when the repository variable
`DEPLOY_ENABLED` is `true`. It needs the secrets `SSH_HOST`, `SSH_USER`, `SSH_KEY`,
`SSH_PORT` and `SSH_KNOWN_HOSTS`. The server setup is described in the API repository.

## CI

The secret `API_REPO_TOKEN` (a fine grained token with read access to the contents of the
API repository only) lets CI compare the API types with the API and run the end to end
tests. Without it, CI skips the end to end job and shows a warning.
