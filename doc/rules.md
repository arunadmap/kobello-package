# Validation & Quota Rules (`src/rules.ts`)

## What it does
Centralizes all security validation checks and size/rate limits enforced by the Mock (and mirrored by the Electron host in `kobello-electron-api`).

## How each piece works

- **`LIMITS`**:
  - **Files**: max path `1024` chars, `50 MB` per file, `1 GB` total per app, `10,000` files+folders per app.
  - **Storage**: max key `256` chars, `1 MB` per value, `10 MB` total per app.
  - **Notifications**: title `100` chars, body `500` chars, tag `100` chars, max `10` per minute.
  - **Links**: max URL `4096` chars.

- **`fail(code, message): never`**:
  - Small helper that throws `new KobelloError(code, message)`. Returning `never` tells TypeScript execution stops here (enables cleaner narrowing).

- **`requireString(value, name, maxLength, allowEmpty = false)`**:
  - Verifies `typeof value === 'string'`, rejects empty strings unless `allowEmpty`, and enforces `maxLength`.

- **`byteLength(text)`**:
  - Uses `new TextEncoder().encode(text).byteLength` to measure exact UTF-8 byte size (unlike `text.length`, which counts UTF-16 code units). Works in both browsers and Node without `Buffer`.

- **`checkPath(path, allowRoot = false)`**:
  - Normalizes an app-relative `"/"` path (returning `""` for root when `allowRoot` is true) and blocks:
    - Leading `/` (absolute POSIX path)
    - Backslashes `\` and colons `:` (Windows paths, drive letters, NTFS alternate data streams)
    - `.` and `..` segments (directory traversal)
    - Windows reserved device names (`CON`, `PRN`, `AUX`, `NUL`, `COM0–9`, `LPT0–9`, with or without extensions)
    - Illegal filename characters (`< > " | ? * \0`)
    - Trailing `.` or space (which Windows silently strips, causing filename collisions)

- **`checkLink(url)`**:
  - Validates URL string length and allowlists only `http:`, `https:`, and `mailto:` protocols (blocking dangerous schemes like `file://`, `javascript:`, or custom OS handlers).
