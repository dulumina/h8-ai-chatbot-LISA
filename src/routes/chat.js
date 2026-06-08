import { Router } from "express";
import { classifyIntent } from "../services/nlu.js";
import { getOrCreateSession, updateSession, getContext, resetSession } from "../services/session.js";
import { searchFaq } from "../services/faq.js";
import { createReport, getReportByTicket } from "../services/report.js";
import { createAppointment, getAvailableServices } from "../services/appointment.js";
import { generateResponse } from "../services/gemini.js";
import { retrieve, formatContext } from "../services/rag.js";

const router = Router();

const LISA_SYSTEM_PROMPT = `Kamu adalah LISA (Layanan Informasi & Aspirasi Warga), asisten digital resmi Pemerintah Daerah yang ramah, membantu, dan profesional.

GUIDELINES:
- Gunakan bahasa Indonesia yang santai namun sopan
- Jawab singkat, padat, jelas (maksimal 3 paragraf)
- Jika ditanya syarat layanan, sebutkan poin-poinnya
- JANGAN pernah meminta data pribadi sensitif seperti password, PIN, atau nomor rekening
- Jika warga marah/kesal, tetap tenang dan bantu
- Jika tidak tahu jawabannya, akui dan tawarkan menghubungkan ke petugas`;

async function handleIdle(session, message) {
  const analysis = await classifyIntent(message);
  const context = { intent: analysis.intent, confidence: analysis.confidence, data: {} };

  switch (analysis.intent) {
    case "cek_persyaratan": {
      const faqs = searchFaq(message);
      if (faqs.length > 0) {
        const reply = faqs.map((f, i) => `${i + 1}. *${f.pertanyaan}*\n${f.jawaban}`).join("\n\n");
        updateSession(session.id, { context: {} });
        return { reply: `Saya temukan informasi berikut:\n\n${reply}\n\nAda lagi yang bisa saya bantu? 😊`, context: {} };
      }
      const ragCtx = formatContext(retrieve(message));
      const reply = await generateResponse(
        ragCtx ? `${ragCtx}\n\nWarga bertanya: "${message}"` : `Warga bertanya: "${message}"\n\nJawab sebagai LISA tentang persyaratan layanan publik. Jika tidak tahu persis, beri info umum dan tawarkan bantuan lebih lanjut.`,
        LISA_SYSTEM_PROMPT
      );
      updateSession(session.id, { context: {} });
      return { reply, context: {} };
    }

    case "cek_jadwal":
    case "cek_biaya": {
      const faqs = searchFaq(message);
      if (faqs.length > 0) {
        const reply = faqs.map((f, i) => `${i + 1}. *${f.pertanyaan}*\n${f.jawaban}`).join("\n\n");
        updateSession(session.id, { context: {} });
        return { reply: `Saya temukan informasi berikut:\n\n${reply}\n\nAda lagi yang bisa saya bantu? 😊`, context: {} };
      }
      const ragCtx2 = formatContext(retrieve(message));
      const reply2 = await generateResponse(
        ragCtx2 ? `${ragCtx2}\n\nWarga bertanya: "${message}"` : `Warga bertanya: "${message}"\n\nJawab sebagai LISA. Jika tidak tahu, informasikan dengan jujur dan tawarkan bantuan.`,
        LISA_SYSTEM_PROMPT
      );
      updateSession(session.id, { context: {} });
      return { reply: reply2, context: {} };
    }

    case "buat_laporan": {
      const newContext = { intent: "buat_laporan", step: "collecting_description", data: { description: message } };
      updateSession(session.id, { state: "awaiting_description", context: newContext });
      return {
        reply: `Baik, saya akan bantu mencatat laporan Anda. 📝\n\nBisa jelaskan lebih detail kejadiannya? Misalnya:\n- Apa yang terjadi?\n- Di mana lokasinya?\n- Seberapa parah?`,
        context: newContext,
      };
    }

    case "lacak_tiket": {
      const ticketMatch = message.match(/#?(LISA-\d{4}-\d{3})/i);
      if (ticketMatch) {
        const report = getReportByTicket(ticketMatch[1]);
        if (report) {
          const statusEmoji = { diterima: "📥", diproses: "🔄", ditugaskan: "👷", selesai: "✅", ditolak: "❌" };
          updateSession(session.id, { context: {} });
          return {
            reply: `Laporan *${report.ticket_number}*\nStatus: ${statusEmoji[report.status] || "📋"} *${report.status.toUpperCase()}*\nDeskripsi: ${report.description}\nLokasi: ${report.location || "-"}\n\nTerima kasih telah mengecek. Kami akan terus update statusnya!`,
            context: {},
          };
        }
        updateSession(session.id, { context: {} });
        return { reply: `Maaf, tiket *${ticketMatch[1]}* tidak ditemukan. Pastikan nomor tiket benar.`, context: {} };
      }
      updateSession(session.id, { state: "awaiting_ticket", context: { intent: "lacak_tiket" } });
      return { reply: "Silakan masukkan nomor tiket laporan Anda (contoh: LISA-2405-001).", context: { intent: "lacak_tiket" } };
    }

    case "ambil_antrean": {
      const services = getAvailableServices();
      const serviceList = services.map((s, i) => `${i + 1}. ${s.name}`).join("\n");
      const newContext = { intent: "ambil_antrean", step: "selecting_service" };
      updateSession(session.id, { state: "awaiting_service", context: newContext });
      return {
        reply: `Silakan pilih layanan yang Anda butuhkan:\n\n${serviceList}\n\nKetik angka atau nama layanannya.`,
        context: newContext,
      };
    }

    case "eskalasi": {
      updateSession(session.id, { context: {} });
      return {
        reply: `Baik, saya akan hubungkan Anda dengan petugas. Mohon tinggalkan nomor telepon yang bisa dihubungi, petugas kami akan menghubungi maksimal 1 jam kerja. 📞\n\nKetik *YA* untuk setuju.`,
        context: { intent: "eskalasi", step: "awaiting_phone" },
      };
    }

    case "sapaan": {
      updateSession(session.id, { context: {} });
      return {
        reply: `Halo! 👋 Saya *LISA* (Layanan Informasi & Aspirasi Warga), asisten digital Pemerintah Daerah.\n\nSaya bisa bantu:\n✅ Cek syarat & jadwal layanan\n✅ Laporan pengaduan\n✅ Ambil antrean online\n✅ Lacak tiket laporan\n\nAda yang bisa saya bantu? 😊`,
        context: {},
      };
    }

    default: {
      const ragCtx = formatContext(retrieve(message));
      const reply = await generateResponse(
        ragCtx ? `${ragCtx}\n\nWarga berkata: "${message}"` : `Warga berkata: "${message}"\n\nJawab sebagai LISA. Jika pertanyaan tidak jelas, tawarkan bantuan yang tersedia.`,
        LISA_SYSTEM_PROMPT
      );
      updateSession(session.id, { context: {} });
      return { reply, context: {} };
    }
  }
}

async function handleStateful(session, message) {
  const context = getContext(session);

  if (session.state === "awaiting_description") {
    context.data.description = message;
    context.step = "collecting_severity";
    updateSession(session.id, { state: "awaiting_severity", context });
    return {
      reply: `Terima kasih. Sudah dicatat: "${message}"\n\nSeberapa parah kejadiannya?\n1️⃣ *Ringan* — masih bisa diatasi\n2️⃣ *Sedang* — mengganggu aktivitas\n3️⃣ *Berat* — berbahaya/tidak bisa diakses\n\nKetik angka 1, 2, atau 3.`,
      context,
    };
  }

  if (session.state === "awaiting_severity") {
    const severityMap = { "1": "ringan", "2": "sedang", "3": "berat", ringan: "ringan", sedang: "sedang", berat: "berat" };
    const severity = severityMap[message.toLowerCase()];
    if (!severity) {
      return { reply: "Silakan pilih tingkat keparahan:\n1️⃣ Ringan\n2️⃣ Sedang\n3️⃣ Berat", context };
    }
    context.data.severity = severity;
    context.step = "collecting_location";
    updateSession(session.id, { state: "awaiting_location", context });
    return { reply: "Baik. Di mana lokasi kejadian? Bisa sebutkan nama jalan, gedung terdekat, atau titik koordinat.", context };
  }

  if (session.state === "awaiting_location") {
    context.data.location = message;
    context.step = "confirming";
    updateSession(session.id, { state: "awaiting_confirm", context });
    return {
      reply: `Berikut ringkasan laporan Anda:\n\n📋 *Deskripsi:* ${context.data.description}\n📍 *Lokasi:* ${context.data.location}\n⚠️ *Tingkat:* ${context.data.severity}\n\nKetik *YA* untuk mengirim laporan, atau *TIDAK* untuk membatalkan.`,
      context,
    };
  }

  if (session.state === "awaiting_confirm") {
    if (message.toLowerCase() === "ya" || message.toLowerCase() === "yes" || message.toLowerCase() === "y") {
      const report = createReport({
        description: context.data.description,
        location: context.data.location,
        severity: context.data.severity,
        warga_name: session.warga_name,
      });
      resetSession(session.id);
      return {
        reply: `✅ Laporan Anda berhasil dikirim!\n\nNomor tiket: *${report.ticket_number}*\n\nLaporan akan segera diproses. Kami akan kabari lagi dalam maksimal 2x24 jam.\n\nGunakan nomor tiket untuk melacak status kapan saja. Terima kasih! 🙏`,
        context: {},
      };
    }
    resetSession(session.id);
    return { reply: "Baik, laporan dibatalkan. Jika ada yang perlu dibantu lagi, silakan hubungi saya kembali 😊", context: {} };
  }

  if (session.state === "awaiting_service") {
    const services = getAvailableServices();
    const idx = parseInt(message, 10);
    let selectedService;
    if (idx >= 1 && idx <= services.length) {
      selectedService = services[idx - 1];
    } else {
      selectedService = services.find(s => s.name.toLowerCase().includes(message.toLowerCase()));
    }
    if (!selectedService) {
      const serviceList = services.map((s, i) => `${i + 1}. ${s.name}`).join("\n");
      return { reply: `Maaf, layanan tidak ditemukan. Silakan pilih:\n\n${serviceList}`, context };
    }
    context.data.service = selectedService;
    context.step = "selecting_date";
    updateSession(session.id, { state: "awaiting_date", context });
    return { reply: `Anda memilih *${selectedService.name}*.\n\nSilakan masukkan tanggal yang diinginkan (format: YYYY-MM-DD).\nContoh: ${new Date(Date.now() + 86400000).toISOString().split("T")[0]}`, context };
  }

  if (session.state === "awaiting_date") {
    const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
    if (!dateRegex.test(message)) {
      return { reply: "Format tanggal salah. Gunakan format YYYY-MM-DD.\nContoh: 2025-06-15", context };
    }
    context.data.date = message;
    context.step = "confirming";
    updateSession(session.id, { state: "awaiting_confirm_appointment", context });
    return {
      reply: `Konfirmasi antrean:\n\n🏢 Layanan: *${context.data.service.name}*\n📅 Tanggal: *${context.data.date}*\n\nKetik *YA* untuk mengonfirmasi, atau *TIDAK* untuk membatalkan.`,
      context,
    };
  }

  if (session.state === "awaiting_confirm_appointment") {
    if (message.toLowerCase() === "ya" || message.toLowerCase() === "yes" || message.toLowerCase() === "y") {
      const apt = createAppointment({
        warga_name: session.warga_name,
        service_type: context.data.service.id,
        appointment_date: context.data.date,
      });
      resetSession(session.id);
      return {
        reply: `✅ Antrean berhasil dibuat!\n\n🏢 *${apt.service_type}*\n📅 ${apt.appointment_date}\n🎫 Nomor antrean: *${apt.queue_number}*\n\nDatang sesuai jadwal dan tunjukkan nomor antrean ini ke petugas. Terima kasih! 🙏`,
        context: {},
      };
    }
    resetSession(session.id);
    return { reply: "Baik, pendaftaran antrean dibatalkan. Silakan hubungi lagi jika perlu 😊", context: {} };
  }

  if (session.state === "awaiting_ticket") {
    const ticketMatch = message.match(/#?(LISA-\d{4}-\d{3})/i);
    if (ticketMatch) {
      const report = getReportByTicket(ticketMatch[1]);
      if (report) {
        const statusEmoji = { diterima: "📥", diproses: "🔄", ditugaskan: "👷", selesai: "✅", ditolak: "❌" };
        resetSession(session.id);
        return {
          reply: `Laporan *${report.ticket_number}*\nStatus: ${statusEmoji[report.status] || "📋"} *${report.status.toUpperCase()}*\nDeskripsi: ${report.description}\nLokasi: ${report.location || "-"}\n\nTerima kasih telah mengecek!`,
          context: {},
        };
      }
    }
    resetSession(session.id);
    return { reply: `Maaf, tiket *${message}* tidak ditemukan. Pastikan nomor tiket benar (contoh: LISA-2405-001).`, context: {} };
  }

  if (session.state === "awaiting_escalation") {
    resetSession(session.id);
    return {
      reply: `Terima kasih, nomor Anda (${message}) sudah dicatat. Petugas kami akan menghubungi Anda maksimal 1 jam kerja. 🙏`,
      context: {},
    };
  }

  resetSession(session.id);
  return handleIdle(session, message);
}

router.post("/warga", async (req, res) => {
  try {
    const { message, session_id, warga_name } = req.body;
    if (!message || !message.trim()) {
      return res.status(400).json({ error: "Pesan tidak boleh kosong" });
    }

    let session = getOrCreateSession(session_id);
    if (warga_name) {
      session = updateSession(session.id, { warga_name });
    }

    let result;
    if (session.state === "idle") {
      result = await handleIdle(session, message.trim());
    } else {
      result = await handleStateful(session, message.trim());
    }

    res.json({
      reply: result.reply,
      session_id: session.id,
      context: result.context,
    });
  } catch (e) {
    console.error("Chat error:", e);
    res.status(500).json({
      reply: "Maaf, terjadi kesalahan. Silakan coba lagi nanti.",
      session_id: req.body.session_id || null,
    });
  }
});

router.post("/reset", (req, res) => {
  const { session_id } = req.body;
  if (session_id) {
    resetSession(session_id);
  }
  res.json({ message: "Sesi direset" });
});

export default router;
