
# The Aethelred Engine

> *"We are not building a better answer engine. We are building the room in which questions mate."*

A multi-agent symphony for cognitive synthesis, deployed as a monolithic container containing a React frontend and a FastAPI backend.

## 🚀 Quick Start (Local)

### Prerequisites
- Docker & Docker Compose
- API Key for Hugging Face (Required), Gemini/Anthropic (Optional, for future development)

### 1. Configure Environment
Create a `.env` file in the root directory:
```bash
HUGGINGFACE_API_TOKEN=your_hf_token_here
```

### 2. Run with Docker Compose
```bash
docker-compose up --build
```
Access the Glass Box Interface at `http://localhost:7860`.

---

## ☁️ Deployment

### Hugging Face Spaces (Free)
1. Create a new Space (Select **Docker** as the SDK).
2. Upload the entire project structure.
3. In the Space **Settings**, add your `HUGGINGFACE_API_TOKEN` to the **Variables** (Secrets) section.
4. The Dockerfile will automatically build the frontend and serve it via Python.

### Railway / Render
1. Connect your GitHub repository.
2. Add the `HUGGINGFACE_API_TOKEN` environment variable.
3. The platform will detect the `Dockerfile` and build.

---

## 🛠 Architecture

- **Frontend:** React + Vite + TailwindCSS. Located in root.
- **Backend:** Python + FastAPI + LangGraph. Located in `python_backend/`.
- **Integration:** The `Dockerfile` builds the React app into `dist/` and copies it into the Python backend folder. `main.py` serves these static files at `/` and handles API requests at `/api`.

## 🧪 Smoke Testing
Run the live smoke test to verify API connectivity:
```bash
cd python_backend
python tests/smoke_test_live.py
```
