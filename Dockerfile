# Stage 1: Build React + Vite Frontend
FROM node:22-slim AS frontend-builder
WORKDIR /app/frontend
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

# Stage 2: FastAPI Backend + Static Frontend + Tesseract OCR (Port 7860 for Hugging Face Spaces)
FROM python:3.12-slim
WORKDIR /app

# Install Tesseract OCR (Chinese + English) for cloud image-to-answer recognition
RUN apt-get update && apt-get install -y --no-install-recommends \
    tesseract-ocr \
    tesseract-ocr-chi-sim \
    && rm -rf /var/lib/apt/lists/*

# Install Python dependencies
COPY backend/requirements.txt /app/backend/requirements.txt
RUN pip install --no-cache-dir -r /app/backend/requirements.txt

# Copy backend code and built frontend dist
COPY backend/ /app/backend/
COPY --from=frontend-builder /app/frontend/dist /app/frontend/dist

# Ensure uploads directory is writable for non-root Hugging Face user (uid 1000)
RUN mkdir -p /app/backend/uploads/answers && chmod -R 777 /app/backend

ENV PYTHONUNBUFFERED=1
EXPOSE 7860

WORKDIR /app/backend
CMD ["sh", "-c", "uvicorn main:app --host 0.0.0.0 --port ${PORT:-7860}"]
