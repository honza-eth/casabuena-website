// Canonical 5-page white-label English PDF brochure generator (Zeekr editorial style, A4 595.28 x 841.89 pt).
// 100% client-side generation (pdf-lib + fontkit + IBM Plex Sans).
// Zero importer branding; includes exact unit VIN, verified specs, and actual per-VIN photographs.

(function () {
  const PAGE_W = 595.28;
  const PAGE_H = 841.89;
  const M = 40;

  const C = {
    obsidian: null,
    cream: null,
    copper: null,
    ink: null,
    inkMuted: null,
    white: null,
    lightMuted: null,
    lineLight: null,
    lineDark: null,
    panelDark: null,
    cardCream: null
  };

  let fontCache = null;

  function initColors(rgb) {
    C.obsidian = rgb(14 / 255, 15 / 255, 18 / 255);
    C.panelDark = rgb(24 / 255, 26 / 255, 31 / 255);
    C.cream = rgb(245 / 255, 242 / 255, 235 / 255);
    C.cardCream = rgb(236 / 255, 232 / 255, 222 / 255);
    C.copper = rgb(184 / 255, 115 / 255, 51 / 255);
    C.ink = rgb(20 / 255, 21 / 255, 24 / 255);
    C.inkMuted = rgb(94 / 255, 92 / 255, 86 / 255);
    C.white = rgb(248 / 255, 246 / 255, 240 / 255);
    C.lightMuted = rgb(166 / 255, 163 / 255, 156 / 255);
    C.lineLight = rgb(214 / 255, 209 / 255, 198 / 255);
    C.lineDark = rgb(44 / 255, 47 / 255, 54 / 255);
  }

  async function loadFontBytes() {
    if (fontCache) return fontCache;
    const [reg, med, bold] = await Promise.all([
      fetch("../nabidka/assets/fonts/IBMPlexSans-Regular.ttf").then((r) => r.arrayBuffer()),
      fetch("../nabidka/assets/fonts/IBMPlexSans-Medium.ttf").then((r) => r.arrayBuffer()),
      fetch("../nabidka/assets/fonts/IBMPlexSans-Bold.ttf").then((r) => r.arrayBuffer())
    ]);
    fontCache = { reg, med, bold };
    return fontCache;
  }

  async function loadCroppedJpeg(url, targetW, targetH) {
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.crossOrigin = "anonymous";
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Could not load photo: " + url));
      el.src = url;
    });

    const scale = 2.1;
    const cw = Math.round(targetW * scale);
    const ch = Math.round(targetH * scale);
    const canvas = document.createElement("canvas");
    canvas.width = cw;
    canvas.height = ch;
    const ctx = canvas.getContext("2d");

    const srcRatio = img.naturalWidth / img.naturalHeight;
    const dstRatio = cw / ch;
    let sx = 0, sy = 0, sw = img.naturalWidth, sh = img.naturalHeight;
    if (srcRatio > dstRatio) {
      sw = img.naturalHeight * dstRatio;
      sx = (img.naturalWidth - sw) / 2;
    } else {
      sh = img.naturalWidth / dstRatio;
      sy = (img.naturalHeight - sh) / 2;
    }
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, cw, ch);

    const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.88));
    return blob.arrayBuffer();
  }

  function wrapLines(text, font, size, maxWidth) {
    const words = String(text || "").split(/\s+/).filter(Boolean);
    const lines = [];
    let cur = "";
    for (const w of words) {
      const test = cur ? cur + " " + w : w;
      if (font.widthOfTextAtSize(test, size) <= maxWidth) {
        cur = test;
      } else {
        if (cur) lines.push(cur);
        cur = w;
      }
    }
    if (cur) lines.push(cur);
    return lines;
  }

  function formatMoney(num, currency) {
    const n = Math.round(Number(num));
    if (!Number.isFinite(n) || n <= 0) return "";
    const formatted = n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ");
    return currency === "EUR" ? `€${formatted}` : `${formatted} Kč`;
  }

  function buildPriceDisplay(opts) {
    const mode = opts.priceMode || "on_request";
    const cur = opts.currency || "EUR";
    const netStr = formatMoney(opts.priceNet, cur);
    const grossStr = formatMoney(opts.priceGross, cur);

    if (mode === "net" && netStr) {
      return {
        primaryLabel: "PRICE EXCL. VAT",
        primaryValue: netStr,
        secondaryLabel: grossStr ? "INCL. 21% VAT" : "",
        secondaryValue: grossStr || "",
        modeLabel: "Net price excl. VAT",
        rows: [
          { label: "Price excl. VAT", value: netStr, note: "For VAT-registered EU buyers / intra-EU export" },
          ...(grossStr ? [{ label: "Indicative price incl. 21% VAT", value: grossStr, note: "Includes 21% Czech VAT" }] : [])
        ]
      };
    }
    if (mode === "gross" && grossStr) {
      return {
        primaryLabel: "PRICE INCL. VAT",
        primaryValue: grossStr,
        secondaryLabel: netStr ? "EXCL. VAT" : "",
        secondaryValue: netStr || "",
        modeLabel: "Final price incl. 21% VAT",
        rows: [
          { label: "Price incl. 21% VAT", value: grossStr, note: "Final gross selling price" },
          ...(netStr ? [{ label: "Net base excl. VAT", value: netStr, note: "VAT deductible for eligible businesses" }] : [])
        ]
      };
    }
    if (mode === "both" && (netStr || grossStr)) {
      return {
        primaryLabel: "PRICE EXCL. VAT",
        primaryValue: netStr || "—",
        secondaryLabel: "INCL. 21% VAT",
        secondaryValue: grossStr || "—",
        modeLabel: "Net / Gross pricing",
        rows: [
          ...(netStr ? [{ label: "Price excl. VAT", value: netStr, note: "VAT deductible / EU export" }] : []),
          ...(grossStr ? [{ label: "Price incl. 21% VAT", value: grossStr, note: "Final gross selling price" }] : [])
        ]
      };
    }
    return {
      primaryLabel: "PRICE",
      primaryValue: "Price on Request",
      secondaryLabel: "",
      secondaryValue: "",
      modeLabel: "Individual quotation",
      rows: [
        { label: "Selling Price", value: "Price on Request", note: "Individual quotation based on specification and registration" }
      ]
    };
  }

  function drawHeaderBar(page, brand, sectionLabel, fonts) {
    const barH = 44;
    page.drawRectangle({ x: 0, y: PAGE_H - barH, width: PAGE_W, height: barH, color: C.obsidian });
    page.drawText(brand.toUpperCase(), {
      x: M,
      y: PAGE_H - 27,
      size: 10.5,
      font: fonts.bold,
      color: C.white
    });
    const labelUp = sectionLabel.toUpperCase();
    const lw = fonts.med.widthOfTextAtSize(labelUp, 8);
    page.drawText(labelUp, {
      x: PAGE_W - M - lw,
      y: PAGE_H - 26,
      size: 8,
      font: fonts.med,
      color: C.copper
    });
  }

  function drawBulletGroup(page, title, items, x, topY, maxW, fonts, maxItems) {
    let y = topY;
    page.drawText(title.toUpperCase(), { x, y, size: 8, font: fonts.bold, color: C.copper });
    y -= 6;
    page.drawLine({ start: { x, y }, end: { x: x + maxW, y }, thickness: 0.6, color: C.lineLight });
    y -= 13;

    const list = items.slice(0, maxItems || items.length);
    for (const item of list) {
      page.drawCircle({ x: x + 2.5, y: y + 2.8, size: 1.4, color: C.copper });
      const lines = wrapLines(item, fonts.reg, 8.15, maxW - 10);
      for (const ln of lines.slice(0, 2)) {
        page.drawText(ln, { x: x + 10, y, size: 8.15, font: fonts.reg, color: C.ink });
        y -= 10.4;
      }
      y -= 1.6;
    }
    return y;
  }

  function drawSpecTable(page, title, rows, x, topY, w, fonts) {
    let y = topY;
    page.drawText(title.toUpperCase(), { x, y, size: 8, font: fonts.bold, color: C.copper });
    y -= 6;
    page.drawLine({ start: { x, y }, end: { x: x + w, y }, thickness: 0.7, color: C.ink });
    y -= 13;

    for (const [k, v] of rows) {
      const valStr = String(v || "—");
      const isHighlight = k.includes("0–100") || k.includes("0-100") || k.includes("Total");
      const valFont = isHighlight ? fonts.bold : fonts.med;
      const valColor = (k.includes("0–100") || k.includes("0-100")) ? C.copper : C.ink;
      page.drawText(k, { x, y, size: 8.2, font: fonts.reg, color: C.inkMuted });
      let vs = 8.4;
      while (valFont.widthOfTextAtSize(valStr, vs) > w * 0.62 && vs > 6.6) vs -= 0.4;
      const vw = valFont.widthOfTextAtSize(valStr, vs);
      page.drawText(valStr, { x: x + w - vw, y, size: vs, font: valFont, color: valColor });
      y -= 5;
      page.drawLine({ start: { x, y }, end: { x: x + w, y }, thickness: 0.45, color: C.lineLight });
      y -= 12.2;
    }
    return y;
  }

  async function drawPhotoFrame(pdfDoc, page, url, x, y, w, h) {
    const bytes = await loadCroppedJpeg(url, w, h);
    const jpg = await pdfDoc.embedJpg(bytes);
    page.drawImage(jpg, { x, y, width: w, height: h });
  }

  async function generateBrochurePDF(vehicle, options = {}) {
    const { PDFDocument, rgb } = window.PDFLib;
    initColors(rgb);

    const pdfDoc = await PDFDocument.create();
    pdfDoc.registerFontkit(window.fontkit);
    pdfDoc.setTitle(`${vehicle.title} (${vehicle.vin}) — Client Brochure`);
    pdfDoc.setAuthor("");
    pdfDoc.setCreator("");
    pdfDoc.setProducer("");

    const fb = await loadFontBytes();
    const fonts = {
      reg: await pdfDoc.embedFont(fb.reg),
      med: await pdfDoc.embedFont(fb.med),
      bold: await pdfDoc.embedFont(fb.bold)
    };

    const price = buildPriceDisplay(options);

    // =========================================================================
    // PAGE 1 — COVER
    // =========================================================================
    const p1 = pdfDoc.addPage([PAGE_W, PAGE_H]);
    p1.drawRectangle({ x: 0, y: 0, width: PAGE_W, height: PAGE_H, color: C.obsidian });
    drawHeaderBar(p1, vehicle.brand, `${vehicle.category}  ·  VIN ${vehicle.vin}`, fonts);

    await drawPhotoFrame(pdfDoc, p1, vehicle.photos.hero, 0, 400, PAGE_W, 397.89);

    p1.drawText(vehicle.strapline.toUpperCase(), { x: M, y: 368, size: 8.5, font: fonts.bold, color: C.copper });
    let titleSize = 35;
    while (fonts.bold.widthOfTextAtSize(vehicle.title, titleSize) > PAGE_W - 2 * M && titleSize > 22) {
      titleSize -= 1;
    }
    p1.drawText(vehicle.title, { x: M, y: 326, size: titleSize, font: fonts.bold, color: C.white });

    const sumLines = wrapLines(vehicle.summary, fonts.reg, 9.5, PAGE_W - 2 * M).slice(0, 3);
    let sy = 300;
    for (const ln of sumLines) {
      p1.drawText(ln, { x: M, y: sy, size: 9.5, font: fonts.reg, color: C.lightMuted });
      sy -= 14;
    }

    const colW = (PAGE_W - 2 * M) / 4;
    const metricY = 224;
    vehicle.metrics.forEach((m, idx) => {
      const mx = M + idx * colW;
      const isAccel = m.label.includes("0–100") || m.label.includes("0-100");
      let valSz = 19.5;
      while (fonts.bold.widthOfTextAtSize(m.value, valSz) > colW - 8 && valSz > 13) valSz -= 1;
      p1.drawText(m.value, {
        x: mx,
        y: metricY,
        size: valSz,
        font: fonts.bold,
        color: isAccel ? C.copper : C.white
      });
      p1.drawText(m.label, {
        x: mx,
        y: metricY - 15,
        size: 7.6,
        font: fonts.reg,
        color: C.lightMuted
      });
    });

    p1.drawLine({ start: { x: M, y: 184 }, end: { x: PAGE_W - M, y: 184 }, thickness: 0.7, color: C.lineDark });

    // Left block: dynamic price
    p1.drawText(price.primaryLabel, { x: M, y: 162, size: 7.5, font: fonts.bold, color: C.copper });
    p1.drawText(price.primaryValue, { x: M, y: 138, size: 20, font: fonts.bold, color: C.white });
    if (price.secondaryLabel && price.secondaryValue) {
      p1.drawText(`${price.secondaryLabel}: ${price.secondaryValue}`, {
        x: M,
        y: 118,
        size: 9,
        font: fonts.med,
        color: C.lightMuted
      });
    } else {
      p1.drawText(price.modeLabel, { x: M, y: 118, size: 8.5, font: fonts.reg, color: C.lightMuted });
    }

    // Right block: VIN + verified unit facts
    const rx = PAGE_W / 2 + 12;
    p1.drawText("UNIT IDENTITY & STATUS", { x: rx, y: 162, size: 7.5, font: fonts.bold, color: C.copper });
    const rightFacts = [
      { label: "VIN", value: vehicle.vin },
      ...vehicle.factsRight.slice(0, 2)
    ];
    let ry = 144;
    for (const f of rightFacts) {
      p1.drawText(f.label, { x: rx, y: ry, size: 8.2, font: fonts.reg, color: C.lightMuted });
      let fsz = 8.6;
      while (fonts.med.widthOfTextAtSize(f.value, fsz) > (PAGE_W - M - rx - 62) && fsz > 6.8) fsz -= 0.4;
      const fw = fonts.med.widthOfTextAtSize(f.value, fsz);
      p1.drawText(f.value, { x: PAGE_W - M - fw, y: ry, size: fsz, font: fonts.med, color: C.white });
      ry -= 17;
    }

    p1.drawLine({ start: { x: M, y: 54 }, end: { x: PAGE_W - M, y: 54 }, thickness: 0.5, color: C.lineDark });
    p1.drawText(vehicle.footerIdentity, { x: M, y: 36, size: 7.5, font: fonts.reg, color: C.lightMuted });

    // =========================================================================
    // PAGE 2 — DESIGN & COMFORT
    // =========================================================================
    const p2 = pdfDoc.addPage([PAGE_W, PAGE_H]);
    p2.drawRectangle({ x: 0, y: 0, width: PAGE_W, height: PAGE_H, color: C.cream });
    drawHeaderBar(p2, vehicle.brand, "DESIGN & COMFORT", fonts);

    const halfW = (PAGE_W - 2 * M - 24) / 2;
    const rightX = M + halfW + 24;

    const afterExt = drawBulletGroup(p2, "Exterior", vehicle.exterior, M, 776, halfW, fonts, 6);
    drawBulletGroup(p2, "Cabin", vehicle.cabin, M, Math.min(afterExt - 8, 646), halfW, fonts, 6);
    drawBulletGroup(p2, "Seating & Space", vehicle.seating, rightX, 776, halfW, fonts, 8);

    await Promise.all([
      drawPhotoFrame(pdfDoc, p2, vehicle.photos.d1, 40, 266, 252.64, 204),
      drawPhotoFrame(pdfDoc, p2, vehicle.photos.d2, 302.64, 266, 252.64, 204),
      drawPhotoFrame(pdfDoc, p2, vehicle.photos.d3, 40, 48, 252.64, 204),
      drawPhotoFrame(pdfDoc, p2, vehicle.photos.d4, 302.64, 48, 252.64, 204)
    ]);

    // =========================================================================
    // PAGE 3 — TECHNOLOGY
    // =========================================================================
    const p3 = pdfDoc.addPage([PAGE_W, PAGE_H]);
    p3.drawRectangle({ x: 0, y: 0, width: PAGE_W, height: PAGE_H, color: C.cream });
    drawHeaderBar(p3, vehicle.brand, "TECHNOLOGY", fonts);

    const afterDisp = drawBulletGroup(p3, "Displays & Audio", vehicle.displays, M, 776, halfW, fonts, 7);
    drawBulletGroup(p3, "Chassis & Dynamics", vehicle.chassis, M, Math.min(afterDisp - 8, 632), halfW, fonts, 5);
    drawBulletGroup(p3, "Driver Assistance & Charging", vehicle.adas, rightX, 776, halfW, fonts, 6);

    await Promise.all([
      drawPhotoFrame(pdfDoc, p3, vehicle.photos.t1, 40, 256, 252.64, 222),
      drawPhotoFrame(pdfDoc, p3, vehicle.photos.t2, 302.64, 256, 252.64, 222),
      drawPhotoFrame(pdfDoc, p3, vehicle.photos.t3, 40, 48, 165.09, 196),
      drawPhotoFrame(pdfDoc, p3, vehicle.photos.t4, 215.09, 48, 165.09, 196),
      drawPhotoFrame(pdfDoc, p3, vehicle.photos.t5, 390.18, 48, 165.09, 196)
    ]);

    // =========================================================================
    // PAGE 4 — TECHNICAL SPECIFICATIONS
    // =========================================================================
    const p4 = pdfDoc.addPage([PAGE_W, PAGE_H]);
    p4.drawRectangle({ x: 0, y: 0, width: PAGE_W, height: PAGE_H, color: C.cream });
    drawHeaderBar(p4, vehicle.brand, "TECHNICAL SPECIFICATIONS", fonts);

    await drawPhotoFrame(pdfDoc, p4, vehicle.photos.rear, M, 430, PAGE_W - 2 * M, 342);

    const afterPwr = drawSpecTable(p4, "Powertrain & Performance", vehicle.specsPowertrain, M, 402, halfW, fonts);
    drawSpecTable(p4, "Battery & Range", vehicle.specsBattery, M, afterPwr - 10, halfW, fonts);

    const afterDim = drawSpecTable(p4, "Dimensions & Unit Data", vehicle.specsDimensions, rightX, 402, halfW, fonts);
    drawSpecTable(p4, "Chassis & Equipment", vehicle.specsChassis, rightX, afterDim - 10, halfW, fonts);

    const noteLines = wrapLines(vehicle.specNote, fonts.reg, 7.3, PAGE_W - 2 * M).slice(0, 3);
    let ny = 58;
    for (const ln of noteLines) {
      p4.drawText(ln, { x: M, y: ny, size: 7.3, font: fonts.reg, color: C.inkMuted });
      ny -= 10.5;
    }

    // =========================================================================
    // PAGE 5 — PRICING & DELIVERY
    // =========================================================================
    const p5 = pdfDoc.addPage([PAGE_W, PAGE_H]);
    p5.drawRectangle({ x: 0, y: 0, width: PAGE_W, height: PAGE_H, color: C.cream });
    drawHeaderBar(p5, vehicle.brand, "PRICING & DELIVERY", fonts);

    await drawPhotoFrame(pdfDoc, p5, vehicle.photos.purchase || vehicle.photos.hero, M, 476, PAGE_W - 2 * M, 296);

    let py = 446;
    p5.drawText(`VEHICLE PRICING  ·  VIN ${vehicle.vin}`, { x: M, y: py, size: 8.5, font: fonts.bold, color: C.copper });
    py -= 8;
    p5.drawLine({ start: { x: M, y: py }, end: { x: PAGE_W - M, y: py }, thickness: 0.8, color: C.ink });
    py -= 20;

    for (const row of price.rows) {
      p5.drawText(row.label, { x: M, y: py, size: 10, font: fonts.med, color: C.ink });
      const vw = fonts.bold.widthOfTextAtSize(row.value, 14);
      p5.drawText(row.value, { x: PAGE_W - M - vw, y: py - 1, size: 14, font: fonts.bold, color: C.ink });
      if (row.note) {
        p5.drawText(row.note, { x: M, y: py - 13, size: 8, font: fonts.reg, color: C.inkMuted });
      }
      py -= 24;
      p5.drawLine({ start: { x: M, y: py }, end: { x: PAGE_W - M, y: py }, thickness: 0.5, color: C.lineLight });
      py -= 16;
    }

    py -= 4;
    const paragraphs = [
      ["Availability: ", vehicle.deliveryNote],
      ["Documentation & Approval: ", "Supplied with complete Chinese factory conformity documentation (CCC / factory certificate), EU customs clearance, and supporting files for EU individual vehicle approval and registration."],
      ["Terms: ", "Exact handover date, payment schedule, and optional EU infotainment/language adaptation are confirmed individually upon reservation of this VIN."]
    ];
    for (const [prefix, body] of paragraphs) {
      const full = prefix + body;
      const lines = wrapLines(full, fonts.reg, 8.6, PAGE_W - 2 * M).slice(0, 3);
      lines.forEach((ln, idx) => {
        if (idx === 0 && ln.startsWith(prefix)) {
          const pw = fonts.bold.widthOfTextAtSize(prefix, 8.6);
          p5.drawText(prefix, { x: M, y: py, size: 8.6, font: fonts.bold, color: C.ink });
          p5.drawText(ln.slice(prefix.length), { x: M + pw, y: py, size: 8.6, font: fonts.reg, color: C.inkMuted });
        } else {
          p5.drawText(ln, { x: M, y: py, size: 8.6, font: fonts.reg, color: C.inkMuted });
        }
        py -= 12;
      });
      py -= 5;
    }

    const stepTop = Math.min(py - 8, 214);
    p5.drawText("ACQUISITION PROCESS", { x: M, y: stepTop, size: 8, font: fonts.bold, color: C.copper });
    p5.drawLine({ start: { x: M, y: stepTop - 6 }, end: { x: PAGE_W - M, y: stepTop - 6 }, thickness: 0.6, color: C.lineLight });

    const steps = [
      ["01", "Inquiry", "Request full walkaround videos, documents, and quote for this VIN."],
      ["02", "Inspection", "In-person viewing upon arrival or detailed live video walkaround."],
      ["03", "Reservation", "Confirm specification, delivery timeline, and reservation agreement."],
      ["04", "Approval", "EU customs clearance, homologation paperwork, and registration."],
      ["05", "Handover", "Vehicle handover with complete documentation and orientation."]
    ];
    const sw = (PAGE_W - 2 * M - 40) / 5;
    steps.forEach(([num, head, desc], i) => {
      const sx = M + i * (sw + 10);
      const sy0 = stepTop - 22;
      p5.drawText(num, { x: sx, y: sy0, size: 8, font: fonts.bold, color: C.copper });
      p5.drawText(head, { x: sx, y: sy0 - 13, size: 9, font: fonts.bold, color: C.ink });
      let dy = sy0 - 26;
      for (const ln of wrapLines(desc, fonts.reg, 7.6, sw).slice(0, 4)) {
        p5.drawText(ln, { x: sx, y: dy, size: 7.6, font: fonts.reg, color: C.inkMuted });
        dy -= 10;
      }
    });

    // Bottom obsidian bar — 100% white-label unless dealer enters own contact
    p5.drawRectangle({ x: 0, y: 0, width: PAGE_W, height: 68, color: C.obsidian });
    const cName = (options.contactName || "").trim();
    const cPhone = (options.contactPhone || "").trim();
    const cEmail = (options.contactEmail || "").trim();
    const hasCustomContact = Boolean(cName || cPhone || cEmail);

    if (hasCustomContact) {
      p5.drawText("CONTACT FOR RESERVATION & VIEWING", { x: M, y: 45, size: 7.5, font: fonts.bold, color: C.copper });
      const parts = [cName, cPhone, cEmail].filter(Boolean);
      p5.drawText(parts.join("   |   "), { x: M, y: 24, size: 11.5, font: fonts.med, color: C.white });
    } else {
      p5.drawText(`${vehicle.title.toUpperCase()}  ·  VIN ${vehicle.vin}`, { x: M, y: 44, size: 8.5, font: fonts.bold, color: C.copper });
      p5.drawText("Individual Vehicle Presentation  ·  Full Documentation & Viewing on Request", {
        x: M,
        y: 25,
        size: 9.5,
        font: fonts.reg,
        color: C.white
      });
    }

    return pdfDoc.save();
  }

  window.BrochurePDF = { generate: generateBrochurePDF, formatMoney };
})();
