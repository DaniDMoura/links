# Links | Danilo Moura

Danilo Moura's personal links page

A minimal React and Vite page for sharing Danilo Moura's professional profiles and contact links.

## Prerequisites

- Node.js 20 or newer
- pnpm 10 or newer
- Docker with Docker Compose, optional

## Local setup with pnpm

```bash
corepack enable
pnpm install
pnpm dev
```

Open the local address printed by Vite, usually `http://localhost:5173`.

## Run locally with npm

npm is supported through the existing lockfile as an alternative package manager:

```bash
npm install
npm run dev
```

Open `http://localhost:5173`.

## Production setup

Create a production build:

```bash
pnpm install --frozen-lockfile
pnpm build
pnpm preview
```

Open `http://localhost:4173` to preview the generated `dist/` directory.

### Deploy to Vercel

1. Import the repository in Vercel.
2. Keep the framework preset as **Vite**.
3. Use `pnpm build` as the build command.
4. Use `dist` as the output directory.

### Deploy to any static host

Upload the contents of `dist/` after running `pnpm build`. The project can be hosted by Netlify, Cloudflare Pages, GitHub Pages, or another static hosting provider.

## Docker setup

Build and run the production image:

```bash
docker build -t danilo-moura-links .
docker run --rm -p 8080:80 danilo-moura-links
```

Open `http://localhost:8080`.

## Quality checks

This project currently provides linting and production compilation. It does not include a unit or end-to-end test suite yet.

Run lint checks:

```bash
pnpm lint
```

Run the production build:

```bash
pnpm build
```

Both checks should complete without errors before deployment.

## Available scripts

| Command | Description |
| --- | --- |
| `pnpm dev` | Starts the Vite development server |
| `pnpm build` | Runs TypeScript project builds and creates `dist/` |
| `pnpm lint` | Runs ESLint across the project |
| `pnpm preview` | Serves the production build locally |
