<!-- Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ -->

# Approved call-script upgrade

`migrateDatabase()` runs `ensureApprovedCallScriptTemplates(db)` immediately after Drizzle migrations. The helper uses the managed MySQL Drizzle adapter's `db.transaction(...)` call and checks all `en`, `hi`, and `kn` rows in one transaction.

For each language, the newest approved row is loaded through `loadApprovedCallScript` with a current medicine name. If that row is missing, invalid, or cannot render a `medicine-0` step using the exact `{{medicineName}}` placeholder, the helper inserts one new approved version at `max(version) + 1`. It never updates or deletes an existing row, so the previous version remains available for exact rollback. A restart is safe because a valid newest row makes the helper a no-op.

The inserted template is generated from `shared/callEngine.ts` with exact `{{seniorName}}`, `{{medicineName}}`, and `{{memberNames}}` placeholders. `createdBy` and `approvedBy` remain null because this is a system bootstrap repair; the row's id, version, and `approvedAt` are still exposed by the approved loader metadata.

Admin `PATCH /api/v1/admin/scripts/:id` now locks and conditionally updates draft rows only. The approve endpoint locks a draft, validates it by rendering through the same approved loader with a medicine, and then conditionally transitions it to approved. Missing rows return 404; approved-row mutation attempts return 409.

## Parent integration and provenance

`scriptForSenior` should call `loadApprovedCallScript(language, senior.name, medicineNames, memberNames)` and use the returned `.steps` for the call snapshot. Preserve `loaded.metadata` alongside the created call/check-in evidence when a provenance field is available: at minimum record `source`, `id`, `version`, and `approvedAt`. The current `calls` schema stores only `scriptSnapshot` and `medicineSnapshot`, so do not invent a new provenance field inside `server/security-races.ts` without a corresponding schema migration. The snapshot helper remains the immutable runtime boundary; the loader metadata is the source/version audit boundary.
