let token = localStorage.getItem("lisa_admin_token");

async function api(path, options = {}) {
  const headers = { "Content-Type": "application/json" };
  if (token) headers["Authorization"] = `Bearer ${token}`;
  const res = await fetch(path, { ...options, headers });
  const data = await res.json();
  if (!res.ok && path !== "/api/admin/login") {
    if (res.status === 401) { localStorage.removeItem("lisa_admin_token"); showLogin(); }
    throw new Error(data.error || "Request failed");
  }
  return data;
}

function showLogin() {
  document.getElementById("loginPage").style.display = "flex";
  document.getElementById("dashboardPage").style.display = "none";
}

function showDashboard() {
  document.getElementById("loginPage").style.display = "none";
  document.getElementById("dashboardPage").style.display = "flex";
}

async function login() {
  const username = document.getElementById("loginUser").value;
  const password = document.getElementById("loginPass").value;
  const errorEl = document.getElementById("loginError");
  try {
    const data = await api("/api/admin/login", {
      method: "POST",
      body: JSON.stringify({ username, password }),
    });
    token = data.token;
    localStorage.setItem("lisa_admin_token", token);
    errorEl.textContent = "";
    showDashboard();
    loadAll();
  } catch (e) {
    errorEl.textContent = "Login gagal. Coba username: admin, password: admin123";
  }
}

function logout() {
  token = null;
  localStorage.removeItem("lisa_admin_token");
  showLogin();
}

document.querySelectorAll(".tab-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tab-btn").forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
    document.querySelectorAll(".tab").forEach(t => t.classList.remove("active"));
    document.getElementById(`tab-${btn.dataset.tab}`).classList.add("active");
  });
});

async function loadStats() {
  const data = await api("/api/admin/stats");
  const grid = document.getElementById("statsGrid");
  grid.innerHTML = `
    <div class="stat-card"><div class="value">${data.reports.total}</div><div class="label">Total Laporan</div></div>
    <div class="stat-card"><div class="value">${data.reports.diterima}</div><div class="label">Diterima</div></div>
    <div class="stat-card"><div class="value">${data.reports.diproses}</div><div class="label">Diproses</div></div>
    <div class="stat-card"><div class="value">${data.reports.selesai}</div><div class="label">Selesai</div></div>
    <div class="stat-card"><div class="value">${data.faqs}</div><div class="label">Total FAQ</div></div>
    <div class="stat-card"><div class="value">${data.appointments}</div><div class="label">Antrean</div></div>
    <div class="stat-card"><div class="value">${data.chats_today}</div><div class="label">Chat Hari Ini</div></div>
  `;
}

async function loadReports() {
  const status = document.getElementById("reportFilter").value;
  const data = await api(`/api/admin/reports${status ? `?status=${status}` : ""}`);
  const tbody = document.getElementById("reportsBody");
  const badgeClass = { diterima: "badge-diterima", diproses: "badge-diproses", ditugaskan: "badge-ditugaskan", selesai: "badge-selesai", ditolak: "badge-ditolak" };
  const statusLabels = { diterima: "📥 Diterima", diproses: "🔄 Diproses", ditugaskan: "👷 Ditugaskan", selesai: "✅ Selesai", ditolak: "❌ Ditolak" };
  tbody.innerHTML = data.reports.map(r => `
    <tr>
      <td><strong>${r.ticket_number}</strong></td>
      <td>${r.warga_name}</td>
      <td>${r.description.substring(0, 50)}${r.description.length > 50 ? "..." : ""}</td>
      <td>${r.location || "-"}</td>
      <td>${r.severity || "-"}</td>
      <td><span class="badge ${badgeClass[r.status]}">${statusLabels[r.status]}</span></td>
      <td>
        <button class="btn-sm process" onclick="updateReport('${r.id}','diproses')">Proses</button>
        <button class="btn-sm done" onclick="updateReport('${r.id}','selesai')">Selesai</button>
      </td>
    </tr>
  `).join("");
}

async function updateReport(id, status) {
  await api(`/api/admin/reports/${id}`, { method: "PATCH", body: JSON.stringify({ status }) });
  loadReports();
  loadStats();
}

async function loadFaqs() {
  const data = await api("/api/admin/faqs");
  const tbody = document.getElementById("faqsBody");
  tbody.innerHTML = data.faqs.map(f => `
    <tr>
      <td><span class="badge badge-diterima">${f.kategori}</span></td>
      <td>${f.pertanyaan}</td>
      <td>${f.jawaban.substring(0, 60)}${f.jawaban.length > 60 ? "..." : ""}</td>
      <td>
        <button class="btn-sm edit" onclick="editFaq('${f.id}','${f.kategori}','${f.pertanyaan.replace(/'/g, "\\'")}','${f.jawaban.replace(/'/g, "\\'")}')">Edit</button>
        <button class="btn-sm delete" onclick="deleteFaq('${f.id}')">Hapus</button>
      </td>
    </tr>
  `).join("");
}

