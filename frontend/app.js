document.addEventListener("DOMContentLoaded", () => {
  // --- PUBLIC BOOKING PAGE LOGIC ---
  const bookingForm = document.getElementById("bookingForm");
  const serviceSelect = document.getElementById("serviceSelect");
  const preferredDate = document.getElementById("preferredDate");
  const confirmationBox = document.getElementById("bookingConfirmation");

  // Set minimum date to today
  if (preferredDate) {
    const today = new Date().toISOString().split("T")[0];
    preferredDate.min = today;
    preferredDate.value = today;
  }

  // Clicking "Select ->" on any treatment card fills the form and scrolls smoothly
  document.querySelectorAll(".service-card").forEach((card) => {
    const btn = card.querySelector(".select-service-btn");
    if (!btn || !serviceSelect) return;

    btn.addEventListener("click", () => {
      const serviceName = card.getAttribute("data-service");
      serviceSelect.value = serviceName;
      document.getElementById("book").scrollIntoView({ behavior: "smooth" });
    });
  });

  // Submit Appointment Form to FastAPI
  if (bookingForm) {
    bookingForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const submitBtn = document.getElementById("submitBtn");
      submitBtn.disabled = true;
      submitBtn.textContent = "Reserving Slot...";

      const payload = {
        patient_name: document.getElementById("patientName").value,
        phone: document.getElementById("phone").value,
        service: serviceSelect.value,
        preferred_date: preferredDate.value,
        preferred_time: document.getElementById("preferredTime").value,
        notes: document.getElementById("notes").value,
      };

      try {
        const res = await fetch("/api/appointments", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await res.json();

        if (!res.ok) {
          throw new Error(data.detail || "Could not book appointment.");
        }

        confirmationBox.innerHTML = `
          <strong>Booking Confirmed! Reference ID: ${data.booking_id}</strong><br/>
          Thank you, <b>${data.appointment.patient_name}</b>. Your slot for
          <b>${data.appointment.service}</b> on <b>${data.appointment.preferred_date}</b> at
          <b>${data.appointment.preferred_time}</b> is recorded.<br/>
          <a href="/admin" style="display:inline-block;margin-top:8px;font-weight:700;color:#0f766e;">
            View this booking in the Owner Admin Panel &rarr;
          </a>
        `;
        confirmationBox.classList.remove("hidden");
        bookingForm.reset();
        if (preferredDate) {
          preferredDate.value = new Date().toISOString().split("T")[0];
        }
      } catch (err) {
        alert("Error: " + err.message);
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = "Confirm Appointment Slot";
      }
    });
  }

  // --- ADMIN DASHBOARD LOGIC ---
  const loginGate = document.getElementById("loginGate");
  const dashboardContent = document.getElementById("dashboardContent");
  const adminLoginForm = document.getElementById("adminLoginForm");
  const logoutBtn = document.getElementById("logoutBtn");
  const refreshBtn = document.getElementById("refreshBtn");

  if (loginGate && dashboardContent) {
    const savedCode = sessionStorage.getItem("aura_admin_code");
    if (savedCode) {
      loadAppointments(savedCode);
    }

    adminLoginForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const code = document.getElementById("adminCodeInput").value.trim();
      await loadAppointments(code);
    });

    logoutBtn.addEventListener("click", () => {
      sessionStorage.removeItem("aura_admin_code");
      dashboardContent.classList.add("hidden");
      logoutBtn.classList.add("hidden");
      loginGate.classList.remove("hidden");
    });

    refreshBtn.addEventListener("click", () => {
      const code = sessionStorage.getItem("aura_admin_code");
      if (code) loadAppointments(code);
    });
  }

  async function loadAppointments(adminCode) {
    const loginError = document.getElementById("loginError");
    try {
      const res = await fetch("/api/admin/appointments", {
        headers: { "X-Admin-Code": adminCode },
      });

      if (res.status === 401) {
        if (loginError) {
          loginError.textContent = "Incorrect passcode. Use demo passcode: admin123";
          loginError.classList.remove("hidden");
        }
        return;
      }

      const bookings = await res.json();
      sessionStorage.setItem("aura_admin_code", adminCode);
      if (loginError) loginError.classList.add("hidden");
      loginGate.classList.add("hidden");
      dashboardContent.classList.remove("hidden");
      logoutBtn.classList.remove("hidden");

      renderStats(bookings);
      renderTable(bookings, adminCode);
    } catch (err) {
      alert("Failed to load dashboard: " + err.message);
    }
  }

  function renderStats(bookings) {
    document.getElementById("statTotal").textContent = bookings.length;
    document.getElementById("statPending").textContent = bookings.filter(
      (b) => b.status === "Pending"
    ).length;
    document.getElementById("statConfirmed").textContent = bookings.filter(
      (b) => b.status === "Confirmed"
    ).length;
    document.getElementById("statCompleted").textContent = bookings.filter(
      (b) => b.status === "Completed"
    ).length;
  }

  function renderTable(bookings, adminCode) {
    const tbody = document.getElementById("bookingsTableBody");
    if (!bookings.length) {
      tbody.innerHTML = `<tr><td colspan="8" class="empty-cell">No bookings yet. Go to the home page and book a test appointment!</td></tr>`;
      return;
    }

    tbody.innerHTML = bookings
      .map(
        (b) => `
        <tr>
          <td><strong>${b.booking_code}</strong></td>
          <td>${escapeHtml(b.patient_name)}</td>
          <td>${escapeHtml(b.phone)}</td>
          <td>${escapeHtml(b.service)}</td>
          <td>${escapeHtml(b.preferred_date)}<br/><small>${escapeHtml(b.preferred_time)}</small></td>
          <td>${escapeHtml(b.notes || "-")}</td>
          <td>
            <select class="status-select" data-id="${b.id}">
              <option value="Pending" ${b.status === "Pending" ? "selected" : ""}>Pending</option>
              <option value="Confirmed" ${b.status === "Confirmed" ? "selected" : ""}>Confirmed</option>
              <option value="Completed" ${b.status === "Completed" ? "selected" : ""}>Completed</option>
            </select>
          </td>
          <td>
            <button type="button" class="btn btn-sm btn-danger delete-btn" data-id="${b.id}">Delete</button>
          </td>
        </tr>
      `
      )
      .join("");

    // Attach status change handlers
    tbody.querySelectorAll(".status-select").forEach((sel) => {
      sel.addEventListener("change", async () => {
        const id = sel.getAttribute("data-id");
        await fetch(`/api/admin/appointments/${id}`, {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            "X-Admin-Code": adminCode,
          },
          body: JSON.stringify({ status: sel.value }),
        });
        loadAppointments(adminCode);
      });
    });

    // Attach delete handlers
    tbody.querySelectorAll(".delete-btn").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = btn.getAttribute("data-id");
        await fetch(`/api/admin/appointments/${id}`, {
          method: "DELETE",
          headers: { "X-Admin-Code": adminCode },
        });
        loadAppointments(adminCode);
      });
    });
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }
});