# EventSphere — Production Deployment & Operations Guide

**System Name:** EventSphere (Smart Event Planning & Resource Management System)  
**Document Version:** Milestone 4 Final Release  
**Target Environment:** Local Bare-Metal, Docker Multi-Container, or Cloud Hosting (AWS, Render, Railway, DigitalOcean)  

---

## 1. System Requirements & Prerequisites

Before deploying EventSphere, ensure the host machine or virtual server meets these minimum requirements:

### Hardware Specifications
- **CPU:** 2 vCPU / Dual Core minimum (4 vCPU recommended for high concurrency)
- **RAM:** 4 GB RAM minimum (8 GB recommended for 10k+ attendee workloads)
- **Disk Storage:** 20 GB SSD available storage

### Software Dependencies
| Software Component | Minimum Version | Recommended Version |
|---|---|---|
| **Python** | 3.10.x | 3.10.x / 3.11.x |
| **Node.js & npm** | Node 18.x, npm 9.x | Node 20.x LTS, npm 10.x |
| **MySQL Server** | 8.0.x | 8.0.x (with utf8mb4 collation) |
| **Docker & Compose** | Docker 24.x, Compose v2 | Docker Engine 26+, Compose v2.27+ |
| **Git** | 2.30+ | Latest Stable |

---

## 2. Local Bare-Metal Deployment

For development, testing, or standalone workstation deployments:

### Step 1: Clone Repository & Create Database
```bash
git clone https://github.com/your-org/smart-event-planning.git
cd "smart-event-planning"

# Log into MySQL and create the database
mysql -u root -p
```
In MySQL console:
```sql
CREATE DATABASE eventsphere_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'eventsphere_user'@'localhost' IDENTIFIED BY 'StrongPassword123!';
GRANT ALL PRIVILEGES ON eventsphere_db.* TO 'eventsphere_user'@'localhost';
FLUSH PRIVILEGES;
EXIT;
```

### Step 2: Configure Environment Variables
Copy the template configuration:
```bash
cp .env.example .env
```
Update `.env` with your local database credentials:
```env
DJANGO_SECRET_KEY=your-secure-random-secret-key
DJANGO_DEBUG=True
DJANGO_ALLOWED_HOSTS=127.0.0.1,localhost
DB_NAME=eventsphere_db
DB_USER=eventsphere_user
DB_PASSWORD=StrongPassword123!
DB_HOST=127.0.0.1
DB_PORT=3306
```

### Step 3: Set Up Django Backend
```bash
# Navigate to backend directory
cd backend

# Create and activate virtual environment
python -m venv venv
# Windows:
venv\Scripts\activate
# Linux/macOS:
source venv/bin/activate

# Install dependencies
pip install --upgrade pip
pip install -r requirements.txt

# Run migrations
python manage.py migrate

# Create initial superuser (Admin)
python manage.py createsuperuser

# Start development server
python manage.py runserver 127.0.0.1:8000
```

### Step 4: Set Up React Frontend
Open a second terminal window:
```bash
cd frontend

# Install Node dependencies
npm install

# Start Vite dev server
npm run dev
```
Open `http://localhost:5173` in your browser.

---

## 3. Docker Multi-Container Deployment

Docker Compose coordinates the frontend, backend, and MySQL database inside an isolated virtual network with persistent volumes.

### Step 1: Configure Environment
Ensure your `.env` file exists in the project root:
```env
DJANGO_SECRET_KEY=your-production-secret-key-at-least-50-characters
DJANGO_DEBUG=False
DJANGO_ALLOWED_HOSTS=localhost,127.0.0.1,backend,frontend,web
DB_NAME=eventsphere_db
DB_USER=eventsphere_user
DB_PASSWORD=SecureDbPass2026!
MYSQL_ROOT_PASSWORD=SecureRootPass2026!
FRONTEND_PORT=80
```

### Step 2: Build and Start Containers
```bash
docker compose up -d --build
```

### Step 3: Verify Service Health
```bash
docker compose ps
```
All three containers should be in `healthy` or `running` state:
- `eventsphere-db` (Port 3306)
- `eventsphere-backend` (Port 8000)
- `eventsphere-frontend` (Port 80)

