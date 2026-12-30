# Institutional bearer access

The API can validate an institution-issued RS256 access token using a single pinned public key. It performs no discovery or remote requests. The approved identity service must issue an access token with this API as its sole audience. Browser redirects, MFA and obtaining a token are the responsibility of the approved sign-in integration.

## Setup

From backend, install the optional dependency into the backend environment with .\.venv\Scripts\python.exe -m pip install -r requirements-identity.txt using your approved package source. Configure these environment variables before launching the API. The values below illustrate the expected format.

| Variable | Example | Requirement |
| --- | --- | --- |
| ALLOW_DEMO_ROLE_SWITCH | false | Mandatory disabled in identity mode |
| IDENTITY_ISSUER | urn:example:institution | Exact trusted issuer |
| IDENTITY_AUDIENCE | urn:example:district-api | Exact API audience, one string |
| IDENTITY_PUBLIC_KEY_FILE | C:/managed/issuer-public.pem | Administrator-controlled local RSA public key in PEM format, at least 2048 bits |
| IDENTITY_SUBJECTS | {"opaque-subject-001":"u-example"} | JSON dictionary mapping issuer subjects to existing local user IDs |

Use the immutable user_id assigned by the administrator for each approved account. Keep real mappings and configuration outside version control. Protect the integrity of the public key file and the environment. Restart all workers after key or mapping changes. The process loads one key at startup. Coordinate rotation with the issuer.

## Verification

Send Authorization: Bearer followed by the access token over TLS to GET /api/v1/auth/me. Expect an active mapped account with is_demo false. The server checks iss, aud, sub and exp and uses the local database for role, assignments and permissions. Missing or invalid identity returns 401. Denied grants or geography return 403. No issuer configuration and default demo settings leave protected requests unavailable. Partial configuration, mixed demo and institutional settings, unreadable key or missing asymmetric support block startup.

Run .\.venv\Scripts\python.exe -m pytest tests/test_access.py -q in the configured development environment. Tests use disposable RSA keys, a temporary isolated SQLite database and synthetic users. The asymmetric case skips when the optional package is absent. Real issuer interoperability, organizational mapping approval and key rotation rehearsal require the institution.
