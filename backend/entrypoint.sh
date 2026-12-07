#!/bin/sh
set -e

echo "============================================================"
echo "EventSphere Backend - Starting Container Initialization"
echo "============================================================"

DB_HOST_VAL="${DB_HOST:-db}"
DB_PORT_VAL="${DB_PORT:-3306}"

echo "Waiting for MySQL Database at ${DB_HOST_VAL}:${DB_PORT_VAL}..."

python << END
import sys
import time
import socket

host = "${DB_HOST_VAL}"
port = int("${DB_PORT_VAL}")
timeout = 90
start = time.time()

while True:
    try:
        with socket.create_connection((host, port), timeout=2):
            print(f"✓ MySQL is reachable on {host}:{port}!")
            sys.exit(0)
    except OSError:
        if time.time() - start > timeout:
            print(f"✗ Timed out waiting for MySQL at {host}:{port}!")
            sys.exit(1)
        time.sleep(2)
END

echo "Applying pending database migrations..."
python manage.py migrate --noinput

echo "Collecting static assets..."
python manage.py collectstatic --noinput || true

echo "Backend initialization complete. Launching application process..."
echo "============================================================"

exec "$@"
