# siflo.app

The Siflo website: static, GitHub Pages, deployed on every merge to `main`. How the site is built, its pages and its tools: `README.md`. The app is the other repo, `~/code/guardia/siflo`.

## Copy

- Contact: `contact@siflo.app` written in plain text, `<span class="mail">contact@siflo.app</span>` (one click selects it), never a `mailto:` link, never another address (Paul, 2026-12-11).
- Ads: « publicité » / “ads”, not « annonces »; « annonces » only for climbing calls or admin announcements (Paul, 2026-12-11).
- Short copy and claims within what the released app does: `README.md`.

## Working

- One worktree per task: `git -C ~/code/guardia/siflo-site worktree add ../siflo-workdir/<name> -b <branch> origin/main`; remove it once its PR is merged.
- Before Paul merges a visible change, serve the worktree (`python3 -m http.server <port> --bind 127.0.0.1`) and open it for him; check FR and EN, desktop and 375 px. For 375 px use the built-in browser's mobile emulation (`resize_window` preset `mobile`), not a headless Chrome `--window-size`: headless Chrome does not go below about 500 px and crops the page (2026-12-15).
- After a change to a page or its strings: `python3 tools/activities.py`. After a change to `/reporters/` or `/organisateurs/`: `python3 tools/pdf.py` (re-prints their one-page PDFs and checks page count and language).
- Merge with `gh pr merge <n> --squash --delete-branch`: gh deletes the branch only once the merge succeeded. Never delete a PR's branch by hand before checking it says MERGED: a failed merge followed by a deletion closes the PR (PR 126, 2026-12-11).
- After a merge, check that a `pages build and deployment` run started on the merge commit (`gh run list --repo paulasquin/siflo-site --limit 1`). If none within two minutes (a GitHub 504 at merge time skipped it for PR 128, 2026-12-11), ask for one with `gh api -X POST repos/paulasquin/siflo-site/pages/builds`, then check the change on the live page.
- `main` moves often (other sessions): merge `origin/main` into the branch before merging, re-print PDFs after a conflict on them. After pushing that merge, wait until `gh pr view <n> --json mergeable,mergeStateStatus` says `MERGEABLE CLEAN` before `gh pr merge`: GitHub answers "not mergeable" while it recomputes (PR 135, 2026-12-15).
