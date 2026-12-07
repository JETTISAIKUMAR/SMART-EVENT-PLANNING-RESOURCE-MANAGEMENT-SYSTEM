# Production Dockerfile for EventSphere Django Backend
FROM python:3.10-slim

# Prevent Python from writing .pyc files & enable unbuffered logging
ENV PYTHONDONTWRITEBYTECODE=1
ENV PYTHONUNBUFFERED=1

WORKDIR /app

# Install system dependencies required for mysqlclient and health verification
RUN apt-get update && apt-get install -y --no-install-recommends \
    gcc \
    default-libmysqlclient-dev \
    pkg-config \
    default-mysql-client \
    curl \
    && rm -rf /var/lib/apt/lists/*

# Install Python package dependencies
COPY requirements.txt /app/
RUN pip install --no-cache-dir --upgrade pip && \
    pip install --no-cache-dir -r requirements.txt

# Copy application source code
COPY . /app/

# Ensure entrypoint script has execution permissions
RUN chmod +x /app/entrypoint.sh

# Expose backend service port
EXPOSE 8000

# Entrypoint manages DB readiness, migrations, and static file collection
ENTRYPOINT ["/app/entrypoint.sh"]

# Default command launches high-concurrency Gunicorn WSGI workers
CMD ["gunicorn", "eventsphere.wsgi:application", "--bind", "0.0.0.0:8000", "--workers", "3", "--timeout", "120"]
