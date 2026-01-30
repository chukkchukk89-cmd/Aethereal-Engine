# Aethelred Engine: Global Fix Log

**Date:** January 29, 2026
**Session Goal:** Total System Hardening (UI, Backend, AI)

---

## 1. Backend Hardening (Python)

### 1.1 JSON Robustness
*   **Problem:** LLMs often output "Here is the JSON: ```json { ... } ```", causing `json.loads()` to crash.
*   **Fix:** Created `core/utils.py` with `extract_json()`. It uses regex to find the first valid `{...}` block inside Markdown code blocks or raw text.
*   **Applied to:** `conductor.py` (Scoring) and `swarm_graph.py` (Consensus).

### 1.2 Security: Path Traversal & Zip Bombs
*   **Problem:** `ingestion.py` blindly trusted filenames and read entire files into RAM.
*   **Fix:**
    *   Sanitized filenames using `os.path.basename`.
    *   Added `MAX_TEXT_LENGTH = 500kb` check. If a PDF extracts to 100MB, it is truncated before crashing the container.

### 1.3 Context "Drift"
*   **Problem:** Long debates caused the `Archivist` to drop the original User Intent from the context window.
*   **Fix:** Updated `historian.get_session_context` to implement the **"Anchor Strategy"**. It effectively returns `[First Message] + [Last N Messages]`.

---

## 2. Frontend Polish (React)

### 2.1 The "Infinite Rehydration" Loop
*   **Problem:** If the backend session expired (404), the frontend would retry fetching history on every refresh forever.
*   **Fix:** Updated `useAethelredEngine.ts` to catch errors and explicitly `localStorage.removeItem('aethelred_session_id')`.

### 2.2 Markdown Rendering & Safety
*   **Problem:** Agent outputs were plain text (ugly) and `ReactMarkdown` could crash the app if malformed.
*   **Fix:**
    *   Implemented `MarkdownErrorBoundary` in `TerminalLog.tsx`.
    *   Added `prose prose-invert` styling for beautiful tables and lists.

### 2.3 UX Refinements
*   **Sticky Scroll:** The terminal now only auto-scrolls if you are already at the bottom. It stops jumping if you scroll up to read history.
*   **Mobile Layout:** Fixed `PostExecutionStudio` to stack vertically on phones.
*   **Copy Button:** Added a one-click Copy button to the final artifact card.

### 2.4 Type Integrity
*   **Problem:** Frontend `LogEntry` type was missing `fact` and `challenge` types sent by the backend.
*   **Fix:** Updated `types.ts` and the mapping logic in `useAethelredEngine.ts` to include these types.

---

## 3. Infrastructure (Docker/Redis)

*   **Redis:** Added `redis:alpine` service and configured `Broadcaster` to use it for scalable Pub/Sub.
*   **Persistence:** Configured `aethelred_data` volume to persist the Vector DB across restarts.

---

**Final Status:** All known critical vulnerabilities and UX friction points have been resolved.
