# The Anatomy of Aethelred: A Cognitive Architecture Analysis

**Author:** Gemini (Principal R&D Engineer)
**Date:** January 29, 2026
**Subject:** Deep Technical & Algorithmic Audit

---

## Abstract

This document serves as the definitive "Black Box Recorder" for the Aethelred Engine. It details the precise algorithmic flow from the moment a user presses "Enter" to the final synthesis of a "Wicked Problem." It exposes the logic, the safety mechanisms, the fallbacks, and the architectural blind spots.

---

## Part 1: The Genesis (Input & Scoping)

### 1.1 The User Interface Layer (`PregameChat`)
The interaction begins in the **React Frontend**.
1.  **User Action:** The user types a vague intent (e.g., "Fix the economy").
2.  **Signal Transmission:** The frontend does *not* call an LLM directly. It dispatches a `POST` request to `/api/chat/scoping`.
3.  **The Conductor Persona:** The Backend receives this and wraps it in a **System Prompt**:
    > *"You are the Conductor... Do not give answers; instead, help the user define the room in which the questions will mate."*
4.  **Feedback Loop:** This back-and-forth continues until the user clicks "Generate Score."

### 1.2 The Casting Director (`conductor.py`)
This is the first distinct algorithmic decision point.
1.  **Async Analysis:** The `analyze_intent` function sends the entire chat history to the `LLMGateway`.
2.  **The JSON Heuristic:** The LLM is forced to output a JSON object defining:
    *   **Entropy:** A float (0.0 - 1.0) determining the "Temperature" of the agents.
    *   **Mode:** `SWARM` (Parallel Logic), `COLLIDER` (Adversarial Debate), or `WEAVER` (Balanced).
    *   **Weights:** Influence multipliers for specific agents (e.g., `{"Clarinet": 1.5}`).
3.  **Neural Profiling:** The system iterates through the requested roles and assigns a **Model ID** based on the `NEURAL_PROFILES` map.
    *   *Logic Roles* get `Mistral` or `Phi-3`.
    *   *Creative Roles* get `Zephyr` or other capable open models.
    *   *Safety Roles* get `Hermes-Pro`.

---

## Part 2: The Orchestration (Graph Execution)

Once the "Score" is approved, the **LangGraph** engine spins up. This is a Directed Acyclic Graph (DAG) of asynchronous Python functions.

### 2.1 The Swarm (Divergent Analysis)
*   **Topology:** Fork-Join.
*   **Node A (Pedant):** An LLM agent analyzes the logical consistency of the user's prompt.
*   **Node B (Cello - The Fact Checker):**
    *   *Step 1 (RAG):* Queries `Librarian` (ChromaDB) for user-uploaded PDFs/Docs.
    *   *Step 2 (Audit):* Uses the retrieved context to verify the feasibility of the request via `LLMGateway`.
*   **Convergence (Consensus):** The results of A and B are fed into a **Synthesizer Node**. This node uses a high-context model (e.g. from Hugging Face) to produce a `SwarmConsensusReport` (JSON), identifying "Agreed Facts" vs. "Friction Points."

### 2.2 The Collider (The Dialectic)
*   **Trigger:** The "Friction Point" from the Swarm Report becomes the seed for the Collider.
*   **Node A (Anchor):** instructed to be skeptical, materialist, and reductionist.
*   **Node B (Fracture):** Instructed to be mystical, holistic, and expansive.
*   **The Alchemist:** It takes the outputs of Anchor and Fracture and is instructed: *"Synthesize the tension into a novel metaphor."*
    *   *Output:* A `SynthesisHypothesis`.

### 2.3 The Brass (The Adversarial Audit)
*   **Mechanism:** Three agents (`Empiricist`, `Pragmatist`, `Ethicist`) attack the `SynthesisHypothesis` in parallel.
*   **The Guild (The Polisher):** Finally, the `Guild` agent takes the Hypothesis and the Brass Critiques and formats them into the final **Symphony Report** (Markdown).

