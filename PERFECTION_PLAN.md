# The Codex of Perfection: Phase 3 Upgrade Plan

**Author:** Gemini (Principal R&D Engineer)
**Date:** January 29, 2026
**Objective:** Transform Aethelred from "Functional Prototype" to "State of the Art Architecture."

---

## 1. UI/UX Perfection (The Glass Box)

### 1.1 Performance & Rendering
- [ ] **Virtualized Terminal:** The `TerminalLog` component renders all logs. After 100+ messages, this will lag the DOM.
    *   *Fix:* Implement `react-window` or `virtua` to render only visible logs.
- [ ] **Markdown Injection:** Agents output Markdown (lists, code blocks). `TerminalLog` uses `whitespace-pre-wrap`.
    *   *Fix:* Replace `<p>` with `<ReactMarkdown className="prose prose-invert">` to render agent thoughts beautifully.
- [ ] **Typing Effect:** Logs appear instantly.
    *   *Fix:* Add a streamlined "Typewriter" effect for new logs to simulate real-time thought transmission.

### 1.2 Mobile Optimization
- [ ] **The "Squish" Fix:** The `PostExecutionStudio` grid breaks on iPhone SE widths.
    *   *Fix:* Change `grid-cols-2` to `grid-cols-1 md:grid-cols-2` in `PostExecutionStudio.tsx`.
- [ ] **Touch Targets:** The "Play/Pause" buttons are too small (24px) for thumbs.
    *   *Fix:* Increase minimum touch target to 44px (`h-11 w-11`).

### 1.3 State Synchronization
- [ ] **The Refresh Problem:** Refreshing wipes the client-side log array.
    *   *Fix:*
        1.  Backend: Add `GET /api/session/{id}/history`.
        2.  Frontend: On mount, if `sessionId` exists in `localStorage`, fetch history and hydrate `logs`.

---

## 2. Backend Architecture (The Engine)

### 2.1 Pydantic & Serialization
- [ ] **V2 Migration:** We are using Pydantic V2 (`ConfigDict`), which is good.
- [ ] **JSON Repair Middleware:** The `Conductor`'s `analyze_intent` crashes if the LLM outputs "Here is the JSON: ```json...```".
    *   *Fix:* Implement a helper `extract_json_blob(text: str) -> dict` that regex-matches the first `{...}` block before passing to `json.loads`.

### 2.2 Redis Optimization
- [ ] **TTL (Time To Live):** Redis keys for sessions (`session:{id}`) live forever.
    *   *Fix:* Set `expire` on all Redis keys to 24 hours (`86400`).
- [ ] **Connection Pooling:** The `Broadcaster` creates a new connection logic.
    *   *Fix:* Ensure `redis.from_url` uses a `ConnectionPool` explicitly to handle high concurrency.

### 2.3 Error Handling
- [ ] **Structured Error Responses:** FastAPI returns default HTML 500 errors.
    *   *Fix:* Add a global `exception_handler` that returns JSON: `{"error": "Internal Server Error", "code": 500, "details": "..."}` so the Frontend can show a nice toast notification.

---

## 3. AI Logic & Prompt Engineering (The Brain)

### 3.1 The Anti-Sycophancy Protocol
- [ ] **Radicalization Injection:** The "Anchor" and "Fracture" agents often agree too politely.
    *   *Fix:* Update `collider_graph.py`. Before running the agents, inject a randomized "Bias Constraint" into their system prompt:
        > *"CONSTRAINT: You must disagree with the premise that [X]. Be provocative."*

### 3.2 Context Window Optimization
- [ ] **Smart Context Pruning:** `archivist.get_session_context` returns the last `N` messages.
    *   *Fix:* Change logic to return: `[System Prompt] + [User Original Intent] + [Last N-2 Messages]`. This ensures the *goal* is never forgotten, even 100 turns deep.

### 3.3 The "Ouroboros" Loop Refinement
- [ ] **Convergence Check:** The loop runs based on "Severity".
    *   *Fix:* Add a "Similarity Check". If Loop 2's hypothesis is >90% similar to Loop 1's, break the loop early to save tokens (it means the system is stuck).

---

## 4. Code Quality & Maintenance

- [ ] **Linting:** Setup `ruff` and `black` in a `pre-commit` hook.
- [ ] **Testing:** The current tests are minimal.
    *   *Fix:* Add `pytest-asyncio` tests for the `LLMGateway` mocking the `aiohttp` calls to ensure fallback logic works without real internet.

---

## Execution Order (Prioritized)

1.  **JSON Repair (Backend):** Prevents "Conductor" crashes. (High Stability)
2.  **Smart Context (AI):** Prevents "Drift" in long debates. (High Quality)
3.  **Markdown Rendering (UI):** drastically improves readability. (High Value)
4.  **State Rehydration (UI/Backend):** Fixes the "Refresh Wipe" bug. (Medium Value)
