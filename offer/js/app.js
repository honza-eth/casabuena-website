(function () {
  const VAT = 1.21;
  const grid = document.getElementById("vehicle-grid");
  const filters = document.getElementById("filters");
  const modelFilters = document.getElementById("model-filters");
  const searchInput = document.getElementById("search-input");
  const countAll = document.getElementById("count-all");
  const toolbarMeta = document.getElementById("toolbar-meta");

  const modal = document.getElementById("pdf-modal");
  const modalTitle = document.getElementById("modal-title");
  const modalCarSummary = document.getElementById("modal-car-summary");
  const modalClose = document.getElementById("modal-close");
  const modalCancel = document.getElementById("modal-cancel");
  const modalForm = document.getElementById("pdf-form");
  const modalSubmit = document.getElementById("modal-submit");
  const modalStatus = document.getElementById("modal-status");
  const priceInputsWrap = document.getElementById("price-inputs-wrap");
  const inputNet = document.getElementById("input-net");
  const inputGross = document.getElementById("input-gross");
  const inputCName = document.getElementById("input-cname");
  const inputCPhone = document.getElementById("input-cphone");
  const inputCEmail = document.getElementById("input-cemail");
  const previewStrip = document.getElementById("price-preview");

  const lb = document.getElementById("lightbox");
  const lbImg = document.getElementById("lb-img");
  const lbCap = document.getElementById("lb-cap");
  const lbCount = document.getElementById("lb-count");
  let lbItems = [];
  let lbIndex = 0;

  let activeVehicle = null;
  let activeCurrency = "EUR";
  let activeFilter = "all";
  let activeModel = "all";
  let searchQuery = "";

  const PHOTO_LABELS = {
    hero: "Exterior — Front Three-Quarter",
    purchase: "Exterior — Detail / Finish",
    rear: "Exterior — Rear Three-Quarter",
    d1: "Front Seats & Cabin",
    d2: "Rear Seating",
    d3: "Center Console & Details",
    d4: "Cabin / Luggage Overview",
    t1: "Dashboard & Cockpit",
    t2: "Infotainment & Displays",
    t3: "Steering Wheel & Cluster",
    t4: "Rear Controls / Detail",
    t5: "Audio, Wheels & Trim"
  };

  function parseAmount(raw) {
    const digits = String(raw || "").replace(/[^\d]/g, "");
    return digits ? parseInt(digits, 10) : 0;
  }

  function formatInput(num) {
    if (!num) return "";
    return Math.round(num).toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  }

  function getPriceMode() {
    const checked = modalForm.querySelector('input[name="priceMode"]:checked');
    return checked ? checked.value : "net";
  }

  function updatePreview() {
    const mode = getPriceMode();
    priceInputsWrap.hidden = mode === "on_request";

    const net = parseAmount(inputNet.value);
    const gross = parseAmount(inputGross.value);
    const fmt = (n) => window.BrochurePDF.formatMoney(n, activeCurrency);

    let line = "PDF will display: <b>Price on Request</b> (100% white-label)";
    if (mode === "net") {
      line = net
        ? `PDF will display: <b>${fmt(net)} excl. VAT</b>` + (gross ? ` (approx. ${fmt(gross)} incl. 21% VAT)` : "")
        : "Enter net price — otherwise PDF will display <b>Price on Request</b>.";
    } else if (mode === "gross") {
      line = gross
        ? `PDF will display: <b>${fmt(gross)} incl. VAT</b>` + (net ? ` (net base ${fmt(net)})` : "")
        : "Enter gross price — otherwise PDF will display <b>Price on Request</b>.";
    } else if (mode === "both") {
      line = (net || gross)
        ? `PDF will display: <b>${fmt(net || Math.round(gross / VAT))} excl. VAT</b> &nbsp;/&nbsp; <b>${fmt(gross || Math.round(net * VAT))} incl. VAT</b>`
        : "Enter either net or gross price — the other fills automatically.";
    }
    previewStrip.innerHTML = line;
  }

  function openLightbox(vehicle, startRole) {
    const keys = Object.keys(vehicle.photos).filter((k) => vehicle.photos[k]);
    const seen = new Set();
    const dedup = [];
    for (const k of keys) {
      if (!seen.has(vehicle.photos[k])) {
        seen.add(vehicle.photos[k]);
        dedup.push(k);
      }
    }
    lbItems = dedup.map((k) => ({
      src: vehicle.photos[k],
      cap: `${vehicle.title} (${vehicle.vin}) — ${PHOTO_LABELS[k] || k}`
    }));
    const targetSrc = vehicle.photos[startRole];
    lbIndex = Math.max(0, lbItems.findIndex((i) => i.src === targetSrc));
    renderLightbox();
    lb.showModal();
  }

  function renderLightbox() {
    const item = lbItems[lbIndex];
    if (!item) return;
    lbImg.src = item.src;
    lbImg.alt = item.cap;
    lbCap.textContent = item.cap;
    lbCount.textContent = `${lbIndex + 1} / ${lbItems.length}`;
  }

  document.getElementById("lb-prev").addEventListener("click", () => {
    lbIndex = (lbIndex - 1 + lbItems.length) % lbItems.length;
    renderLightbox();
  });
  document.getElementById("lb-next").addEventListener("click", () => {
    lbIndex = (lbIndex + 1) % lbItems.length;
    renderLightbox();
  });
  document.getElementById("lb-close").addEventListener("click", () => lb.close());
  lb.addEventListener("click", (e) => { if (e.target === lb) lb.close(); });
  lb.addEventListener("keydown", (e) => {
    if (e.key === "ArrowLeft") { lbIndex = (lbIndex - 1 + lbItems.length) % lbItems.length; renderLightbox(); }
    if (e.key === "ArrowRight") { lbIndex = (lbIndex + 1) % lbItems.length; renderLightbox(); }
  });

  function openPdfModal(vehicle) {
    activeVehicle = vehicle;
    modalTitle.textContent = `${vehicle.title} · ${vehicle.vinShort || vehicle.vin}`;
    modalCarSummary.innerHTML = `
      <img src="${vehicle.photos.hero}" alt="${vehicle.title}">
      <div>
        <b>${vehicle.title}</b>
        <span class="modal-vin">VIN: ${vehicle.vin}</span>
        <span>${vehicle.metrics.map((m) => `<strong>${m.value}</strong> ${m.label}`).join(" · ")}</span>
      </div>
    `;
    modalStatus.textContent = "";
    modalSubmit.disabled = false;
    modalSubmit.textContent = "Download 5-Page PDF";
    updatePreview();
    modal.showModal();
  }

  function buildModelFilters() {
    const counts = new Map();
    for (const v of window.VEHICLES) {
      const m = v.modelGroup || v.shortTitle;
      counts.set(m, (counts.get(m) || 0) + 1);
    }
    modelFilters.innerHTML = "";
    const allBtn = document.createElement("button");
    allBtn.type = "button";
    allBtn.className = "chip chip-sm is-active";
    allBtn.dataset.model = "all";
    allBtn.textContent = "All Models";
    modelFilters.appendChild(allBtn);

    for (const [model, cnt] of counts.entries()) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "chip chip-sm";
      b.dataset.model = model;
      b.textContent = `${model} (${cnt})`;
      modelFilters.appendChild(b);
    }
  }

  function renderCards() {
    const q = searchQuery.trim().toLowerCase();
    const list = window.VEHICLES.filter((v) => {
      if (activeFilter === "instock" || activeFilter === "transit") {
        if (v.availabilityGroup !== activeFilter) return false;
      } else if (activeFilter !== "all") {
        if (v.powertrainTag !== activeFilter) return false;
      }
      if (activeModel !== "all" && (v.modelGroup || v.shortTitle) !== activeModel) return false;
      if (q) {
        const hay = [
          v.vin, v.title, v.brand, v.modelGroup, v.exteriorColor, v.interiorColor,
          v.mileage, v.batch, v.availabilityBadge, v.availabilityText, v.summary
        ].filter(Boolean).join(" ").toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    toolbarMeta.textContent = `Showing ${list.length} of ${window.VEHICLES.length} units · Click any photo to enlarge`;
    grid.innerHTML = "";

    if (!list.length) {
      grid.innerHTML = `<div class="empty-state">No units match the current filter or search.</div>`;
      return;
    }

    for (const v of list) {
      const card = document.createElement("article");
      card.className = "card";

      const unitRows = [
        ["VIN", v.vin],
        ["Status / ETA", v.availabilityText],
        ...(v.exteriorColor ? [["Exterior", v.exteriorColor]] : []),
        ...(v.interiorColor ? [["Interior", v.interiorColor]] : []),
        ...(v.mileage ? [["Odometer", v.mileage]] : []),
        ...(v.regOrMfg ? [["Mfg / First Reg.", v.regOrMfg]] : []),
        ...(v.batch ? [["Shipment Batch", v.batch]] : [])
      ];

      const specRows = [
        ...unitRows,
        ...v.specsPowertrain,
        ...v.specsBattery.slice(0, 3),
        ...v.specsDimensions.slice(0, 4)
      ]
        .map(([k, val]) => `<tr><td>${k}</td><td>${val}</td></tr>`)
        .join("");

      const thumbRoles = v.photos.purchase
        ? ["purchase", "rear", "d1", "d2", "t1"]
        : ["rear", "d1", "d2", "t1", "t2"];
      const thumbsHtml = thumbRoles
        .filter((r) => v.photos[r])
        .map((r) => `<button type="button" class="thumb" data-role="${r}" aria-label="${PHOTO_LABELS[r]}"><img src="${v.photos[r]}" loading="lazy" alt="${v.title} (${v.vin}) — ${PHOTO_LABELS[r]}"></button>`)
        .join("");

      const metricsHtml = v.metrics
        .map((m) => `<div class="metric ${m.label.includes("0–100") || m.label.includes("0-100") ? "is-accel" : ""}"><b>${m.value}</b><span>${m.label}</span></div>`)
        .join("");

      const pills = [
        v.exteriorColor ? `Ext: ${v.exteriorColor}` : null,
        v.interiorColor ? `Int: ${v.interiorColor}` : null,
        v.mileage ? `Odo: ${v.mileage}` : null,
        v.regOrMfg ? v.regOrMfg : null
      ].filter(Boolean);
      const pillsHtml = pills.map((p) => `<span class="unit-pill">${p}</span>`).join("");

      const showcaseBtn = v.showcaseUrl
        ? `<a class="btn btn-ghost btn-link" href="${v.showcaseUrl}" target="_blank" rel="noopener">Web Showcase ↗</a>`
        : "";

      card.innerHTML = `
        <div class="card-hero" data-role="hero" title="Click to enlarge photos">
          <img src="${v.photos.hero}" loading="lazy" alt="${v.title} — ${v.vin}">
          <div class="card-badges">
            <span class="badge ${v.availabilityGroup === "instock" ? "badge-stock" : ""}">${v.availabilityBadge}</span>
            <span class="badge">${v.powertrainTag}</span>
          </div>
        </div>
        <div class="card-body">
          <div class="vin-bar">
            <div><span class="vin-label">VIN</span><span class="vin-code">${v.vin}</span></div>
            <button type="button" class="vin-copy" data-copy="${v.vin}">Copy VIN</button>
          </div>
          <p class="card-cat">${v.category}</p>
          <h2 class="card-title">${v.title}</h2>
          <div class="unit-pills">${pillsHtml}</div>
          <p class="card-desc">${v.summary}</p>
          <div class="metrics">${metricsHtml}</div>
          <div class="thumbs">${thumbsHtml}</div>
          <details class="spec-more">
            <summary>Full VIN Specs &amp; Arrival Details</summary>
            <table class="spec-table"><tbody>
              ${specRows}
            </tbody></table>
          </details>
          <div class="card-actions">
            <button type="button" class="btn btn-primary" data-generate>Generate 5-Page PDF Brochure</button>
            ${showcaseBtn}
          </div>
        </div>
      `;

      card.querySelector("[data-generate]").addEventListener("click", () => openPdfModal(v));
      const copyBtn = card.querySelector("[data-copy]");
      copyBtn.addEventListener("click", () => {
        navigator.clipboard?.writeText(v.vin).then(() => {
          copyBtn.textContent = "Copied";
          setTimeout(() => { copyBtn.textContent = "Copy VIN"; }, 1400);
        });
      });
      card.querySelectorAll("[data-role]").forEach((el) => {
        el.addEventListener("click", () => openLightbox(v, el.dataset.role));
      });
      grid.appendChild(card);
    }
  }

  // Filters
  filters.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-filter]");
    if (!btn) return;
    activeFilter = btn.dataset.filter;
    filters.querySelectorAll(".chip").forEach((c) => c.classList.toggle("is-active", c === btn));
    renderCards();
  });

  modelFilters.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-model]");
    if (!btn) return;
    activeModel = btn.dataset.model;
    modelFilters.querySelectorAll(".chip").forEach((c) => c.classList.toggle("is-active", c === btn));
    renderCards();
  });

  searchInput.addEventListener("input", () => {
    searchQuery = searchInput.value;
    renderCards();
  });

  // Modal price interactions
  modalForm.querySelectorAll('input[name="priceMode"]').forEach((r) => {
    r.addEventListener("change", updatePreview);
  });

  document.querySelectorAll(".seg-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      activeCurrency = btn.dataset.currency;
      document.querySelectorAll(".seg-btn").forEach((b) => b.classList.toggle("is-active", b === btn));
      const unit = activeCurrency === "EUR" ? "€" : "Kč";
      document.querySelectorAll(".unit-label").forEach((u) => { u.textContent = unit; });
      inputNet.placeholder = activeCurrency === "EUR" ? "e.g. 59 000" : "e.g. 1 490 000";
      inputGross.placeholder = activeCurrency === "EUR" ? "e.g. 71 390" : "e.g. 1 802 900";
      updatePreview();
    });
  });

  inputNet.addEventListener("input", () => {
    const n = parseAmount(inputNet.value);
    inputNet.value = formatInput(n);
    inputGross.value = n ? formatInput(Math.round(n * VAT)) : "";
    updatePreview();
  });

  inputGross.addEventListener("input", () => {
    const g = parseAmount(inputGross.value);
    inputGross.value = formatInput(g);
    inputNet.value = g ? formatInput(Math.round(g / VAT)) : "";
    updatePreview();
  });

  modalClose.addEventListener("click", () => modal.close());
  modalCancel.addEventListener("click", () => modal.close());
  modal.addEventListener("click", (e) => { if (e.target === modal) modal.close(); });

  modalForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!activeVehicle) return;
    modalSubmit.disabled = true;
    modalSubmit.textContent = "Generating 5-Page PDF…";
    modalStatus.textContent = "Composing per-VIN photos and typography…";
    try {
      const pdfBytes = await window.BrochurePDF.generate(activeVehicle, {
        priceMode: getPriceMode(),
        currency: activeCurrency,
        priceNet: parseAmount(inputNet.value),
        priceGross: parseAmount(inputGross.value),
        contactName: inputCName.value,
        contactPhone: inputCPhone.value,
        contactEmail: inputCEmail.value
      });
      const blob = new Blob([pdfBytes], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      const safeVin = String(activeVehicle.vin || activeVehicle.id).replace(/[^A-Za-z0-9_-]/g, "");
      const filename = `${activeVehicle.id}_${safeVin}_brochure.pdf`;
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      modalStatus.textContent = `Done — downloaded ${filename}.`;
    } catch (err) {
      console.error(err);
      modalStatus.textContent = "PDF generation error: " + (err.message || err);
    } finally {
      modalSubmit.disabled = false;
      modalSubmit.textContent = "Download 5-Page PDF";
    }
  });

  countAll.textContent = `(${window.VEHICLES.length})`;
  buildModelFilters();
  renderCards();
})();
