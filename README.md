# EventSphere — Smart Event Planning & Resource Management System

[![Python](https://img.shields.io/badge/Python-3.10%2B-blue.svg)](https://python.org)
[![Django](https://img.shields.io/badge/Django-5.2-green.svg)](https://djangoproject.com)
[![Django REST Framework](https://img.shields.io/badge/DRF-3.15-red.svg)](https://www.django-rest-framework.org)
[![React](https://img.shields.io/badge/React-18-61dafb.svg)](https://react.dev)
[![MySQL](https://img.shields.io/badge/MySQL-8.0-orange.svg)](https://mysql.com)

**EventSphere** is a centralized full-stack event management and operational logistics platform designed for university, enterprise, and conference organizers. It automates venue reservations, resource allocation, and real-time scheduling conflict detection to prevent double-bookings, capacity violations, and inventory depletion.

Developed for **Infosys Internship / B.Tech AIML Project** (Milestone 1 Demonstration).

---

## 📑 Table of Contents
1. [Key Features & Modules](#key-features--modules)
2. [Technology Stack](#technology-stack)
3. [System Architecture](#system-architecture)
4. [Database Schema (MySQL)](#database-schema-mysql)
5. [REST API Endpoints](#rest-api-endpoints)
6. [Windows Setup & Installation Guide](#windows-setup--installation-guide)
7. [Running Tests](#running-tests)
8. [Sample Data Management](#sample-data-management)
9. [Troubleshooting Guide](#troubleshooting-guide)

---

## 🌟 Key Features & Modules

### 1. Executive Dashboard (`/api/dashboard/`)
- Live KPIs fetched directly from MySQL:
  - **Total Events**
  - **Upcoming Events**
  - **Available Venues** (dynamically calculated based on current time occupancy)
  - **Total Resources & Inventory Stock**
  - **Total Planned Budget**
- Interactive monthly event statistics chart.
- Real-time upcoming schedule table and quick-action shortcuts.
- Meaningful zero states when database is fresh.

### 2. Events Management (`/api/events/`)
- Full CRUD (Create, Read, Update, Delete with confirmation).
- Strict validation for required fields, start/end date ordering.
- **Capacity Validation**: Automatically blocks creation if expected attendees exceed the selected venue capacity with error message:
  `"Selected venue does not have sufficient capacity."`
- Restores allocated equipment back to available stock upon event deletion.

### 3. Venue Management (`/api/venues/`)
- Manage venues, auditoriums, seminar halls, and convention centers.
- Track location, capacity, cost per day, and availability.
- View real-time booking schedules for any venue.
- Safe deletion protection preventing orphan event records.

### 4. Resource Management (`/api/resources/`)
- Inventory catalog supporting **Equipment**, **Staff**, **Transportation**, and **Other**.
- Real-time tracking of `total_quantity`, `available_quantity`, and allocated stock.
- Constraints ensuring available quantity never becomes negative or exceeds total quantity.

### 5. Event Scheduling & Venue Conflict Detection
- Mathematical interval overlap detection: `start_at < existing.end_at AND end_at > existing.start_at`.
- Rejects conflicting bookings with:
  `"Venue Conflict: [Venue Name] is already booked during this time."`
- Non-overlapping bookings on different times or different dates are fully permitted.

### 6. Atomic Resource Allocation (`/api/allocations/`)
- Allocates quantity-based resources to scheduled events.
- Atomic database transactions (`select_for_update()`) prevent concurrent over-allocation.
- Automatically releases and restores inventory when an allocation is edited, reduced, or deleted.

### 7. Consolidated Reports & Export
- Aggregated analytics of all events, venue utilization rates, and resource deployment percentages.
- Print/Export-ready view for college presentation.

---

## 💻 Technology Stack

| Tier | Technology | Description |
|---|---|---|
| **Frontend** | React 18, Vite | Single-page application, responsive layouts |
| **Styling** | Vanilla CSS3 | Dark navy modern admin dashboard with micro-animations |
| **Icons** | Lucide React | Modern vector icon set |
| **Backend** | Python 3.10+, Django 5.2 | High-performance backend application |
| **API Framework** | Django REST Framework | RESTful APIs with serializers, viewsets, and JSON responses |
| **CORS** | django-cors-headers | Cross-origin resource sharing between React & Django |
| **Database** | MySQL 8.0 | Normalized relational database with PKs, FKs, constraints |
| **Driver** | PyMySQL / mysqlclient | High-speed Python MySQL database connector |

---

## 🏗️ System Architecture

```
[ React 18 Frontend (Vite @ http://localhost:5173) ]
                    │
                    │ REST API HTTP Calls (JSON)
                    ▼
[ Django 5.2 + Django REST Framework (WSGI @ http://localhost:8000) ]
       ├── CORS Headers Middleware
       ├── Serializers & Overlap/Capacity Validators
       └── Atomic DB Transactions (select_for_update)
                    │
                    │ SQL Queries (utf8mb4)
                    ▼
[ MySQL 8.0 Database: `eventsphere_db` ]
       ├── planner_venue
       ├── planner_event (FK -> planner_venue)
       ├── planner_resource
       └── planner_resourceallocation (FK -> planner_event, FK -> planner_resource)
```

---

## 🗄️ Database Schema (MySQL)

### 1. `planner_venue`
- `id` (INT, Primary Key, Auto Increment)
- `name` (VARCHAR(200), Unique)
- `location` (VARCHAR(255))
- `capacity` (INT UNSIGNED)
- `cost_per_day` (DECIMAL(12, 2))
- `availability_status` (VARCHAR(50))
- `created_at`, `updated_at` (DATETIME)

### 2. `planner_event`
- `id` (INT, Primary Key, Auto Increment)
- `name` (VARCHAR(200))
- `event_type` (VARCHAR(100))
- `description` (LONGTEXT)
- `start_at` (DATETIME)
- `end_at` (DATETIME)
- `expected_attendees` (INT UNSIGNED)
- `budget` (DECIMAL(14, 2))
- `venue_id` (INT, Foreign Key -> `planner_venue.id`, ON DELETE PROTECT)
- `status` (VARCHAR(50))
- `created_at`, `updated_at` (DATETIME)

### 3. `planner_resource`
- `id` (INT, Primary Key, Auto Increment)
- `name` (VARCHAR(200))
- `resource_type` (VARCHAR(50))
- `quantity` (INT UNSIGNED)
- `available_quantity` (INT UNSIGNED)
- `status` (VARCHAR(50))
- `created_at`, `updated_at` (DATETIME)

### 4. `planner_resourceallocation`
- `id` (INT, Primary Key, Auto Increment)
- `event_id` (INT, Foreign Key -> `planner_event.id`, ON DELETE CASCADE)
- `resource_id` (INT, Foreign Key -> `planner_resource.id`, ON DELETE CASCADE)
- `quantity` (INT UNSIGNED)
- `created_at`, `updated_at` (DATETIME)
- **Constraint**: Unique (`event_id`, `resource_id`)

---

## 📡 REST API Endpoints

| Module | Method | Endpoint | Description |
|---|---|---|---|
| **Dashboard** | `GET` | `/api/dashboard/` | Real-time KPI counts, charts & summaries |
| **Reports** | `GET` | `/api/reports/` | Consolidated matrix and analytics |
| **Events** | `GET` | `/api/events/` | List all events (filter by type, venue, status) |
| | `POST` | `/api/events/` | Create event (validates capacity & venue conflict) |
| | `GET` | `/api/events/{id}/` | Get event details with allocations |
| | `PUT` | `/api/events/{id}/` | Update event information |
| | `DELETE` | `/api/events/{id}/` | Delete event (restores allocated resources) |
| **Venues** | `GET` | `/api/venues/` | List all venues (search by name, location) |
| | `POST` | `/api/venues/` | Add new venue |
| | `GET` | `/api/venues/{id}/` | Get venue details |
| | `PUT` | `/api/venues/{id}/` | Update venue details |
| | `DELETE` | `/api/venues/{id}/` | Delete venue (safe check if events exist) |
| | `GET` | `/api/venues/{id}/schedule/`| Get upcoming bookings for venue |
| **Resources** | `GET` | `/api/resources/` | List all resources and quantities |
| | `POST` | `/api/resources/` | Add new resource |
| | `GET` | `/api/resources/{id}/`| Get resource details |
| | `PUT` | `/api/resources/{id}/`| Update resource info |
| | `DELETE` | `/api/resources/{id}/`| Delete resource (safe check) |
| **Allocations**| `GET` | `/api/allocations/` | List all allocations |
| | `POST` | `/api/allocations/` | Allocate resource (atomic transaction) |
| | `PUT` | `/api/allocations/{id}/`| Update allocated quantity |
| | `DELETE` | `/api/allocations/{id}/`| Cancel allocation & restore stock |

---

## 🚀 Windows Setup & Installation Guide

Open **Windows Command Prompt (CMD)** or **PowerShell** and follow these steps.

### Step 1: Clone or Navigate to the Workspace Directory
```cmd
cd "c:\Users\SAIKUMAR\OneDrive\Desktop\Smart Event Planning & Resource Management System"
```

### Step 2: Set Up MySQL Database
1. Make sure your MySQL 8.0 service is running:
   ```powershell
   Get-Service -Name *mysql*
   ```
2. Log into MySQL and create the database `eventsphere_db`:
   ```cmd
   mysql -u root -p
   ```
   *(Enter your root password, default configured is `root`)*
3. Run SQL command:
   ```sql
   CREATE DATABASE IF NOT EXISTS eventsphere_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   EXIT;
   ```

> **Note on MySQL Credentials:**
> The database connection is configured in `backend/eventsphere/settings.py`:
> ```python
> DATABASES = {
>     'default': {
>         'ENGINE': 'django.db.backends.mysql',
>         'NAME': os.environ.get('DB_NAME', 'eventsphere_db'),
>         'USER': os.environ.get('DB_USER', 'root'),
>         'PASSWORD': os.environ.get('DB_PASSWORD', 'root'),
>         'HOST': os.environ.get('DB_HOST', '127.0.0.1'),
>         'PORT': os.environ.get('DB_PORT', '3306'),
>     }
> }
> ```
> If your MySQL password is not `root`, you can set the environment variable:
> ```cmd
> set DB_PASSWORD=your_mysql_password
> ```
> or edit `backend/eventsphere/settings.py` directly.

---

### Step 3: Set Up Django Backend
1. Navigate to the backend directory:
   ```cmd
   cd backend
   ```
2. Install Python dependencies:
   ```cmd
   pip install -r requirements.txt
   ```
3. Apply database migrations to create MySQL tables:
   ```cmd
   python manage.py makemigrations planner
   python manage.py migrate
   ```
4. Populate sample data into MySQL:
   ```cmd
   python manage.py seed_sample_data
   ```
5. Start the Django backend development server:
   ```cmd
   python manage.py runserver
   ```
   *The backend will be running at `http://127.0.0.1:8000/`*

---

### Step 4: Set Up React Frontend
Open a **new terminal / CMD window**:
1. Navigate to the frontend directory:
   ```cmd
   cd "c:\Users\SAIKUMAR\OneDrive\Desktop\Smart Event Planning & Resource Management System\frontend"
   ```
2. Install frontend dependencies:
   ```cmd
   npm install
   ```
3. Start the Vite React development server:
   ```cmd
   npm run dev
   ```
4. Open your browser and navigate to:
   ```
   http://localhost:5173
   ```

---

## 🧪 Running Tests

The test suite validates event CRUD, venue capacity constraints, overlapping booking detection, atomic resource allocation checks, attendee registration, digital ticket lifecycle, QR code verification, attendance check-in, vendor assignments, and real-time dashboard KPIs.

### Running Backend Unit & Integration Tests:
In the `backend/` directory:
```cmd
python manage.py test planner
```

Expected output:
```
Ran 28 tests in 0.78s
OK
```

### Running Milestone 2 Integration Scenarios (Task 6 Suite):
```cmd
python test_milestone2_integration.py
```

Expected output:
```
TEST SUMMARY: 13/13 TESTS PASSED (100% SUCCESS)
```

The comprehensive test documentation is available at [docs/INTEGRATION_TEST_REPORT.md](docs/INTEGRATION_TEST_REPORT.md).

---

## 📦 Sample Data Management

The command `seed_sample_data` inserts realistic venues, resources, events, and allocations without duplicates:
```cmd
python manage.py seed_sample_data
```

**Seeded Venues:**
- *Main Auditorium* — Capacity: 1500 seats — Cost: ₹75,000/day
- *Seminar Hall A* — Capacity: 200 seats — Cost: ₹20,000/day
- *Convention Hall* — Capacity: 800 seats — Cost: ₹60,000/day
- *Open Air Amphitheatre* — Capacity: 2500 seats — Cost: ₹40,000/day

**Seeded Resources:**
- *Projector* (Equipment, 10 units)
- *Microphone* (Equipment, 20 units)
- *Security Staff* (Staff, 30 units)
- *Bus* (Transportation, 5 units)
- *High-Back Chairs* (Equipment, 500 units)
- *Volunteer Coordinator Staff* (Staff, 15 units)

---

## 🔧 Troubleshooting Guide

| Issue | Cause | Fix |
|---|---|---|
| `Access denied for user 'root'@'localhost'` | MySQL password mismatch | Set environment variable `set DB_PASSWORD=your_password` or edit `backend/eventsphere/settings.py`. |
| `Can't connect to MySQL server on '127.0.0.1'` | MySQL service is stopped | Start the service in PowerShell: `Start-Service -Name MySQL80` or via `services.msc`. |
| `Port 8000 is already in use` | Another server instance is running | Run `python manage.py runserver 8080` and adjust Vite proxy in `vite.config.js`. |
| `Vite dev server cannot reach API` | Django server not started | Ensure `python manage.py runserver` is running in the backend terminal. |
| `Cannot delete venue ... has associated events` | Foreign key data integrity constraint | Reassign or delete the associated events before deleting the venue. |

---

**Developed with precision for Infosys Internship Project Presentation.**
