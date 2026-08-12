# Production Multi-Runtime Container (Node.js 20 + Python 3 ML Environment)
FROM node:20-bookworm-slim

# Install Python 3, pip, curl, and build tools
RUN apt-get update && apt-get install -y --no-install-recommends \
    python3 \
    python3-pip \
    python3-venv \
    curl \
    build-essential \
    && rm -rf /var/lib/apt/lists/*

# Set Working Directory
WORKDIR /app

# Create Python Virtual Environment & Install ML Dependencies
RUN python3 -m venv /opt/venv
ENV PATH="/opt/venv/bin:$PATH"

RUN pip install --no-cache-dir --upgrade pip setuptools wheel && \
    pip install --no-cache-dir --prefer-binary --default-timeout=100 \
    numpy \
    pandas \
    xgboost \
    scikit-learn \
    confluent-kafka \
    psycopg2-binary


# Copy Node Dependency Definitions
COPY Backend/package*.json ./

# Install Production Dependencies
RUN npm ci --only=production

# Copy Application Backend Code
COPY Backend/ ./

# Copy ML Model and Python scripts
COPY Ml/ /Ml/
COPY python/ /python/


# Environment Defaults
ENV PORT=5000 \
    NODE_ENV=production \
    PYTHON_PATH=/opt/venv/bin/python \
    MODEL_PATH=/app/../Ml/risk_model.pkl

EXPOSE 5000

# Container Health Probe
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD curl -f http://localhost:5000/health || exit 1

# Start Server
CMD ["npm", "start"]
