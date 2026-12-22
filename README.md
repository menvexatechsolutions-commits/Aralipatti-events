# Aralipatti Pongal Competitions

A web app for the Pongal competitions at Aralipatti village, Sivagangai — replacing the notebook
and printed sheets with digital winner entry, automatic rangoli judging, and a public page that is
both the invitation and the winner list.

**Event: 15–16 January 2027.**

## Documents

- [docs/01-intake.md](docs/01-intake.md) — how the event runs today, the five kinds of competition, decisions D1–D26, open items
- [docs/02-spec.md](docs/02-spec.md) — scope, roles, data model, flows, phasing
- [docs/04-setup.md](docs/04-setup.md) — what you need to do: Supabase, GitHub, Vercel, and the schema check
- [05-dry-run.md](docs/05-dry-run.md) — the rehearsal script, for the organising team
- [docs/03-build-plan.md](docs/03-build-plan.md) — nine phases from foundations to the dry run, with dates and a cut list
- [Prototype screens](https://claude.ai/artifact/Byn4SUpWFttK6Y88gyKKKc) — 10 of the 23 Phase 1 screens

## Running it

```
npm install
npm run dev        # http://localhost:3000
npm run build      # production build
npm run typecheck
```

`/` is the public shell, `/kit` is the component gallery used to check each piece against its
prototype artboard. Copy `.env.example` to `.env.local` and fill in the Supabase keys (Phase 1).

## Status

**Phase 0 done** (22 Dec): Next.js + TypeScript + Tailwind, design tokens, self-hosted Tamil and
Latin fonts, the Tamil/English dictionary with build-time parity checking, and the component kit.
Build passes. Supabase project and Vercel deployment still need your accounts — see the build plan.

Next: Phase 1, batch 1.1 — the schema migration.
