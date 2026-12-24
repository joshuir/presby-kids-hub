# Children's Ministry website

Website and content manager for the Children's Ministry of the Presbyterian Church in La Bethel, Accra. Families find lessons, events and Bible games. Staff edit everything from `/admin`.

[Open the live site](https://presby-redesign.vercel.app)

![About page of the Children's Ministry website](docs/images/about.jpg)

## What it does

- **Families:** classes and weekly lessons, events calendar, blog, gallery, contact page and a clothing collection
- **Kids Zone:** Bible learning path, daily quiz, arcade games and 19 animated 3D mascots
- **Staff:** edit pages, lessons, teachers, events, games, products and design, with sub-admin accounts
- **Safety:** no child accounts, moderated comments, and analytics only after a visitor agrees

Some details on the site are still placeholders until the church confirms them: phone, email, social accounts, teachers and photos. Payments run in test mode only.

## How it fits together

```mermaid
flowchart LR
  F[Families] --> S[Static pages on Vercel]
  S -->|published content only| D[(Supabase database)]
  A[Staff at /admin] -->|sign in| U[Supabase sign-in]
  U --> D
  A --> E[Edge functions<br/>staff accounts, AI help]
  E --> D
  D -->|snapshot at build time| S
```

Pages are built ahead of time with a snapshot of the live content, so they open quickly and still show starter content if the database is asleep. Database rules decide what each person can read or change.

## Built with

Next.js 16 (static export), React 19, TypeScript, Tailwind CSS 4, Supabase, Three.js and GSAP. Hosted on Vercel.

## Run it on your computer

You need Node 24. No settings are required: the site uses a public, read-limited database key.

1. `npm install`
2. `npm run dev`, then open http://localhost:3000

| Command | Does |
| --- | --- |
| `npm run typecheck` and `npm run lint` | Check the code |
| `npm run build` | Builds the site into `out/` |
| `npm test` | Checks the built pages, links, security headers and that no private key is included |

Optional settings are listed in [.env.example](.env.example).

## Branches

`about-merge` is the current site and serves the live address. `main` is the older October version and stays as it is until the merge is approved. Start new work from `about-merge`.

## If something goes wrong

| Problem | Fix |
| --- | --- |
| Classes or lessons show starter content | Supabase pauses free projects after about a week without visits. Restore the project in the Supabase dashboard |
| A content change shows a moment after the page opens | Normal until the next deploy, which refreshes the snapshot |
| Sign-in links open the wrong address | Update the Site URL in Supabase, under Authentication |
| Animations are missing | Check motion under Site settings in `/admin` |

## More

- [CLAUDE.md](CLAUDE.md): full project record, design system, rules and change log
- [Report a security problem privately](https://github.com/joshuir/presby-kids-hub/security/policy)

All rights reserved. See [LICENSE](LICENSE). The church's name, crest and content belong to the church.