function showAddFaq() {
  document.getElementById("faqModalTitle").textContent = "Tambah FAQ";
  document.getElementById("faqKategori").value = "";
  document.getElementById("faqPertanyaan").value = "";
  document.getElementById("faqJawaban").value = "";
  document.getElementById("faqEditId").value = "";
  document.getElementById("faqModal").style.display = "flex";
}

function editFaq(id, kategori, pertanyaan, jawaban) {
  document.getElementById("faqModalTitle").textContent = "Edit FAQ";
  document.getElementById("faqKategori").value = kategori;
  document.getElementById("faqPertanyaan").value = pertanyaan;
  document.getElementById("faqJawaban").value = jawaban;
  document.getElementById("faqEditId").value = id;
  document.getElementById("faqModal").style.display = "flex";
}

async function saveFaq() {
  const id = document.getElementById("faqEditId").value;
  const data = {
    kategori: document.getElementById("faqKategori").value,
    pertanyaan: document.getElementById("faqPertanyaan").value,
    jawaban: document.getElementById("faqJawaban").value,
  };
  if (id) {
    await api(`/api/admin/faqs/${id}`, { method: "PUT", body: JSON.stringify(data) });
  } else {
    await api("/api/admin/faqs", { method: "POST", body: JSON.stringify(data) });
  }
  document.getElementById("faqModal").style.display = "none";
  loadFaqs();
}

async function deleteFaq(id) {
  if (!confirm("Hapus FAQ ini?")) return;
  await api(`/api/admin/faqs/${id}`, { method: "DELETE" });
  loadFaqs();
}

function closeModal(id) {
  document.getElementById(id).style.display = "none";
}

async function loadAppointments() {
  const data = await api("/api/admin/appointments");
  const tbody = document.getElementById("appointmentsBody");
  tbody.innerHTML = data.appointments.map(a => `
    <tr>
      <td>${a.warga_name}</td>
      <td>${a.nik || "-"}</td>
      <td>${a.service_type}</td>
      <td>${a.appointment_date}</td>
      <td><strong>${a.queue_number}</strong></td>
      <td><span class="badge ${a.status === 'confirmed' ? 'badge-diterima' : a.status === 'completed' ? 'badge-selesai' : 'badge-ditolak'}">${a.status}</span></td>
    </tr>
  `).join("");
}

async function loadKnowledge() {
  const data = await api("/api/admin/knowledge");
  const tbody = document.getElementById("knowledgeBody");
  tbody.innerHTML = data.docs.map(d => `
    <tr>
      <td><strong>${d.title}</strong></td>
      <td>${d.filename}</td>
      <td>${d.chunk_count}</td>
      <td>${d.created_at}</td>
      <td><button class="btn-sm delete" onclick="deleteKnowledge('${d.id}')">Hapus</button></td>
    </tr>
  `).join("");
}

async function addKnowledge() {
  const title = document.getElementById("docTitle").value.trim();
  const content = document.getElementById("docContent").value.trim();
  if (!title || !content) return alert("Judul dan konten wajib diisi");
  await api("/api/admin/knowledge", {
    method: "POST",
    body: JSON.stringify({ title, content, filename: title + ".txt" }),
  });
  document.getElementById("docTitle").value = "";
  document.getElementById("docContent").value = "";
  loadKnowledge();
}

async function uploadKnowledge(input) {
  const file = input.files[0];
  if (!file) return;
  const status = document.getElementById("uploadStatus");
  status.textContent = "Mengupload " + file.name + "...";
  const formData = new FormData();
  formData.append("file", file);
  try {
    const token = localStorage.getItem("lisa_admin_token");
    const res = await fetch("/api/admin/knowledge/upload", {
      method: "POST",
      headers: { "Authorization": `Bearer ${token}` },
      body: formData,
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Upload gagal");
    status.textContent = `✅ ${data.doc.title} berhasil ditambahkan (${data.doc.chunks} chunk)`;
    loadKnowledge();
  } catch (e) {
    status.textContent = "❌ " + e.message;
  }
  input.value = "";
}

const uploadArea = document.getElementById("uploadArea");
if (uploadArea) {
  uploadArea.addEventListener("dragover", (e) => { e.preventDefault(); uploadArea.classList.add("drag-over"); });
  uploadArea.addEventListener("dragleave", () => uploadArea.classList.remove("drag-over"));
  uploadArea.addEventListener("drop", (e) => {
    e.preventDefault();
    uploadArea.classList.remove("drag-over");
    const files = e.dataTransfer.files;
    if (files.length) {
      const input = document.getElementById("fileInput");
      input.files = files;
      uploadKnowledge(input);
    }
  });
}

async function deleteKnowledge(id) {
  if (!confirm("Hapus dokumen ini?")) return;
  await api(`/api/admin/knowledge/${id}`, { method: "DELETE" });
  loadKnowledge();
}

async function loadAll() {
  await Promise.all([loadStats(), loadReports(), loadFaqs(), loadAppointments(), loadKnowledge()]);
}

if (token) { showDashboard(); loadAll(); }
