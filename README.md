# degenclubhouse.com, deploy folder

The built site (`public/`) and the nginx settings that serve it. Made for Coolify:

- Build pack: **Dockerfile**, port **80**, domain `https://degenclubhouse.com`.
- `public/` is a copy of `site/dist` from the project, without `_headers` (that file is for Cloudflare Pages; `nginx.conf` does the same job here).
- To update the site: rebuild the project (`npm test` in `site/`), copy `site/dist` over `public/`, push. Coolify redeploys.

Nothing paid is in this folder: the kits are delivered by the checkout tool, not by the site.
