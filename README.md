# JanConnect
Needs Node 20+ and MongoDB (Atlas or local).

    cd backend && npm install && cp .env.example .env    # fill in values
    npm run seed -- --reset && npm start                 # terminal 1
    cd frontend && npm install && npm run dev            # terminal 2, open http://localhost:5173

`--reset` DELETES all complaints, incidents and votes before seeding.

## Demo accounts
Password = your SEED_PASSWORD (for the demo you can use JanDemo@123).
admin@demo.test, officer@demo.test (Demo officer), officer2@demo.test, citizen1@demo.test, citizen2@demo.test, citizen3@demo.test

## Judge demo
1. Admin > Duplicates: tick the pairs for JC-DEMO-1, 2, 3 and group them (or register 3 citizens and submit nearby potholes).
2. Admin > Incidents: show the score, assign Demo officer, set hours. Show SLA and Map.
3. Officer: Mark In Progress, add a note, upload an after photo.
4. citizen1 > Verify fixes: reject. Admin: reopen. Officer: upload again.
5. citizen1, 2, 3 confirm (use separate browser profiles or log out between). Show the timeline.

Wi-Fi is needed for map tiles.

## .env
| Name | Value |
|---|---|
| MONGODB_URI | Atlas: create free cluster, add database user and your IP, Connect > Drivers; add /janconnect before ? |
| JWT_SECRET | long random string |
| GEMINI_API_KEY, GEMINI_MODEL | optional, from Google AI Studio; otherwise keyword rules |
| SEED_PASSWORD | 8+ characters, shared by demo accounts admin@, officer@, citizen1-3@demo.test |
| PORT, CLIENT_URL, UPLOAD_DIR | defaults: 5000, http://localhost:5173, uploads |
| TEST_MONGODB_URI | tests only |

Seeding resets the demo accounts' passwords. Demo complaints are labelled [DEMO] with sample coordinates.

## API (prefix /api, Authorization: Bearer <token>)
| Method, path | Role | Body |
|---|---|---|
| POST /auth/register | public | name, email, password |
| POST /auth/login | public | email, password |
| GET /officers | admin | |
| POST /complaints | citizen | title, description, location{lat,lng}; or multipart with lat, lng, photo |
| GET /complaints?search=ID | citizen (own), admin | |
| GET /complaints/:id/timeline, /photo | owner, admin | |
| GET /duplicates | admin | |
| POST /duplicates/reject | admin | complaintIds (2) |
| POST /incidents | admin | complaintIds |
| GET /incidents?overdue=true | admin, officer (assigned) | |
| GET /incidents/:id, /evidence | admin, assigned officer, linked citizen | |
| PATCH /incidents/:id/assign | admin | officerId, slaHours, category? |
| PATCH /incidents/:id/status | assigned officer | status "In Progress", note |
| POST /incidents/:id/notes | assigned officer | note |
| POST /incidents/:id/resolution | assigned officer | multipart note, photo (JPG/PNG, 2 MB) |
| POST /incidents/:id/verify | linked citizen | decision confirm/reject, comment? |
| POST /incidents/:id/review | admin | action reopen/close, note |
| GET /map | admin | points for Leaflet |

## Rules
Open > Assigned > In Progress > Pending Verification > Verified Resolved.
All linked citizens must confirm. One rejection sends it to Admin Review. One vote per citizen per evidence submission.
After 72 hours without full verification admin may reopen or close; closing is marked Not Community Verified.
SLA is computed when read: overdue and escalated flags, no automatic notifications.

## Tests
`npm test` in backend (set TEST_MONGODB_URI). Browser demo: e2e/demo.py (Python Playwright; seed with --reset first, run both servers).

## Limitations
Not tested: real Gemini calls (mocked only), Atlas, map tiles, real device GPS, 72-hour review success path, concurrent votes.
Not built: email (SMTP variables are unused), manual priority override, rate limiting.
Gemini duplicate scores are cached in memory until restart. Complaint text is sent to Google when Gemini is enabled.

## Logins by role
Citizen /login, Admin /admin/login, Officer /officer/login.

## Added endpoints
GET /api/complaints?search=&status=&category=&sort=oldest|severity
POST /api/complaints/check-duplicates (citizen): title, description, lat, lng, category?
GET /api/dashboard (all roles)
PATCH /api/incidents/:id/priority (admin): score, reason
Officers mark work resolved by submitting evidence, which starts citizen verification.
