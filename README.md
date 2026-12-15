@'
# Aura Glow Dental & Aesthetics — Clinic & Salon Appointment System

A full-stack business website and appointment booking system built with HTML5, CSS3, JavaScript, FastAPI, and SQLite.

## Key Features
- Responsive Clinic Landing Page: Service menu with 1-click treatment pre-selection, specialist profiles, and click-to-chat WhatsApp integration.
- Real-Time Appointment Booking: Customers select a treatment, date, and time slot saved directly to a SQLite database.
- Owner Admin Dashboard (/admin): Passcode-protected staff panel (admin123) with live booking counters, status updates (Pending, Confirmed, Completed), and deletion controls.

## Quick Start
1. python -m venv venv
2. .\venv\Scripts\Activate.ps1
3. pip install fastapi uvicorn
4. python -m uvicorn backend.main:app --port 8001
'@ | Set-Content -Path README.md -Encoding UTF8