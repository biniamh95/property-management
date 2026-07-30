# ApexAsset — Setup Guide

## Requirements
- XAMPP (Apache + MySQL)
- PHP 7.4+
- Browser (Chrome/Firefox/Edge)

---

## Step 1 — Place Files in XAMPP

Copy the entire `property-management` folder to:
```
C:\xampp\htdocs\property-management
```

---

## Step 2 — Create the Database

1. Start **XAMPP** — start Apache and MySQL
2. Open your browser → go to `http://localhost/phpmyadmin`
3. Click **"New"** → create a database named: `property_management`
4. Click on `property_management` in the left panel
5. Click the **"SQL"** tab
6. Open `schema.sql` from the project folder
7. Copy ALL the contents and paste into the SQL box → click **Go**

This creates all 12 tables and the default admin account.

---

## Step 3 — Open the App

Go to: **`http://localhost/property-management`**

---

## Default Login Accounts

| Role | Email | Password |
|------|-------|----------|
| Admin | admin@apexasset.com | password |
| Landlord | Register a new account | — |
| Tenant | Assigned by landlord | Tenant@XXXX |
| Service | Register a new account | — |

> **Note:** The admin password hash in `schema.sql` is for the string `password`. Change it after first login via Settings.

---

## User Flows

### Landlord
1. Register at `/register.html` → select "Landlord"
2. Login → redirected to `/pages/overview.html`
3. Add properties → add units → add tenants → manage maintenance

### Tenant
1. Landlord adds them via the Tenants page
2. Account created automatically with temporary password `Tenant@XXXX`
3. Login → redirected to `/pages/tenant_dashboard.html`
4. Pay rent, submit maintenance, message landlord

### Service Provider
1. Register at `/register.html` → select "Service Provider"
2. Login → redirected to `/pages/service_dashboard.html`
3. View assigned work orders → mark in-progress/completed

---

## Project Structure

```
property-management/
├── index.html              ← Landing page
├── login.html              ← Login
├── register.html           ← Registration
├── schema.sql              ← Database (import this)
├── SETUP.md                ← This file
│
├── api/                    ← PHP backend (all real API calls)
│   ├── auth_login.php
│   ├── auth_register.php
│   ├── auth_check.php
│   ├── auth_logout.php
│   ├── landlord_api.php    ← All landlord CRUD (901 lines)
│   ├── tenant_api.php      ← Tenant portal API
│   ├── service_api.php     ← Service provider API
│   ├── messages_api.php    ← Real-time messaging
│   ├── admin_api.php       ← Admin panel API
│   └── includes/
│       ├── db.php          ← Database connection
│       └── cors.php        ← CORS headers
│
├── assets/
│   ├── css/                ← All stylesheets
│   └── js/                 ← All JavaScript (real API, no mock data)
│
└── pages/                  ← All dashboard pages
    ├── overview.html       ← Landlord dashboard
    ├── properties.html     ← Property management
    ├── tenants.html        ← Tenant management + leases
    ├── maintenance.html    ← Work order management
    ├── financials.html     ← Revenue charts (real data)
    ├── analytics.html      ← Occupancy analytics (real data)
    ├── vehicles.html       ← Fleet management
    ├── equipment.html      ← Equipment tracking
    ├── reports.html        ← CSV export (real data)
    ├── settings.html       ← Profile + password change
    ├── help.html           ← FAQ + support
    ├── tenant_dashboard.html
    ├── service_dashboard.html
    └── admin_dashboard.html
```

---

## Features Built

| Feature | Status |
|---------|--------|
| Auth (login/register/logout/session) | ✅ Real PHP + MySQL |
| Landlord dashboard (all pages) | ✅ Real API — no localStorage |
| Properties CRUD + units | ✅ |
| Tenants + automatic lease creation | ✅ |
| Lease expiry alerts | ✅ |
| Maintenance work orders | ✅ |
| Assign to service providers | ✅ |
| Vehicles fleet management | ✅ Real DB |
| Equipment tracking | ✅ Real DB |
| Financial charts | ✅ Real revenue data |
| Analytics charts | ✅ Real occupancy data |
| CSV export reports | ✅ Real data |
| Payment recording | ✅ |
| In-app messaging | ✅ Real-time polling |
| Real notifications | ✅ Per-user in DB |
| Dark/light mode | ✅ |
| Settings (profile + password) | ✅ Real API |
| Tenant dashboard | ✅ Full portal |
| Service provider dashboard | ✅ |
| Admin dashboard | ✅ User management |
| Audit log | ✅ Every action tracked |