---

## Part 3: The Neural Substrate (Reliability & Safety)

### 3.1 The Universal Fallback Chain (`LLMGateway`)
Every single cognitive request passes through this "Fortress." It does not blindly call an API.
**The Algorithm:**
1.  **Circuit Breaker Check:** Have we exceeded 60 requests/minute? If yes, block immediately.
2.  **Primary Attempt:** Try the preferred model via the HuggingFace Inference API.
    *   *Success?* Return text.
    *   *Failure?* Log warning, wait 0.5s.
3.  **Secondary Attempt:** Try the preferred model via the Gemini API.
4.  **Tertiary Attempt (The Bunker):** Try **Ollama (Local)**.
    *   *Logic:* It connects to `http://host.docker.internal:11434`. This ensures that even if the internet is severed, the engine works (provided the user has Ollama running).

### 3.2 The Memory Subsystems
1.  **Short-Term (Broadcaster):** In-memory asyncio queues. Pushes real-time SSE events (`log`, `graph`) to the frontend.
2.  **Medium-Term (Archivist):** SQLite database. Stores every message and a "Fact Cache" that decays over time (confidence drops 10% per session to simulate forgetting).
3.  **Long-Term (Librarian):** ChromaDB (Vector Store). Persisted to disk via Docker Volume. Stores embeddings of user uploads.

---

## Part 4: Critical Analysis (SWOT)

### 4.1 Strengths (What works well)
*   **Resilience:** The "Universal Fallback" to local Ollama models makes this system exceptionally robust compared to cloud-only wrappers.
*   **Architectural Decoupling:** The separation of "Score Generation" (Planning) from "Graph Execution" (Doing) allows for human-in-the-loop steering.
*   **Hermeticity:** The Docker setup ensures the environment is identical across machines, solving the "works on my machine" crisis.

### 4.2 Weaknesses (The Cracks)
*   **The Broadcaster Bottleneck:** The Pub/Sub system is currently **in-memory**.
    *   *Consequence:* If we scale to multiple Docker containers (e.g., behind a load balancer), a user might be connected to Container A, but the Agent is running on Container B. The user will see nothing.
    *   *Fix:* Redis Pub/Sub (Deferred to Phase 2).
*   **Latency Accumulation:** The "Collider" and "Brass" graphs run agents in parallel, but the *stages* are sequential. A full symphony can take 30-60 seconds.
*   **Context Window Bleeding:** While we use a large context model, the `Archivist` naively truncates history to the last 20 messages. Complex, multi-stage reasoning might lose the thread of the *original* user constraint if the debate goes on too long.

### 4.3 What is NOT Considered (Blind Spots)
*   **Cost Management:** The engine assumes "Zero Cost" or "Flat Rate" (via local models or free tiers). It has no token-counting ledger or budget cap per session. A user could accidentally burn through a paid API key quota.
*   **Agent collusion:** There is no mechanism to detect if the "Anchor" and "Fracture" agents agree too easily. The system *assumes* they will fight because of their system prompts, but LLMs often sycophantically agree. A "Conflict Monitor" is missing.
*   **Recursive Self-Improvement:** The system creates a `ChallengeLog`, but it doesn't *loop back* to fix the hypothesis based on that log. It just reports the flaws and stops. A true "Agentic Loop" would retry the synthesis until the Brass section is satisfied.

---

## Final Verdict

The Aethelred Engine is a **Class 2 Cognitive Architecture** (Context-Aware, Multi-Agent, Tool-Using). It excels at **Synthesis** and **Robustness** but lacks **Scalability** (due to in-memory broadcasting) and **Recursive Error Correction** (it lists errors but doesn't autonomously fix them).

**Recommended Next Step:** Implement the "Ouroboros Loop"—feeding the Brass Section's critiques back into the Alchemist for a second draft.
