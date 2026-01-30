# Code Integrity & UI/UX Evaluation Report

**Auditor:** Gemini (Principal R&D Engineer)
**Date:** January 29, 2026
**Target:** React Frontend & Logic Interop

---

## 1. Critical Code Health (The "Breakers")

### 🔴 High Priority
1.  **Unprotected Markdown Rendering:**
    *   *Location:* `components/TerminalLog.tsx`
    *   *Issue:* `ReactMarkdown` is used without an `ErrorBoundary`. If an agent outputs malicious or broken Markdown syntax (e.g., deeply nested recursive lists), it could crash the React rendering loop.
    *   *Fix:* Wrap `ReactMarkdown` in a `try/catch` or custom ErrorBoundary component.

2.  **Memory Leak in `useAethelredEngine`:**
    *   *Location:* `hooks/useAethelredEngine.ts`
    *   *Issue:* The `eventSource` is closed on cleanup, but the `fetch` call for hydration is not cancellable. If the component unmounts while fetching history, it tries to `setLogs` on an unmounted component.
    *   *Fix:* Use `AbortController` for the hydration fetch.

3.  **Type Mismatch Risk:**
    *   *Location:* `types.ts` vs Backend `schemas.py`
    *   *Issue:* The Backend `AgentMessage` has `message_type`. The Frontend `LogEntry` maps this manually. If backend adds a new type (e.g. `system_alert`), the frontend defaults to `output` (green), effectively hiding errors.
    *   *Fix:* Add explicit `unknown` case handling in the mapping logic.

---

## 2. UI/UX Friction Points (The "Annoyances")

### 🟡 Medium Priority
4.  **The "Jump" Glitch:**
    *   *Location:* `TerminalLog.tsx`
    *   *Issue:* `bottomRef.current?.scrollIntoView` fires on *every* render. When a long markdown block loads images or re-renders, the scroll jumps violently.
    *   *Fix:* Only scroll if the user was already near the bottom (Sticky Scroll).

5.  **Mobile Input Overlay:**
    *   *Location:* `PregameChat.tsx`
    *   *Issue:* On iOS, the virtual keyboard pushes the `input` field up. Without `viewport-height` adjustments, the chat history gets covered.
    *   *Fix:* Use `dvh` (Dynamic Viewport Height) instead of `h-full`.

6.  **Missing "Copy" Button:**
    *   *Location:* `PostExecutionStudio.tsx`
    *   *Issue:* The user has a "Refine" button but no simple "Copy to Clipboard" for the final artifact.
    *   *Fix:* Add a `Copy` icon button to the header of the Artifact card.

---

## 3. Style & Aesthetics (The "Polish")

### 🟢 Low Priority
7.  **Scrollbar Styling:**
    *   *Location:* Global
    *   *Issue:* Default browser scrollbars ruin the "Cyber-Monastery" aesthetic (especially on Windows).
    *   *Fix:* Add `::-webkit-scrollbar` styling to `index.css`.

8.  **Markdown Typography:**
    *   *Location:* `TerminalLog.tsx`
    *   *Issue:* `prose-invert` is good, but specific elements like `<code>` blocks usually look bad without a specific background color and font adjustment in Tailwind.
    *   *Fix:* Custom `prose` overrides for `pre` and `code`.

---

## 4. Unconsidered Edge Cases

9.  **The "Empty" History:**
    *   If `localStorage` has a session ID but the backend has been restarted (Redis flushed), the `fetch(/history)` returns 404.
    *   *Current Behavior:* `console.warn`. The user sees a stuck loading state or empty logs.
    *   *Recommended:* If 404, clear `localStorage` automatically and reset state to `PREGAME`.

10. **Race Condition:**
    *   If `start()` is called twice (user double clicks), two `fetch` requests go out.
    *   *Fix:* Disable the Start button *immediately* `onClick`, before the async operation begins.

---

**End of Report.**
*Recommended Action:* Execute Fix #1 (Markdown Protection) and #9 (History Recovery) immediately.
