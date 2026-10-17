# Security Architecture & Safeguards: Student Spend Tracker

This document outlines the security policies, defenses, and architectural safeguards implemented in the **Student Spend Tracker** backend and database foundation.

---

## 1. Threat Model & Roles

The system enforces strict multi-tenant boundary and permission isolation:

| Role | Permissions & Scope | Attack Surface Mitigations |
| :--- | :--- | :--- |
| **Super Admin** | Full access to financial records, hostel fee configurations, mess logs, category budgets, audit logs, and report publication. | Strong Argon2id password hashing, HTTP-only JWT cookies, rate limiting, and immutable audit logs. |
| **Public User** | Read-only access to explicitly published monthly reports and public aggregate summaries. | Strict projection filters, zero access to private draft records, zero access to administrative mutation endpoints. |

### Role Privilege Safeguard
- Public user registration or profile updates are fundamentally prohibited from setting or elevating the `role` field.
- The `role` field on the `User` schema defaults to `public_user` and is only modifiable via verified administrative procedures or controlled seed scripts.

---

## 2. Secrets & Environment Configuration

1. **Strict Zod Environment Validation (`server/src/config/env.ts`)**:
   - The application strictly validates all environment variables at startup.
   - Missing required keys or invalid values (e.g., malformed MongoDB URIs, invalid ports) trigger an immediate, safe crash preventing the server from operating in an insecure state.
2. **Git Hygiene**:
   - `.env` files are strictly excluded from version control via `.gitignore`.
   - `.env.example` provides standardized templates with non-production placeholders.
3. **Database Credentials**:
   - Connection strings are never hardcoded or echoed to stdout/stderr.
   - Initial connection errors are logged with redacted connection metadata.

---

## 3. Sensitive Data Redaction & Structured Logging

All backend logging is routed through `server/src/utils/logger.ts`:
- **Sensitive Field Redaction**: The logger automatically traverses objects and redacts values for keys matching:
  `password`, `passwordHash`, `token`, `secret`, `authorization`, `cookie`, `jwt`, `creditCard`, `cvv`.
- **Production Cleanliness**: In production environments, stack traces and internal debugging payloads are omitted from API responses and suppressed from standard application output.

---

## 4. Network & Application Defenses

### 4.1 Security Headers via Helmet
The Express application utilizes `helmet` to automatically inject standard defensive HTTP headers:
- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: SAMEORIGIN` (mitigates clickjacking)
- `Strict-Transport-Security` (HSTS enforcement)
- `Content-Security-Policy`

### 4.2 Explicit CORS Policy (`server/src/config/cors.ts`)
- Configured with an explicit allowed origins list matching `CLIENT_ORIGIN`.
- Wildcard `*` origins are rejected when credentials (`credentials: true`) are enabled.
- Pre-flight OPTIONS requests are cached for 24 hours (`maxAge: 86400`).

### 4.3 Rate Limiting & Denial of Service (DoS) Defense (`server/src/config/rateLimit.ts`)
- **Global Rate Limiting**: All client IPs are restricted to 300 requests per 15-minute sliding window.
- **Payload Size Limits**: Incoming JSON and URL-encoded request bodies are capped at `100kb` (`express.json({ limit: '100kb' })`) to prevent heap exhaustion attacks.

### 4.4 Request Tracing (`server/src/middleware/requestId.ts`)
- Each request receives a unique UUIDv4 `X-Request-Id` for end-to-end request tracing and audit log correlation.

---

## 5. Database & Schema Security

1. **NoSQL Injection Defense**:
   - Mongoose strictly parses and casts query inputs according to defined schema types, disallowing arbitrary MongoDB query operators in user input.
2. **Password Hash Protection**:
   - The `User` model implements a `toSafeJSON()` helper that automatically purges `passwordHash` and `__v` before sending responses.
3. **Immutable Audit Trail (`AuditLog`)**:
   - Administrative mutations generate append-only audit entries.
   - The `AuditLog` schema excludes updating timestamps (`timestamps: { createdAt: true, updatedAt: false }`) to ensure immutability.
   - Passwords and authentication secrets are strictly disallowed in audit log summaries.

---

## 6. Safe Error Handling (`server/src/middleware/errorHandler.ts`)

- Uncaught exceptions and database errors are intercepted centrally.
- Differentiates operational `AppError` exceptions (status 400-409) from internal server errors (500).
- Production responses return generic, safe error envelopes (`"An unexpected error occurred. Please try again later."`) and never leak stack traces, database collection names, or SQL/NoSQL query snippets.

---

## 7. Known Limitations & Phase 3 Roadmap

- **Authentication Endpoints**: Full JWT session issuance, refresh token rotation, and password reset flows are part of Phase 3.
- **CSRF Tokens**: For cross-site request forgery protection with cookie-based auth, SameSite cookie policies (`SameSite: 'Lax'` or `'Strict'`) and anti-CSRF headers will be finalized during Phase 3.
