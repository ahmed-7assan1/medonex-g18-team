# Parity check (Nov 30 2026): rebuilt vs live

Client: `src/index.html` and `src/admin.js` build to files byte-identical to the live ones.

Worker: reconstructed, so compared by behavior, using only read-only GETs on the live site and a local
copy (local D1 + seed from the published names):
- GET /api/public: same shape (members: id,name,photo,registered; refs: id,title,authors,source,year,url). Live: 27 members, 12 placeholder refs.
- GET /api/open/state: {"open":true} on both.
- GET /api/session, /api/admin/list, /api/open/members/1, /api/nope without login: 401 {"error":"auth"} on both.
- GET /api/photo/<no photo>: 404 "no photo" on both.
Not compared (would write to live data): PUT /api/open/members/*, GET /api/open/users (writes a rate-limit row), any admin call.
Unknown differences: the exact deployed _worker.js cannot be downloaded, so tiny unseen differences are possible.
The Nov 27 build history had no later edits after the 4:25 PM build; the 4:35 PM client change (viewport) is in the live index.html we copied.

# Tests of the new open references code (local only, never against live D1)
add ok; javascript: and data: links rejected; HTML angle brackets rejected; bad year rejected; user:pass in link
rejected; over-long title rejected; edit ok; edit of missing id 404; DELETE on the open route and on the admin
route both 401 (delete is admin-only); audit rows written for add and edit with a hashed IP; switch off ->
403; per-IP limit 10 changes per 10 minutes -> 429; Manage dialog shows the References tab, honest text, and server errors.
