/* ============================================================
   SRG SMART - Kalkulator Restrukturisasi (Murabahah)
   FINAL: Reguler (anuitas) + Irreguler (total angs input)
   - Yield/m: 12 * AngsMargin / OS Pokok (awal periode)   [sesuai rumus Excel]
   - IRR: IRR bulanan dari cashflow, ditampilkan sebagai efektif tahunan
   - Print: hasil cetak header + tabel warna & bold
   ============================================================ */

(function () {
  /* -------------------------
     DOM helpers
  ------------------------- */
  const $ = (id) => document.getElementById(id);
  const val = (id) => ($ (id) ? $(id).value : "");

  /* -------------------------
     Format angka
  ------------------------- */
  function formatIDR(num, decimals = 0) {
    if (num === null || num === undefined || num === "") return "";
    const n = Number(num);
    if (!Number.isFinite(n)) return "";
    return n.toLocaleString("id-ID", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
  }

  function parseIDR(str) {
    if (str === null || str === undefined) return 0;
    const s = String(str).trim();
    if (!s) return 0;
    // dukung input: 1.000.000 atau 1000000
    const clean = s.replace(/[^\d]/g, "");
    return clean ? Number(clean) : 0;
  }

  function parsePercent(str) {
    if (!str) return 0;
    const s = String(str).replace(",", ".").replace("%", "").trim();
    const n = Number(s);
    return Number.isFinite(n) ? n : 0;
  }

  /* -------------------------
     Tanggal
  ------------------------- */
  function parseDateFlexible(v) {
    if (!v) return null;
    // YYYY-MM-DD
    if (/^\d{4}-\d{2}-\d{2}$/.test(v)) {
      const d = new Date(v + "T00:00:00");
      return Number.isNaN(d.getTime()) ? null : d;
    }
    // dd/mm/yyyy
    const m = String(v).match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if (m) {
      const dd = Number(m[1]);
      const mm = Number(m[2]) - 1;
      const yy = Number(m[3]);
      const d = new Date(yy, mm, dd);
      return Number.isNaN(d.getTime()) ? null : d;
    }
    const d = new Date(v);
    return Number.isNaN(d.getTime()) ? null : d;
  }

  function formatDMY(d) {
    const dd = String(d.getDate()).padStart(2, "0");
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const yy = d.getFullYear();
    return `${dd}/${mm}/${yy}`;
  }

  function addMonths(dateObj, months) {
    const d = new Date(dateObj.getTime());
    const day = d.getDate();
    d.setMonth(d.getMonth() + months);
    if (d.getDate() < day) d.setDate(0);
    return d;
  }

  /* -------------------------
     UI: Required (emas)
  ------------------------- */
  function setRequiredGold(ids) {
    ids.forEach((id) => {
      const el = $(id);
      if (el) el.classList.add("must-fill");
    });
  }

  function attachMoneyFormatOnBlur(ids) {
    ids.forEach((id) => {
      const el = $(id);
      if (!el) return;

      el.addEventListener("input", () => {
        // biarkan mengetik bebas digit, jangan paksa format per keypress (menghindari "mentok 4 angka")
        // kita hanya bersihkan karakter non-digit ringan:
        const raw = el.value;
        el.value = raw.replace(/[^\d.]/g, "").replace(/\./g, ""); // user boleh ketik titik, tapi kita hilangkan sementara
      });

      el.addEventListener("blur", () => {
        const n = parseIDR(el.value);
        el.value = n ? formatIDR(n) : "";
      });
    });
  }

  /* -------------------------
     MPO Grace (placeholder logic)
     (Silakan Pak Mansur sesuaikan mapping max grace sesuai MPO/SPB final)
  ------------------------- */
  function getMaxGraceByMPO(statusDampak, kategori) {
    // Default aman:
    // - Langsung: Ringan 6, Sedang 9, Berat 12
    // - Tidak langsung: Ringan 12, Sedang 12, Berat 12  (Bapak bisa ubah)
    const isLangsung = statusDampak === "langsung";
    const k = (kategori || "ringan").toLowerCase();

    if (isLangsung) {
      if (k === "ringan") return 6;
      if (k === "sedang") return 9;
      return 12;
    }
    // tidak langsung
    if (k === "ringan") return 12;
    if (k === "sedang") return 12;
    return 12;
  }

  function refreshMPOInfo() {
    const s = val("statusDampak");
    const k = val("kategori");
    const maxGrace = getMaxGraceByMPO(s, k);

    $("infoMPO").textContent =
      `Sesuai MPO (SME): ${s === "langsung" ? "Terdampak Langsung" : "Terdampak Tidak Langsung"} — ` +
      `${k.charAt(0).toUpperCase() + k.slice(1)} — Grace maksimal ${maxGrace} bulan.`;

    $("graceHint").textContent = `Maksimal grace = ${maxGrace} bulan (sesuai MPO).`;

    // isi dropdown graceMonths 0..maxGrace
    const gSel = $("graceMonths");
    if (!gSel) return;
    const curr = Number(val("graceMonths") || 0);

    gSel.innerHTML = "";
    for (let i = 0; i <= maxGrace; i++) {
      const opt = document.createElement("option");
      opt.value = String(i);
      opt.textContent = String(i);
      gSel.appendChild(opt);
    }
    gSel.value = String(Math.min(curr, maxGrace));
  }

  function syncGraceUI() {
    const hasGrace = val("hasGrace") === "yes";
    const graceMonthsSel = $("graceMonths");
    const graceTypeSel = $("graceType");
    const kemampuan = $("kemampuanBayar");

    if (graceMonthsSel) graceMonthsSel.disabled = !hasGrace;
    if (graceTypeSel) graceTypeSel.disabled = !hasGrace;
    if (kemampuan) {
      kemampuan.disabled = !hasGrace;
      if (!hasGrace) kemampuan.value = "";
    }

    // jika grace = 0, otomatis disable kemampuan bayar juga
    const g = Number(val("graceMonths") || 0);
    if (!hasGrace || g === 0) {
      if (kemampuan) kemampuan.disabled = true;
    } else {
      if (kemampuan) kemampuan.disabled = false;
    }
  }

  /* -------------------------
     IRR: Newton-Raphson (monthly)
  ------------------------- */
  function npv(rate, cashflows) {
    let sum = 0;
    for (let t = 0; t < cashflows.length; t++) {
      sum += cashflows[t] / Math.pow(1 + rate, t);
    }
    return sum;
  }
  function dNpv(rate, cashflows) {
    let sum = 0;
    for (let t = 1; t < cashflows.length; t++) {
      sum += -t * cashflows[t] / Math.pow(1 + rate, t + 0);
    }
    return sum;
  }
  function irrMonthly(cashflows) {
    // butuh ada negatif & positif
    const hasNeg = cashflows.some((x) => x < 0);
    const hasPos = cashflows.some((x) => x > 0);
    if (!hasNeg || !hasPos) return null;

    let r = 0.01; // initial guess 1%/bulan
    for (let i = 0; i < 80; i++) {
      const f = npv(r, cashflows);
      const fp = dNpv(r, cashflows);
      if (!Number.isFinite(f) || !Number.isFinite(fp) || Math.abs(fp) < 1e-12) break;
      const next = r - f / fp;

      if (!Number.isFinite(next)) break;
      // clamp agar tidak liar
      r = Math.max(-0.95, Math.min(5, next));

      if (Math.abs(f) < 1e-6) return r;
    }
    // fallback: if close enough
    const fEnd = npv(r, cashflows);
    if (Number.isFinite(fEnd) && Math.abs(fEnd) < 1e-2) return r;
    return null;
  }

  /* -------------------------
     Murabahah Engine
     Reguler: anuitas setelah grace
     Irreguler: total angs input setelah grace (minimum margin)
  ------------------------- */
  function annuityPayment(P, r, n) {
    if (n <= 0) return 0;
    if (r === 0) return P / n;
    return P * r / (1 - Math.pow(1 + r, -n));
  }

  function buildIrregInputs(n) {
    const body = $("irregBody");
    if (!body) return;
    body.innerHTML = "";

    for (let i = 1; i <= n; i++) {
      const tr = document.createElement("tr");
      const td1 = document.createElement("td");
      td1.textContent = String(i);

      const td2 = document.createElement("td");
      const inp = document.createElement("input");
      inp.type = "text";
      inp.inputMode = "numeric";
      inp.placeholder = "contoh: 11.630.879";
      inp.dataset.idx = String(i);

      // input: jangan format tiap ketik
      inp.addEventListener("input", () => {
        inp.value = inp.value.replace(/[^\d]/g, "");
      });
      inp.addEventListener("blur", () => {
        const n = parseIDR(inp.value);
        inp.value = n ? formatIDR(n) : "";
      });

      td2.appendChild(inp);
      tr.appendChild(td1);
      tr.appendChild(td2);
      body.appendChild(tr);
    }
  }

  function readIrregTotals(n) {
    const body = $("irregBody");
    if (!body) return [];
    const inputs = Array.from(body.querySelectorAll("input"));
    const arr = [];
    for (let i = 1; i <= n; i++) {
      const inp = inputs.find(x => Number(x.dataset.idx) === i);
      const v = inp ? parseIDR(inp.value) : 0;
      arr.push(v);
    }
    return arr;
  }

  function generateMurabahah(params) {
    const {
      mode,                 // reguler | irreguler
      osPokok,
      ratePa,
      tenorAwal,
      addTenor,
      startDate,
      hasGrace,
      graceMonths,
      graceType,            // bayar-margin | tunda-semua
      irregTotalsAfterGrace // array total angs per bulan (n=tenorBayar)
    } = params;

    const totalTenor = Math.max(0, Number(tenorAwal || 0) + Number(addTenor || 0));
    if (!startDate || !(startDate instanceof Date) || Number.isNaN(startDate.getTime())) throw new Error("Tanggal restruktur tidak valid.");
    if (totalTenor <= 0) throw new Error("Tenor total harus > 0.");
    if (osPokok <= 0) throw new Error("OS Pokok harus > 0.");
    if (ratePa <= 0) throw new Error("Margin rate harus > 0.");

    const r = (ratePa / 100) / 12; // monthly
    const g = hasGrace ? Math.min(Math.max(0, Number(graceMonths || 0)), totalTenor) : 0;
    const nBayar = totalTenor - g;

    let sisaPokok = osPokok;

    // Reguler: hitung angsuran tetap setelah grace (anuitas)
    const angsTetap = (mode === "reguler") ? annuityPayment(osPokok, r, nBayar) : 0;

    // OS Margin (sisa margin) kita track sebagai akumulasi margin sisa:
    // definisi praktis: sisa margin = total margin plan dari periode berjalan hingga selesai.
    // Untuk tujuan laporan seperti excel Bapak, kita hitung OS Margin sebagai:
    // OS Margin awal = total OS Pemby - OS Pokok
    // total OS Pemby = sum total angs (grace + setelah grace)
    // Maka OS Margin setiap bulan = OS Margin awal - kumulatif angs margin yang sudah dibayar.
    // (Ini konsisten untuk kebutuhan output & excel)
    const rows = [];
    const margins = [];   // angs margin per periode
    const totals = [];    // total angs per periode

    // pass 1: generate pokok/margin/total + sisa pokok
    for (let i = 1; i <= totalTenor; i++) {
      const tgl = addMonths(startDate, i);

      const inGrace = (g > 0 && i <= g);
      let angsPokok = 0;
      let angsMargin = 0;
      let totalAngs = 0;

      const osPokokAwalPeriode = sisaPokok;

      if (inGrace) {
        if (graceType === "tunda-semua") {
          angsPokok = 0;
          angsMargin = 0;
          totalAngs = 0;
        } else {
          // bayar margin saja: margin = sisa pokok * r (karena pokok tidak turun)
          angsPokok = 0;
          angsMargin = osPokokAwalPeriode * r;
          totalAngs = angsMargin;
        }
      } else {
        if (mode === "reguler") {
          angsMargin = osPokokAwalPeriode * r;
          totalAngs = angsTetap;
          angsPokok = Math.max(0, totalAngs - angsMargin);
          // jika last rounding
          if (i === totalTenor) {
            // kunci pelunasan
            angsPokok = osPokokAwalPeriode;
            totalAngs = angsPokok + angsMargin;
          }
        } else {
          // irreguler: total diinput untuk bulan setelah grace (index 1..nBayar)
          const idxAfter = i - g; // 1..nBayar
          const plannedTotal = Number(irregTotalsAfterGrace?.[idxAfter - 1] || 0);
          angsMargin = osPokokAwalPeriode * r;
          totalAngs = plannedTotal;

          // kunci minimal: total >= margin
          if (totalAngs < angsMargin) {
            totalAngs = angsMargin;
            angsPokok = 0;
          } else {
            angsPokok = totalAngs - angsMargin;
          }

          // jangan melebihi sisa pokok
          if (angsPokok > osPokokAwalPeriode) {
            angsPokok = osPokokAwalPeriode;
            totalAngs = angsPokok + angsMargin;
          }

          // last period: lunasi
          if (i === totalTenor && sisaPokok - angsPokok > 0) {
            angsPokok = osPokokAwalPeriode;
            totalAngs = angsPokok + angsMargin;
          }
        }
      }

      // update sisa pokok
      sisaPokok = Math.max(0, sisaPokok - angsPokok);

      // Yield/m sesuai rumus excel: 12 * AngsMargin / OS Pokok (awal periode)
      const yieldM = (osPokokAwalPeriode > 0) ? (12 * angsMargin / osPokokAwalPeriode) : 0;

      margins.push(angsMargin);
      totals.push(totalAngs);

      rows.push({
        i,
        tgl,
        angsPokok,
        angsMargin,
        totalAngs,
        sisaPokok,
        yieldM,
        osPokokAwalPeriode
      });
    }

    // total OS pemby dan OS margin awal
    const totalOsPemby = totals.reduce((a, b) => a + b, 0);
    const osMarginAwal = Math.max(0, totalOsPemby - osPokok);

    // hitung sisa OS margin per periode = OS margin awal - kumulatif margin dibayar
    let sisaMargin = osMarginAwal;
    for (let k = 0; k < rows.length; k++) {
      sisaMargin = Math.max(0, sisaMargin - margins[k]);
      rows[k].sisaMargin = sisaMargin;
    }

    return { rows, totalOsPemby, osMarginAwal };
  }

  /* -------------------------
     Render Table
  ------------------------- */
  function setTable(headers, rows2d) {
    const table = $("resultTable");
    const thead = table.querySelector("thead");
    const tbody = table.querySelector("tbody");

    thead.innerHTML = "";
    const trh = document.createElement("tr");
    headers.forEach((h) => {
      const th = document.createElement("th");
      th.textContent = h;
      trh.appendChild(th);
    });
    thead.appendChild(trh);

    tbody.innerHTML = "";
    rows2d.forEach((r) => {
      const tr = document.createElement("tr");
      r.forEach((c, idx) => {
        const td = document.createElement("td");
        if (idx === 0) td.className = "center";
        if (idx >= 2 && idx <= 6) td.className = "num";
        if (idx === 7) td.className = "num";
        td.textContent = c;
        tr.appendChild(td);
      });
      tbody.appendChild(tr);
    });
  }

  /* -------------------------
     Summary + Validation Grace
  ------------------------- */
  function setSummary(meta) {
    $("oNama").textContent = meta.nama || "-";
    $("oLoan").textContent = meta.noLoan || "-";
    $("oOsPokok").textContent = formatIDR(meta.osPokok, 2);
    $("oOsMargin").textContent = formatIDR(meta.osMarginAwal, 2);

    $("oProduk").textContent = meta.produk || "BSI SME";
    $("oTglAwal").textContent = meta.tglAwal || "-";
    $("oDenda").textContent = "-";
    $("oTotalOs").textContent = formatIDR(meta.totalOsPemby, 2);

    $("oKategori").textContent = meta.kategori || "-";
    $("oKemampuan").textContent = meta.kemampuanBayar ? formatIDR(meta.kemampuanBayar) : "-";
    $("oGrace").textContent = meta.graceText || "-";
    $("oAddTenor").textContent = String(meta.addTenor || 0);
    $("oMinMargin").textContent = `${meta.ratePa.toFixed(2)}% p.a`;
    $("oSisaTenor").textContent = String(meta.totalTenor || 0);
    $("oMinBayar").textContent = formatIDR(meta.minimalBayar, 2);

    // IRR
    $("oIrr").textContent = meta.irrText || "-";

    // Grace validation
    const box = $("graceStatusBox");
    const bannerOk = $("graceBanner");
    const bannerWarn = $("warnBanner");

    box.style.display = "none";
    bannerOk.style.display = "none";
    bannerWarn.style.display = "none";

    if (meta.hasGrace && meta.graceMonths > 0 && meta.graceType === "bayar-margin") {
      // angsuran grace max
      const angsGraceMax = meta.maxGraceAngs || 0;
      const kb = meta.kemampuanBayar || 0;

      box.style.display = "block";
      if (angsGraceMax <= kb && kb > 0) {
        box.className = "grace-status ok";
        $("gsBig").textContent = "LULUS VALIDASI GRACE";
        $("gsDesc").textContent = `Angsuran grace max Rp ${formatIDR(angsGraceMax)} ≤ Kemampuan Bayar Rp ${formatIDR(kb)}`;

        bannerOk.style.display = "block";
        bannerOk.className = "banner ok";
        bannerOk.textContent = `LULUS VALIDASI GRACE: Angsuran grace max Rp ${formatIDR(angsGraceMax)} ≤ Kemampuan Bayar Rp ${formatIDR(kb)}`;
      } else {
        box.className = "grace-status warn";
        $("gsBig").textContent = "TIDAK LAYAK";
        $("gsDesc").textContent = `Angsuran grace Rp ${formatIDR(angsGraceMax)} > Kemampuan Bayar Rp ${formatIDR(kb)}`;

        bannerWarn.style.display = "block";
        bannerWarn.className = "banner warn";
        bannerWarn.textContent = `TIDAK LAYAK: Angsuran grace Rp ${formatIDR(angsGraceMax)} > Kemampuan Bayar Rp ${formatIDR(kb)}`;
      }
    }
  }

  /* -------------------------
     Export Excel
     (Header dibuat 3 kolom blok seperti contoh Bapak)
  ------------------------- */
  function exportExcel(state) {
    if (!window.XLSX) {
      alert("Library XLSX belum terpasang.");
      return;
    }
    if (!state || !state.rows || !state.rows.length) {
      alert("Belum ada jadwal. Klik Generate dulu.");
      return;
    }

    const { meta, rows } = state;

    const wsData = [];
    wsData.push([`Jadwal Angsuran Restrukturisasi Nasabah (Murabahah)`]);
    wsData.push([`Terdampak Bencana • Mode: ${meta.modeLabel} • Dampak: ${meta.statusDampakLabel} • Kategori: ${meta.kategoriLabel}`]);
    wsData.push([]);

    // blok 3 kolom (kiri-tengah-kanan) seperti contoh excel
    // kiri
    wsData.push(["Nama:", meta.nama, "", "Produk:", meta.produk, "", "Kategori:", meta.kategoriLabel]);
    wsData.push(["No Loan:", meta.noLoan, "", "Tgl Angs Awal:", meta.tglAwalISO, "", "Kemampuan bayar:", meta.kemampuanBayar ? meta.kemampuanBayar : ""]);
    wsData.push(["OS Pokok:", meta.osPokok, "", "Denda:", "-", "", "Grace Periode:", meta.graceTextShort]);
    wsData.push(["OS Margin:", meta.osMarginAwal, "", "Total OS Pemby:", meta.totalOsPemby, "", "Tambahan Tenor:", meta.addTenor]);
    wsData.push(["", "", "", "IRR Akhir:", meta.irrValueExcel || "", "", "Minimum Margin:", `${meta.ratePa.toFixed(2)}%`]);
    wsData.push(["", "", "", "", "", "", "Sisa Tenor:", meta.totalTenor]);
    wsData.push(["", "", "", "", "", "", "Minimal Bayar:", meta.minimalBayar]);
    wsData.push([]);

    wsData.push(["Angs ke", "Tanggal Angs", "Angs Pokok", "Angs Margin", "Total Angs", "Sisa OS Pokok", "Sisa OS Margin", "Yield/m"]);

    rows.forEach((r) => {
      wsData.push([
        r.i,
        formatDMY(r.tgl),
        r.angsPokok,
        r.angsMargin,
        r.totalAngs,
        r.sisaPokok,
        r.sisaMargin,
        r.yieldM
      ]);
    });

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet(wsData);

    // merge judul
    ws["!merges"] = [
      { s: { r: 0, c: 0 }, e: { r: 0, c: 7 } },
      { s: { r: 1, c: 0 }, e: { r: 1, c: 7 } },
    ];

    // lebar kolom
    ws["!cols"] = [
      { wch: 8 },
      { wch: 14 },
      { wch: 16 },
      { wch: 16 },
      { wch: 16 },
      { wch: 18 },
      { wch: 18 },
      { wch: 10 },
    ];

    // format angka untuk numeric area
    const startRowTable = 12; // (1-indexed excel row) kira-kira; kita set format pada range tabel dinamis
    const first = wsData.findIndex(r => r[0] === "Angs ke") + 1; // 1-based row
    const firstData = first + 1;
    const lastData = firstData + rows.length - 1;

    // kolom C..G numeric, H persen
    for (let rr = firstData; rr <= lastData; rr++) {
      ["C","D","E","F","G"].forEach(col => {
        const addr = `${col}${rr}`;
        if (ws[addr] && typeof ws[addr].v === "number") ws[addr].z = "#,##0.00";
      });
      const hAddr = `H${rr}`;
      if (ws[hAddr] && typeof ws[hAddr].v === "number") ws[hAddr].z = "0.00%";
    }

    XLSX.utils.book_append_sheet(wb, ws, "Murabahah");
    const safeNama = String(meta.nama || "Nasabah").replace(/[^\w\- ]+/g, "").trim().replace(/\s+/g, "_");
    XLSX.writeFile(wb, `Jadwal_Restruktur_Murabahah_${safeNama}.xlsx`);
  }

  /* -------------------------
     PRINT (window baru)
  ------------------------- */
  function printSchedule(state) {
    if (!state || !state.rows || !state.rows.length) {
      alert("Belum ada jadwal. Klik Generate dulu.");
      return;
    }

    const { meta, rows } = state;

    const style = `
      <style>
        body{font-family:Arial, sans-serif; margin:18px; color:#111}
        .headbar{
          background:#0b6f72; color:#fff; padding:12px 14px; border-radius:10px;
          display:flex; justify-content:space-between; align-items:center;
        }
        .h1{font-size:16px; font-weight:900; letter-spacing:.3px}
        .h2{font-size:12px; opacity:.95; margin-top:3px}
        .meta{font-size:11px; line-height:1.4; text-align:right}
        .subline{margin:10px 0 10px; font-size:12px; font-weight:700}
        .grid{
          display:grid; grid-template-columns: 1fr 1fr 1fr; gap:10px; margin:10px 0 12px;
        }
        .box{
          border:1px solid #cfe0ea; border-radius:10px; padding:10px 10px; background:#fbfdff;
          font-size:12px;
        }
        .row{display:flex; justify-content:space-between; gap:10px; padding:4px 0; border-bottom:1px dashed #e3eff6}
        .row:last-child{border-bottom:0}
        .row span{color:#555; font-weight:700}
        .row b{font-weight:900}
        .irr{
          margin-top:8px; background:#edf7f7; border:1px solid #cfe0ea; border-radius:10px; padding:8px 9px;
          display:flex; justify-content:space-between; font-weight:900;
        }
        table{width:100%; border-collapse:collapse; margin-top:10px; font-size:11px}
        th{
          background:#c8a12a; color:#111; padding:8px 8px; text-align:left; border-bottom:2px solid #b8921f;
          font-weight:900;
        }
        td{padding:7px 8px; border-bottom:1px solid #eee}
        tr:nth-child(even){background:#fafafa}
        td.num{text-align:right; font-variant-numeric: tabular-nums}
        .banner{
          margin:10px 0 10px; padding:10px 10px; border-radius:10px; font-weight:900;
          border:1px solid #bfe6c9; background:#e8f6ee; color:#0b3b3d;
        }
        .banner.warn{
          border-color:#f5bcbc; background:#fdecec; color:#3b0b0b;
        }
        @media print{
          .no-print{display:none}
        }
      </style>
    `;

    const graceBanner = meta.graceBannerText
      ? `<div class="banner ${meta.graceBannerType === "warn" ? "warn" : ""}">${meta.graceBannerText}</div>`
      : "";

    const rowsHtml = rows.map(r => `
      <tr>
        <td style="text-align:center">${r.i}</td>
        <td>${formatDMY(r.tgl)}</td>
        <td class="num">${formatIDR(r.angsPokok, 0)}</td>
        <td class="num">${formatIDR(r.angsMargin, 0)}</td>
        <td class="num">${formatIDR(r.totalAngs, 0)}</td>
        <td class="num">${formatIDR(r.sisaPokok, 0)}</td>
        <td class="num">${formatIDR(r.sisaMargin, 0)}</td>
        <td class="num">${(r.yieldM * 100).toFixed(2)}%</td>
      </tr>
    `).join("");

    const html = `
      <html>
      <head>
        <meta charset="utf-8" />
        <title>Cetak Jadwal Murabahah</title>
        ${style}
      </head>
      <body>
        <div class="headbar">
          <div>
            <div class="h1">JADWAL ANGSURAN RESTRUKTURISASI NASABAH (MURABAHAH)</div>
            <div class="h2">Terdampak Bencana • Mode: ${meta.modeLabel} • Dampak: ${meta.statusDampakLabel} • Kategori: ${meta.kategoriLabel}</div>
          </div>
          <div class="meta">
            <div>Version: v1.0</div>
            <div>Last Update: 11/01/2026</div>
            <div>Developed by Muhammad Mansur</div>
          </div>
        </div>

        <div class="grid">
          <div class="box">
            <div class="row"><span>Nama</span><b>${meta.nama || "-"}</b></div>
            <div class="row"><span>No Loan</span><b>${meta.noLoan || "-"}</b></div>
            <div class="row"><span>OS Pokok</span><b>${formatIDR(meta.osPokok, 2)}</b></div>
            <div class="row"><span>OS Margin</span><b>${formatIDR(meta.osMarginAwal, 2)}</b></div>
          </div>
          <div class="box">
            <div class="row"><span>Produk</span><b>${meta.produk}</b></div>
            <div class="row"><span>Tgl Angs Awal</span><b>${meta.tglAwal}</b></div>
            <div class="row"><span>Denda</span><b>-</b></div>
            <div class="row"><span>Total OS Pemby</span><b>${formatIDR(meta.totalOsPemby, 2)}</b></div>
            <div class="irr"><span>IRR Akhir</span><b>${meta.irrText || "-"}</b></div>
          </div>
          <div class="box">
            <div class="row"><span>Kategori</span><b>${meta.kategoriLabel}</b></div>
            <div class="row"><span>Kemampuan bayar</span><b>${meta.kemampuanBayar ? formatIDR(meta.kemampuanBayar) : "-"}</b></div>
            <div class="row"><span>Grace Periode</span><b>${meta.graceText}</b></div>
            <div class="row"><span>Tambahan Tenor</span><b>${meta.addTenor}</b></div>
            <div class="row"><span>Minimum Margin</span><b>${meta.ratePa.toFixed(2)}% p.a</b></div>
            <div class="row"><span>Sisa Tenor</span><b>${meta.totalTenor}</b></div>
            <div class="row"><span>Minimal Bayar</span><b>${formatIDR(meta.minimalBayar, 2)}</b></div>
          </div>
        </div>

        ${graceBanner}

        <table>
          <thead>
            <tr>
              <th>Angs ke</th>
              <th>Tanggal Angs</th>
              <th>Angs Pokok</th>
              <th>Angs Margin</th>
              <th>Total Angs</th>
              <th>Sisa OS Pokok</th>
              <th>Sisa OS Margin</th>
              <th>Yield/m</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml}
          </tbody>
        </table>

        <script>
          window.onload = () => { window.print(); };
        </script>
      </body>
      </html>
    `;

    const w = window.open("", "_blank");
    w.document.open();
    w.document.write(html);
    w.document.close();
  }

  /* -------------------------
     Generate Handler
  ------------------------- */
  function handleGenerate() {
    try {
      // required fields
      const requiredIds = ["namaNasabah", "cabang", "tglRestruktur", "plafond", "osPokok", "sisaTenor", "addTenor", "mrbRate"];
      for (const id of requiredIds) {
        if (!val(id)) {
          alert("Kolom emas (*) wajib diisi.");
          $(id)?.focus();
          return;
        }
      }

      const akad = val("akad");
      if (akad !== "murabahah") {
        alert("Versi final ini khusus Murabahah.");
        return;
      }

      const mode = val("modeJadwal"); // reguler | irreguler

      const nama = val("namaNasabah").trim();
      const noLoan = val("noLoan").trim() || "-";
      const cabang = val("cabang").trim();

      const dt = parseDateFlexible(val("tglRestruktur"));
      if (!dt) {
        alert("Tanggal restruktur tidak valid. Gunakan date picker atau format dd/mm/yyyy.");
        $("tglRestruktur")?.focus();
        return;
      }

      const plafond = parseIDR(val("plafond"));
      const osPokok = parseIDR(val("osPokok"));
      const tenorAwal = Number(parseIDR(val("sisaTenor")) || Number(val("sisaTenor")) || 0);
      const addTenor = Number(parseIDR(val("addTenor")) || Number(val("addTenor")) || 0);
      const ratePa = parsePercent(val("mrbRate"));

      if (plafond <= 0 || osPokok <= 0) {
        alert("Plafond Awal dan OS Pokok harus > 0.");
        return;
      }
      if (ratePa <= 0) {
        alert("Margin Rate tidak valid. Contoh: 12 atau 12,5");
        return;
      }

      const totalTenor = tenorAwal + addTenor;

      const statusDampak = val("statusDampak");
      const kategori = val("kategori");
      const maxGrace = getMaxGraceByMPO(statusDampak, kategori);

      const hasGrace = val("hasGrace") === "yes";
      const graceMonths = hasGrace ? Number(val("graceMonths") || 0) : 0;

      if (graceMonths > maxGrace) {
        alert(`Grace melebihi MPO. Maksimal grace untuk kombinasi ini adalah ${maxGrace} bulan.`);
        return;
      }

      const graceType = hasGrace ? val("graceType") : "bayar-margin";

      const kemampuanBayar = hasGrace && graceMonths > 0 ? parseIDR(val("kemampuanBayar")) : 0;
      if (hasGrace && graceMonths > 0 && graceType === "bayar-margin" && kemampuanBayar <= 0) {
        alert("Kemampuan Bayar wajib diisi jika grace > 0 (bayar margin saja).");
        $("kemampuanBayar")?.focus();
        return;
      }

      const nBayar = totalTenor - graceMonths;
      if (nBayar <= 0) {
        alert("Tenor bayar setelah grace harus > 0. Periksa grace dan tenor.");
        return;
      }

      let irregTotalsAfterGrace = [];
      if (mode === "irreguler") {
        irregTotalsAfterGrace = readIrregTotals(nBayar);
        // minimal: user tidak boleh semua kosong
        const sum = irregTotalsAfterGrace.reduce((a,b)=>a+b,0);
        if (sum <= 0) {
          alert("Mode Irreguler: mohon isi Total Angs per bulan (setelah grace).");
          return;
        }
      }

      // generate schedule
      const startDate = dt;
      const out = generateMurabahah({
        mode,
        osPokok,
        ratePa,
        tenorAwal,
        addTenor,
        startDate,
        hasGrace,
        graceMonths,
        graceType,
        irregTotalsAfterGrace
      });

      const rows = out.rows;

      // Minimal bayar (rule praktis): max total selama grace (bayar margin) atau 0 jika tunda
      let minimalBayar = 0;
      let maxGraceAngs = 0;
      if (hasGrace && graceMonths > 0) {
        for (let i = 0; i < graceMonths; i++) {
          maxGraceAngs = Math.max(maxGraceAngs, rows[i].totalAngs);
        }
        minimalBayar = maxGraceAngs;
      } else {
        // jika tidak grace, minimal bayar = angsuran periode 1
        minimalBayar = rows[0]?.totalAngs || 0;
      }

      // IRR cashflow:
      // t0: -OS Pokok (disbursement/ outstanding as principal basis)
      // t1..n: + Total Angs
      const cfs = [-osPokok, ...rows.map(r => r.totalAngs)];
      const irrM = irrMonthly(cfs);
      const irrAnnualEff = (irrM === null) ? null : (Math.pow(1 + irrM, 12) - 1);

      const irrText = (irrAnnualEff === null)
        ? "-"
        : (irrAnnualEff * 100).toFixed(2).replace(".", ",") + "%";

      // header tgl angs awal = bulan 1
      const tglAwal = formatDMY(rows[0].tgl);
      const tglAwalISO = `${rows[0].tgl.getFullYear()}-${String(rows[0].tgl.getMonth()+1).padStart(2,"0")}-${String(rows[0].tgl.getDate()).padStart(2,"0")}`;

      // Grace text
      const graceText = (hasGrace && graceMonths > 0)
        ? `${graceMonths} bulan (${graceType === "bayar-margin" ? "Bayar margin" : "Tunda semua"})`
        : "0 bulan";

      const graceTextShort = (hasGrace && graceMonths > 0) ? `${graceMonths}/${maxGrace}` : `0/${maxGrace}`;

      // set summary UI
      const meta = {
        nama,
        noLoan,
        cabang,
        produk: "BSI SME",
        kategoriLabel: kategori,
        statusDampakLabel: (statusDampak === "langsung") ? "Langsung" : "Tidak Langsung",
        modeLabel: (mode === "reguler") ? "Reguler" : "Irreguler",

        plafond,
        osPokok,
        totalTenor,
        addTenor,
        ratePa,

        hasGrace,
        graceMonths,
        graceType,
        kemampuanBayar,

        tglAwal,
        tglAwalISO,
        graceText,
        graceTextShort,

        osMarginAwal: out.osMarginAwal,
        totalOsPemby: out.totalOsPemby,

        minimalBayar,
        maxGraceAngs,

        irrText,
        irrValueExcel: (irrAnnualEff === null) ? "" : irrAnnualEff, // numerik excel (format %)
      };

      // banner text untuk print
      if (hasGrace && graceMonths > 0 && graceType === "bayar-margin") {
        if (maxGraceAngs <= kemampuanBayar && kemampuanBayar > 0) {
          meta.graceBannerText = `LULUS VALIDASI GRACE: Angsuran grace max Rp ${formatIDR(maxGraceAngs)} ≤ Kemampuan Bayar Rp ${formatIDR(kemampuanBayar)}`;
          meta.graceBannerType = "ok";
        } else {
          meta.graceBannerText = `TIDAK LAYAK: Angsuran grace Rp ${formatIDR(maxGraceAngs)} > Kemampuan Bayar Rp ${formatIDR(kemampuanBayar)}`;
          meta.graceBannerType = "warn";
        }
      } else {
        meta.graceBannerText = "";
      }

      // render output + table
      $("emptyState").style.display = "none";
      $("outputWrap").style.display = "block";

      setSummary(meta);

      const headers = ["Angs ke", "Tanggal", "Angs Pokok", "Angs Margin", "Total Angs", "Sisa OS Pokok", "Sisa OS Margin", "Yield/m"];

      const rows2d = rows.map(r => ([
        r.i,
        formatDMY(r.tgl),
        formatIDR(r.angsPokok, 0),
        formatIDR(r.angsMargin, 0),
        formatIDR(r.totalAngs, 0),
        formatIDR(r.sisaPokok, 0),
        formatIDR(r.sisaMargin, 0),
        (r.yieldM * 100).toFixed(2) + "%"
      ]));

      setTable(headers, rows2d);

      // simpan state global untuk print/export
      window.__SRG_STATE__ = { meta, rows };

    } catch (e) {
      alert(e?.message || "Terjadi kesalahan saat generate.");
      console.error(e);
    }
  }

  /* -------------------------
     Mode switch: Irreguler
  ------------------------- */
  function syncModeUI() {
    const mode = val("modeJadwal");
    const card = $("cardIrreguler");

    // butuh nBayar untuk tabel irreg
    const tenorAwal = Number(parseIDR(val("sisaTenor")) || Number(val("sisaTenor")) || 0);
    const addTenor = Number(parseIDR(val("addTenor")) || Number(val("addTenor")) || 0);
    const hasGrace = val("hasGrace") === "yes";
    const graceMonths = hasGrace ? Number(val("graceMonths") || 0) : 0;

    const totalTenor = tenorAwal + addTenor;
    const nBayar = Math.max(0, totalTenor - graceMonths);

    if (mode === "irreguler") {
      card.style.display = "block";
      if (nBayar > 0) buildIrregInputs(nBayar);
    } else {
      card.style.display = "none";
    }
  }

  /* -------------------------
     INIT
  ------------------------- */
  function init() {
    // required fields gold
    setRequiredGold([
      "namaNasabah", "cabang", "tglRestruktur",
      "plafond", "osPokok", "sisaTenor", "addTenor",
      "mrbRate", "kemampuanBayar"
    ]);

    // format uang on blur (anti-mentok)
    attachMoneyFormatOnBlur(["plafond", "osPokok", "kemampuanBayar"]);

    // default: grace dropdown via MPO
    refreshMPOInfo();

    // listeners MPO
    $("statusDampak")?.addEventListener("change", () => { refreshMPOInfo(); syncModeUI(); });
    $("kategori")?.addEventListener("change", () => { refreshMPOInfo(); syncModeUI(); });

    // grace listeners
    $("hasGrace")?.addEventListener("change", () => { syncGraceUI(); syncModeUI(); });
    $("graceMonths")?.addEventListener("change", () => { syncGraceUI(); syncModeUI(); });

    // mode listeners
    $("modeJadwal")?.addEventListener("change", syncModeUI);

    // rebuild irreg table when tenor/add changes
    ["sisaTenor", "addTenor"].forEach(id => {
      $(id)?.addEventListener("input", () => {
        // tidak pakai format ribuan (bulan)
        $(id).value = $(id).value.replace(/[^\d]/g, "");
      });
      $(id)?.addEventListener("blur", syncModeUI);
    });

    // buttons
    $("btnGenerate")?.addEventListener("click", handleGenerate);
    $("btnExportExcel")?.addEventListener("click", () => exportExcel(window.__SRG_STATE__));
    $("btnPrint")?.addEventListener("click", () => printSchedule(window.__SRG_STATE__));

    // initial grace ui
    syncGraceUI();
    syncModeUI();
  }

  document.addEventListener("DOMContentLoaded", init);
})();
