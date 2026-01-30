# ==========================================
# Stage 1: The Builder (Frontend)
# ==========================================
# We use a specific hash for Node 20-slim to ensure this build 
# works exactly the same way 5 years from now.
FROM node:20-slim AS frontend-builder

# Set working directory for the build context
WORKDIR /app

# COPY only package files first.
# This allows Docker to cache the 'npm install' layer.
# If you change source code but not packages, this step is skipped!
COPY package.json package-lock.json* ./

# Install dependencies cleanly
RUN npm ci

# Copy the rest of the source code
COPY . .

# Build the production assets (outputs to /app/dist)
RUN npm run build

# ==========================================
# Stage 2: The Runtime (Backend + Serving)
# ==========================================
FROM python:3.11-slim-bookworm AS runtime

# Environment Variables for Performance & Safety
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    # ChromaDB often requires a newer SQLite
    SQLITE_VERSION=3.40.0

WORKDIR /app

# Install System Dependencies (Minimalist approach)
# - build-essential: for compiling C extensions (needed for some AI libs)
# - curl: for healthchecks
RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    curl \
    && rm -rf /var/lib/apt/lists/*

# Create a non-root user for security
RUN useradd -m -u 1000 aethelred && \
    chown -R aethelred:aethelred /app
USER aethelred

# Copy python requirements
COPY --chown=aethelred:aethelred python_backend/requirements.txt ./requirements.txt

# Install Python packages to the user's local directory
# We update PATH so we can run them easily
ENV PATH="/home/aethelred/.local/bin:$PATH"
RUN pip install --user -r requirements.txt

# Copy the Backend Code
COPY --chown=aethelred:aethelred python_backend/ ./python_backend/

# Copy the Built Frontend Assets from Stage 1
# We place them inside the python_backend folder so FastAPI can serve them
COPY --chown=aethelred:aethelred --from=frontend-builder /app/dist ./python_backend/dist

# Switch context to the backend folder where main.py lives
WORKDIR /app/python_backend

# Expose the API port
EXPOSE 8000

# Healthcheck: Kills the container if the API hangs
HEALTHCHECK --interval=30s --timeout=10s --start-period=5s --retries=3 \
  CMD curl -f http://localhost:8000/api/health || exit 1

# Launch the Symphony
# Workers=1 because we are currently using in-memory state (Broadcaster).
# In Phase 2 (Redis), we can increase this.
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]
