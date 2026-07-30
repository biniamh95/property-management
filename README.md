<div align="center">

# 🏢 ApexAsset
### Enterprise Property Management System

![ApexAsset Banner](assets/img/hero_bg.png)

[![PHP](https://img.shields.io/badge/PHP-7.4+-777BB4?style=for-the-badge&logo=php&logoColor=white)](https://php.net)
[![MySQL](https://img.shields.io/badge/MySQL-8.0+-4479A1?style=for-the-badge&logo=mysql&logoColor=white)](https://mysql.com)
[![JavaScript](https://img.shields.io/badge/JavaScript-ES6+-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)](https://developer.mozilla.org/en-US/docs/Web/JavaScript)
[![CSS3](https://img.shields.io/badge/CSS3-Premium_UI-1572B6?style=for-the-badge&logo=css3&logoColor=white)](https://developer.mozilla.org/en-US/docs/Web/CSS)
[![License](https://img.shields.io/badge/License-MIT-green?style=for-the-badge)](LICENSE)

**A full-stack property management platform built with PHP + MySQL.**  
Manage properties, tenants, leases, maintenance, vehicles, equipment, financials and more — all from one dashboard.

[🚀 Live Demo](#) · [📖 Documentation](#setup) · [🐛 Report Bug](https://github.com/biniamh95/property-management/issues)

</div>

---

## ✨ Features

### 🏠 Property & Asset Management
- **Properties** — Add, edit, delete properties with full address, type, and valuation tracking
- **Units** — Manage individual units (bedrooms, bathrooms, sqft, rent, deposit)
- **Vehicles** — Complete fleet management with insurance expiry alerts
- **Equipment** — Track machinery and tools with condition and warranty monitoring

### 👥 People Management
- **Tenants** — Add tenants, auto-create accounts, assign to units in one step
- **Leases** — Full lease lifecycle: create, track, expiry alerts (30/60/90 days), auto-expire
- **Service Providers** — Assign maintenance tasks to contractors

### 🔧 Operations
- **Maintenance Work Orders** — Priority levels (urgent/high/medium/low), categories, cost tracking
- **Payments** — Record rent payments, track overdue balances, full payment history
- **Messaging** — Real-time in-app chat between landlords, tenants, and service providers

### 📊 Analytics & Reports
- **Financial Charts** — Real revenue vs costs from database, NOI trend, monthly breakdown
- **Occupancy Analytics** — Per-property occupancy rates, revenue trends, maintenance insights
- **CSV Export** — Download financial, tenant, maintenance, and property reports
- **Audit Log** — Every action tracked with user, timestamp, and description

### 🔔 Notifications
- **Real-time badge** — Notification count updates every 60 seconds automatically
- **Per-user alerts** — Payment received, maintenance assigned, lease expiry warnings
- **In-app panel** — Mark all read, timestamped notification history

### 🎨 UI/UX
- **Dark / Light mode** — Instant toggle, persisted across sessions, flash-free load
- **Mobile responsive** — Collapsible sidebar, works on all screen sizes
- **Premium design** — Indigo/purple gradient theme, glassmorphism, smooth animations
- **Global search** — Live search filtering across all table rows

---

## 🖥️ Screenshots

| Dashboard Overview | Properties | Tenants |
|---|---|---|
| Real KPIs from DB | Cards + table view | Lease management |

| Maintenance | Financials | Analytics |
|---|---|---|
| Work order pipeline | Real revenue charts | Occupancy breakdown |

---

## 🏗️ Architecture

```
property-management/
├── 📄 index.html              ← Landing page
├── 📄 login.html              ← Authentication
├── 📄 register.html           ← Registration
├── 📄 schema.sql              ← Database (12 tables)
│
├── 📁 api/                    ← PHP Backend
│   ├── auth_login.php         ← Session-based auth
│   ├── auth_register.php
│   ├── auth_check.php
│   ├── auth_logout.php
│   ├── landlord_api.php       ← 39 API actions
│   ├── tenant_api.php         ← 7 API actions
│   ├── service_api.php        ← 5 API actions
│   ├── messages_api.php       ← 5 API actions
│   ├── admin_api.php          ← 4 API actions
│   └── includes/
│       ├── db.php             ← PDO connection + helpers
│       └── cors.php           ← CORS headers
│
├── 📁 assets/
│   ├── css/                   ← 16 stylesheet files
│   └── js/                    ← 19 JavaScript modules
│
└── 📁 pages/                  ← 16 HTML dashboard pages
    ├── overview.html          ← Landlord dashboard
    ├── properties.html        ← Property + unit CRUD
    ├── tenants.html           ← Tenant + lease management
    ├── maintenance.html       ← Work order pipeline
    ├── financials.html        ← Real financial charts
    ├── analytics.html         ← Occupancy analytics
    ├── vehicles.html          ← Fleet management
    ├── equipment.html         ← Equipment tracking
    ├── reports.html           ← CSV exports
    ├── settings.html          ← Profile + password
    ├── help.html              ← FAQ + support
    ├── tenant_dashboard.html  ← Tenant portal
    ├── service_dashboard.html ← Service provider portal
    └── admin_dashboard.html   ← Admin panel
```

---

## 🗄️ Database Schema

12 tables, all InnoDB with foreign keys:

| Table | Purpose |
|-------|---------|
| `users` | All roles — admin, landlord, tenant, service |
| `properties` | Real estate assets with type and valuation |
| `units` | Sub-units with bedrooms, bathrooms, sqft |
| `leases` | Formal agreements with start/end dates |
| `tenants` | Maps users to units via leases |
| `payments` | Rent and payment records |
| `maintenance_requests` | Work orders with priority and cost |
| `vehicles` | Fleet assets with insurance tracking |
| `equipment` | Machinery and tools |
| `messages` | In-app messaging threads |
| `notifications` | Per-user real-time alerts |
| `audit_log` | Full action history |

---

## 👤 User Roles

| Role | Access | Dashboard |
|------|--------|-----------|
| **Admin** | Full platform — all users, all stats | `admin_dashboard.html` |
| **Landlord** | Own properties, tenants, financials | `overview.html` |
| **Tenant** | Own unit, payments, maintenance, messages | `tenant_dashboard.html` |
| **Service Provider** | Assigned work orders, messages | `service_dashboard.html` |

---

## ⚡ Setup

### Requirements
- [XAMPP](https://apachefriends.org) (Apache + MySQL + PHP 7.4+)
- A modern browser

### Installation

**1. Place files**
```
Copy the project folder to:
C:\xampp\htdocs\property-management
```

**2. Create database**
```sql
-- In phpMyAdmin:
-- 1. Click "New" → name it: property_management
-- 2. Click the SQL tab
-- 3. Paste contents of schema.sql → click Go
```

**3. Configure DB connection**

Edit `api/includes/db.php`:
```php
$host = 'localhost';
$db   = 'property_management';
$user = 'root';
$pass = '';        // Your MySQL password (blank for XAMPP default)
```

**4. Start XAMPP**
```
Start Apache + MySQL in XAMPP Control Panel
```

**5. Create admin account**
```
Visit: http://localhost/property-management/api/create_admin.php
Then DELETE that file.
```

**6. Open the app**
```
http://localhost/property-management
```

---

## 🔑 Default Accounts

| Role | Email | Password |
|------|-------|----------|
| Admin | admin@apexasset.com | Admin@123 |
| Landlord | Register at /register.html | Your choice |
| Tenant | Created by landlord | Tenant@XXXX |
| Service | Register at /register.html | Your choice |

> **Change the admin password** on first login via Settings page.

---

## 🛠️ Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | Vanilla HTML5, CSS3, JavaScript ES6+ |
| Backend | PHP 7.4+ (procedural, PDO) |
| Database | MySQL 8.0 (InnoDB, foreign keys) |
| Icons | [Phosphor Icons](https://phosphoricons.com) |
| Charts | [Chart.js](https://chartjs.org) |
| Fonts | [Inter](https://fonts.google.com/specimen/Inter) — Google Fonts |
| Auth | PHP Sessions |
| Server | XAMPP / Apache |

---

## 📡 API Reference

### Landlord API (`/api/landlord_api.php?action=`)

| Action | Method | Description |
|--------|--------|-------------|
| `get_stats` | GET | Dashboard KPIs — properties, tenants, revenue, occupancy |
| `get_properties` | GET | All properties with unit counts and income |
| `add_property` | POST | Create new property |
| `update_property` | POST | Update property details |
| `delete_property` | POST | Remove property and all units |
| `get_units` | GET | All units (optionally filtered by property) |
| `add_unit` | POST | Add unit to a property |
| `get_tenants` | GET | All tenants with lease and expiry info |
| `add_tenant` | POST | Add tenant, create account, create lease |
| `remove_tenant` | POST | Terminate lease, vacate unit |
| `get_maintenance` | GET | All work orders sorted by priority |
| `add_maintenance` | POST | Create work order |
| `assign_maintenance` | POST | Assign to service provider |
| `get_vehicles` | GET | Fleet inventory |
| `add_vehicle` | POST | Add vehicle |
| `get_equipment` | GET | Equipment inventory |
| `add_equipment` | POST | Add equipment |
| `get_financials` | GET | Monthly revenue, costs, NOI by year |
| `get_analytics` | GET | Occupancy, revenue trends, maintenance stats |
| `get_notifications` | GET | User notifications with unread count |
| `get_report_data` | GET | Data for CSV export |
| `update_profile` | POST | Save profile changes |
| `change_password` | POST | Secure password change |

### Tenant API (`/api/tenant_api.php?action=`)

| Action | Description |
|--------|-------------|
| `get_dashboard` | Unit info, lease dates, balance, open maintenance |
| `get_payments` | Payment history |
| `pay_rent` | Record a rent payment |
| `get_maintenance` | Tenant's maintenance requests |
| `submit_maintenance` | Submit new request |

### Service API (`/api/service_api.php?action=`)

| Action | Description |
|--------|-------------|
| `get_tasks` | Assigned work orders |
| `get_stats` | Task counts by status |
| `update_status` | Mark in_progress or completed |

---

## 🔒 Security

- All API endpoints check session role before executing
- Parameterized PDO queries throughout — no SQL injection
- Passwords hashed with `password_hash(PASSWORD_DEFAULT)`
- `test_db.php` gated with access key
- CORS restricted to localhost in development
- Audit log records every significant action with IP address

---

## 📋 What's New in v2

Compared to the original version:

| Before | After |
|--------|-------|
| Landlord dashboard used `localStorage` (mock data) | 100% real MySQL — 39 PHP actions |
| No vehicles/equipment in DB | Full tables + CRUD + edit modals |
| No leases table | Full lease lifecycle with expiry alerts |
| Financials hardcoded | Real chart data from database |
| Reports simulated | Real CSV downloads |
| Settings saved nothing | Profile + password fully wired |
| Auth check commented out | Auth guard on every protected page |
| No notifications | Real per-user notifications + 60s polling |
| No admin panel | Admin dashboard with user management |
| dashboard.css 2,524 lines (1,800 dead) | Cleaned to 814 lines |

---

## 📄 License

This project is licensed under the MIT License.

---

<div align="center">

Built with ❤️ by **biniamh95**

⭐ Star this repo if you found it useful!

</div>
