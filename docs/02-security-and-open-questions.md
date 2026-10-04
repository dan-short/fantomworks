# Security Notes & Open Questions

## 🔴 Security items (from the legacy code)
1. **Hardcoded DB credentials** were in `call-log/index.php` and `call-log/calllogprocessor2.php`
   in plaintext. Now redacted in-repo; real values live in `exports/legacy-db-credentials.local.txt` (gitignored).
   → **Rotate this password** once the migration is done and the old code is retired.
2. **SQL injection** throughout the legacy app — user input is string-interpolated into queries
   (e.g. `search`, `sort`, `$point2_zip`). Not our problem to fix in the old app, but a reason not to
   leave it running longer than necessary. The new stack uses parameterized queries + RLS by construction.
3. **Open image upload**: `getimagesize` is the only check; filenames are user-influenced. In the new
   stack this becomes Supabase Storage with type/size limits and signed URLs.

   **Corrected 2026-10-02: the live form saves any file type.** The proof is on the host: item 5
   lists `.php`, `.phtml` and `.htaccess` files that the form wrote into `/uploads/`. The
   reference copy in this repo shows why. The `getimagesize` test runs only when
   `$_POST["submit"]` is set (`call-log/calllogprocessor2.php:157`), and the form's submit input
   has no `name` (`submission/index.html:722`). `move_uploaded_file` runs for every non-empty
   upload and never reads `$uploadOk` (`calllogprocessor2.php:175-205`). The saved extension is
   the one in the uploaded file name (`calllogprocessor2.php:134-144`).
4. **No auth on the call-log viewer** (as far as we can tell) — `calls.fantomworks.com` may be
   protected only by obscurity/htaccess. Phase 1 adds real auth (Supabase Auth + RLS). **Confirm** how
   it is currently gated so we do not regress access for Dad/staff.
5. **Uploaded scripts in `/uploads/` (found 2026-10-02).** The public listing of
   `https://projects.fantomworks.com/uploads/` on 2026-10-02 showed twelve files that are not
   images, all written at 2026-04-18 16:40 by three legacy submissions with random names and
   throwaway email addresses (legacy IDs 36757, 36758 and 36759, soft-deleted in the 2026-08-04
   dump): `36757_1.php` to `36757_4.php` (5.8K each), `36758_1.phtml` to `36758_4.phtml` (5.8K
   each) and `36759_1.htaccess` to `36759_4.htaccess` (88 bytes each). The 2026-08-04 dump holds
   48 `.php`, 32 `.phtml` and 32 `.htaccess` values in its image columns, so earlier attempts happened
   and their files are no longer in the folder. The 2026-10-02 check did not request any of these
   files, because a request runs the script if PHP is enabled for that folder. Whether it is
   enabled, and whether anyone requested the files, is unknown. Owner steps on the server: read
   the files without running them, search the Apache access logs for requests to
   `/uploads/*.php` and `/uploads/*.phtml`, look for other files changed on or after 2026-04-18,
   then delete the twelve files. The amended `legacy-redirect/.htaccess` returns `403` for every
   path under `/uploads/` that is not an image file, and it 301s the form itself.

## Open questions to resolve (need Dad or GoDaddy access)
- [ ] Can you get into phpMyAdmin yourself, or is it gated behind Dad's GoDaddy login?
- [ ] Actual row counts — how many submissions total? (affects import approach, not feasibility)
- [ ] Confirm the real schema vs. our reconstruction — especially exact column **types** and any
      tables the two PHP files don't touch.
- [ ] Where do the `functions/*.php` files live — can we pull the full `calls.fantomworks.com` directory?
- [x] How big is the `/uploads` image folder (count + total size)? Migrating to Supabase Storage.
      Answered 2026-10-02 from the public listing: 2,414 files, 5.15 GB, dated 2018-12-17 to
      2026-08-24, of which 2,370 are image files. Only 2,198 of the 11,289 legacy image values in
      the 2026-08-04 dump have a file; the other 9,091 are gone from the host, and the owner
      accepted that loss on 2026-10-02. The app keeps serving the remaining files from the old
      host, and the move to Supabase Storage waits.
- [ ] Is `admin.html` / `projects.fantomworks.com/admin.html` a separate manual-entry path we must preserve?
- [ ] Does Dad want to keep the exact pipeline (Call Log → Pending → Active → Finished + Possibles/Archives),
      or is this a chance to simplify the workflow?

## Resolved
- ✅ **Auth model:** multiple users, invite-only (no register page), ~5 people, provisioned manually.
  Full access for any authenticated user in v1. → see `docs/03-architecture.md`.
- ✅ **Stack / write-path:** Next.js + Supabase monolith, Server Actions for writes, Postgres functions
  only for atomic ops (bump). No separate Go backend for the app. → see `docs/03-architecture.md`.

## phpMyAdmin export checklist (do this first)
1. Log into GoDaddy → hosting → phpMyAdmin → select database `fantomwo_call_log`.
2. **Structure-only first** (safe, no customer data): Export → Custom → uncheck "Data", format SQL → save to `exports/`.
3. Then a **full export** when ready: Export → Custom → include Data → format SQL (or per-table CSV if phpMyAdmin times out).
   - If it times out on GoDaddy: export table-by-table, or ask GoDaddy support for a `mysqldump`.
4. Separately, download the `/uploads` folder (FTP/File Manager) for the images.
5. Drop everything in `exports/` — the `.sql`/`.csv`/uploads are gitignored so customer data never hits git.
