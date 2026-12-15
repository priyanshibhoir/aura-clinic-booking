from pathlib import Path
from typing import Optional
from fastapi import Depends, FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from .database import get_connection, init_db

app = FastAPI(title="Aura Glow Dental & Aesthetics API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# Initialize SQLite database table on startup
init_db()

# Demo Admin Passcode (easy for Fiverr buyers to test)
ADMIN_PASSCODE = "admin123"

BASE_DIR = Path(__file__).resolve().parent.parent
FRONTEND_DIR = BASE_DIR / "frontend"


class AppointmentCreate(BaseModel):
    patient_name: str = Field(..., min_length=2, max_length=100)
    phone: str = Field(..., min_length=6, max_length=30)
    service: str = Field(..., min_length=2, max_length=100)
    preferred_date: str = Field(..., min_length=4, max_length=30)
    preferred_time: str = Field(..., min_length=2, max_length=30)
    notes: Optional[str] = ""


class StatusUpdate(BaseModel):
    status: str = Field(..., pattern="^(Pending|Confirmed|Completed)$")


def verify_admin(x_admin_code: Optional[str] = Header(None)):
    if x_admin_code != ADMIN_PASSCODE:
        raise HTTPException(status_code=401, detail="Invalid admin passcode")


# --- Frontend Page Routes ---
@app.get("/")
def serve_home():
    return FileResponse(FRONTEND_DIR / "index.html")


@app.get("/admin")
def serve_admin():
    return FileResponse(FRONTEND_DIR / "admin.html")


# --- Public Booking API ---
@app.post("/api/appointments")
def create_appointment(payload: AppointmentCreate):
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute(
        """
        INSERT INTO appointments (patient_name, phone, service, preferred_date, preferred_time, notes, status)
        VALUES (?, ?, ?, ?, ?, ?, 'Pending')
        """,
        (
            payload.patient_name.strip(),
            payload.phone.strip(),
            payload.service.strip(),
            payload.preferred_date.strip(),
            payload.preferred_time.strip(),
            (payload.notes or "").strip(),
        ),
    )
    conn.commit()
    new_id = cursor.lastrowid
    conn.close()

    return {
        "message": "Appointment booked successfully!",
        "booking_id": f"AG-{1000 + new_id}",
        "appointment": {
            "id": new_id,
            "patient_name": payload.patient_name.strip(),
            "service": payload.service.strip(),
            "preferred_date": payload.preferred_date.strip(),
            "preferred_time": payload.preferred_time.strip(),
            "status": "Pending",
        },
    }


# --- Protected Admin APIs ---
@app.get("/api/admin/appointments", dependencies=[Depends(verify_admin)])
def list_appointments():
    conn = get_connection()
    rows = conn.execute("SELECT * FROM appointments ORDER BY id DESC").fetchall()
    conn.close()

    return [
        {
            "id": row["id"],
            "booking_code": f"AG-{1000 + row['id']}",
            "patient_name": row["patient_name"],
            "phone": row["phone"],
            "service": row["service"],
            "preferred_date": row["preferred_date"],
            "preferred_time": row["preferred_time"],
            "notes": row["notes"],
            "status": row["status"],
            "created_at": row["created_at"],
        }
        for row in rows
    ]


@app.patch("/api/admin/appointments/{appointment_id}", dependencies=[Depends(verify_admin)])
def update_appointment_status(appointment_id: int, payload: StatusUpdate):
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute(
        "UPDATE appointments SET status = ? WHERE id = ?",
        (payload.status, appointment_id),
    )
    conn.commit()
    updated = cursor.rowcount
    conn.close()

    if updated == 0:
        raise HTTPException(status_code=404, detail="Appointment not found")
    return {"message": "Status updated", "id": appointment_id, "status": payload.status}


@app.delete("/api/admin/appointments/{appointment_id}", dependencies=[Depends(verify_admin)])
def delete_appointment(appointment_id: int):
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("DELETE FROM appointments WHERE id = ?", (appointment_id,))
    conn.commit()
    deleted = cursor.rowcount
    conn.close()

    if deleted == 0:
        raise HTTPException(status_code=404, detail="Appointment not found")
    return {"message": "Appointment deleted"}


# Serve static CSS/JS files
app.mount("/static", StaticFiles(directory=FRONTEND_DIR), name="static")