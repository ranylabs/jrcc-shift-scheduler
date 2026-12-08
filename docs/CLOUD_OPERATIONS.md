# Cloud maintenance and publication

Use the private JRCC environment in Codex Cloud from the same ChatGPT account on mobile. Read PROJECT_CONTEXT.md and repository AGENTS.md first. Both repositories are mounted in this environment. The scheduler must use its full-app branch `codex/availability-import-20261206`; its default `main` is the legacy redirect only.

## Setup and tests

Calendar: `npm ci`, `npm test`, `npm run build`.
Scheduler: `npm ci`, `node cloud/prepare-web-config.cjs`, `npm test`, `npm run build:firebase`.
The scheduler's committed `cloud/firebase-web-config.json` contains only the public browser Firebase app configuration already delivered to every production browser. It is not a Google account or server credential. The preparation script writes an ignored local environment file; do not add that file to Git.

Rules suite (Java 21+, Firebase CLI 15.15.0): from the calendar directory run `npx --yes firebase-tools@15.15.0 emulators:exec --only firestore --project demo-jrcc-calendar --non-interactive "npm run test:rules"`. It uses a demo emulator on port 8087, never the real project. Tests are portable across Windows/Linux. For browser previews use a configured Cloud HTTP portal, with Vite bound to 0.0.0.0; use the isolated test fixtures rather than changing real staff data.

## Hosting publication with no desktop dependency

Each repository has `.github/workflows/jrcc-hosting.yml` (JRCC Hosting). Normal source-branch pushes run tests, production build and a read-only permission/site check. They DO NOT publish a website. The workflow's `check` mode does not create a Hosting release or modify database data.

For an owner-requested, tested fix, commit and push the source changes to the canonical source branch. To publish that exact commit, create a new unique tag named `jrcc-publish-YYYYMMDD-HHMMSS` and push ONLY that tag to its repository. The tag-triggered workflow runs the same tests/build, then deploys **Hosting only** to that repository's fixed site. It cannot publish the old redirect or another service through its command. Do not tag commits on scheduler main: it is not the application branch. Use `git tag <unique-tag> <tested-commit>` then `git push origin refs/tags/<unique-tag>`; never overwrite or reuse a publication tag.

Wait for the GitHub Actions run to succeed and verify the live page/build. A pushed tag or a running workflow is not a completed publication. GitHub's UI/API shows status and logs; if write credentials do not support Actions API access, the push/tag workflow still works through Git. Failed tests or authentication must stop publication. Source-code pushes alone are safe for this migration.

GitHub obtains short-lived Google credentials with OIDC. There are no service-account keys, personal Google refresh tokens or Firebase CLI login sessions in the cloud environment or repository. Each repository can impersonate only its corresponding Hosting publication account. The custom GCP role grants Hosting publication/read permissions; it does not grant Firestore data/rules, Authentication users, IAM, Cloud Functions or billing administration. The provider restricts the owner ID, exact repository IDs, workflow path and permitted branch/tag refs. Repository administrators can revoke it in GCP IAM / Workload Identity Federation.

Public workflow variables `JRCC_WORKLOAD_IDENTITY_PROVIDER` and `JRCC_HOSTING_SERVICE_ACCOUNT` name this identity configuration. They are identifiers, not secrets. Apps Script notification/deadline workers keep running in Google. Changing their code or shared Firestore rules is a separate authorized operation requiring a current-source review and appropriate owner access; Hosting publication credentials deliberately cannot overwrite them.

## Current migration

No new Hosting release, production data write, worker installation or paid service activation is part of migration verification. The existing two sites, data, notification triggers, scheduler marker appearance, PDF output and manual/automatic import behavior must remain unchanged. Check-only GitHub Actions runs validate tests/build and the new publication permissions. The environment is private to the owner. Source history and this handoff preserve context; the original desktop conversation remains intact.
