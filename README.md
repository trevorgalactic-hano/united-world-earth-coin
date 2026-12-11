# United World Earth Coin — Wallet Site

The standalone wallet site for **coin.unitedworldearth.com**, a sibling of the
main United World Earth site (the fleet pattern: one GitHub Pages custom
domain per repo).

**Its home page IS the wallet:** the sign-in gate (Supabase Auth on the same
project as the main site, `ybfqhbbpntfsvzkixrmd` — email + password, the email
is the login), then the member's full wallet: balance, the live mining desk,
the hash-chained ledger with its chain-verified indicator, and wallet-to-wallet
sends with the photographic seal. It reads and writes the SAME tables as the
main site (`uwe_members`, `uwe_wallets`, `uwe_ledger` via the functions in
`../uwe-members.sql`), so a balance is identical at both addresses. The shared
client is the same `assets/member.js` the main site runs — one logic, two doors.

## Deploy (parent step)

1. Create repo **trevorgalactic-hano/united-world-earth-coin** (public).
2. Upload this folder's contents to the repo root, preserving paths
   (the `CNAME` file already contains exactly `coin.unitedworldearth.com`).
3. Repo Settings → Pages: source = main branch, root folder.
4. DNS (Trevor, at GoDaddy): add a **CNAME** record —
   host `coin` → `trevorgalactic-hano.github.io`.
   (The apex `unitedworldearth.com` A records for the main site are separate
   and unchanged.)
5. When the DNS resolves, tick **Enforce HTTPS** in the repo's Pages settings.
6. Also add `https://coin.unitedworldearth.com/**` to the Supabase Auth
   Redirect URLs (Authentication → URL Configuration) in project
   ybfqhbbpntfsvzkixrmd — see the staged steps in `../uwe-members.sql`.

## Notes

- Design system is the main site's own `assets/style.css`, copied unchanged.
- The vendored Supabase client (2.120.0) is the fleet copy, with its LICENSE.
- No server, no build step, no tracking.