Check logs if needed:
```bash
docker compose logs -f backend
```

### Step 4: Access Application
- **Frontend Application:** `http://localhost` (or `http://localhost:80`)
- **Django Admin Console:** `http://localhost/admin/` or `http://localhost:8000/admin/`
- **REST APIs:** `http://localhost/api/` or `http://localhost:8000/api/`

### Step 5: Stop or Restart Containers
```bash
# Stop all services
docker compose down

# Stop and remove persistent database volume (CAUTION: deletes data)
docker compose down -v
```

---

## 4. Production Cloud Deployment

### Option A: PaaS Deployment (Render / Railway)
1. **Database:** Deploy a managed MySQL 8.0 instance on AWS RDS, Railway, or Aiven. Copy the `DATABASE_URL` or Host/User/Password credentials.
2. **Backend Service:**
   - Link repository. Set root directory to `backend`.
   - Build command: `pip install -r requirements.txt && python manage.py collectstatic --noinput && python manage.py migrate`
   - Start command: `gunicorn eventsphere.wsgi:application --bind 0.0.0.0:$PORT --workers 3`
   - Set environment variables (`DB_HOST`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DJANGO_SECRET_KEY`, `DJANGO_DEBUG=False`).
3. **Frontend Service:**
   - Deploy as a static site or Docker container.
   - Set root directory to `frontend`.
   - Build command: `npm install && npm run build`
   - Publish directory: `dist`
   - Configure rewrite rules: `/* -> /index.html` (for SPA client routing).

### Option B: Cloud VPS (AWS EC2 / DigitalOcean Droplet)
1. Provision Ubuntu 22.04 LTS instance with 4GB+ RAM.
2. Install Docker & Docker Compose:
   ```bash
   sudo apt update && sudo apt install -y docker.io docker-compose-v2
   sudo systemctl enable --now docker
   ```
3. Clone repository and set up production `.env`.
4. Configure domain name DNS A-records pointing to server IP.
5. Launch services: `docker compose up -d --build`.
6. Configure HTTPS / SSL using Certbot / Nginx reverse proxy:
   ```bash
   sudo apt install -y certbot python3-certbot-nginx
   sudo certbot --nginx -d yourdomain.com
   ```

---

## 5. Database Backup & Disaster Recovery

### Automated Nightly Backup Script
Create `/scripts/backup_db.sh`:
```bash
#!/bin/bash
BACKUP_DIR="/var/backups/eventsphere"
TIMESTAMP=$(date +"%Y%m%d_%H%M%S")
mkdir -p "$BACKUP_DIR"

# Docker container database dump
docker exec eventsphere-db mysqldump -u eventsphere_user -pSecureDbPass2026! eventsphere_db | gzip > "$BACKUP_DIR/eventsphere_db_$TIMESTAMP.sql.gz"

# Retain backups for 30 days
find "$BACKUP_DIR" -type f -name "*.sql.gz" -mtime +30 -delete
echo "Backup completed: eventsphere_db_$TIMESTAMP.sql.gz"
```
Schedule via crontab:
```bash
0 2 * * * /scripts/backup_db.sh >> /var/log/eventsphere_backup.log 2>&1
```

### Restoring from Backup
```bash
gunzip < /var/backups/eventsphere/eventsphere_db_20261124_020000.sql.gz | docker exec -i eventsphere-db mysql -u eventsphere_user -pSecureDbPass2026! eventsphere_db
```

---

## 6. GitHub Actions CI/CD Secrets Reference

When activating continuous deployment to cloud hosts via `.github/workflows/ci-cd.yml`, configure these GitHub Repository Secrets:

| Secret Key | Description | Required For |
|---|---|---|
| `DEPLOY_WEBHOOK_URL` | Cloud PaaS Deploy Hook URL (Render / Railway / CapRover) | Automated continuous deployment |
| `DOCKERHUB_USERNAME` | Docker Hub registry username | Automated container image publishing |
| `DOCKERHUB_TOKEN` | Docker Hub personal access token | Docker container push |
| `PRODUCTION_SSH_KEY` | Private SSH key for production VPS | Bare-metal automated deployment |
| `PRODUCTION_HOST` | Production server IP or hostname | SSH deployment |
