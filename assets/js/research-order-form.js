/* Document retrieval & research order form: wizard + live quote.
   Pricing constants mirror records-retrieval-calculator.v2 (decision 2026-12-08):
   trip fee per county visit includes retrieval of up to 5 documents;
   $55 each for documents 6-15, $40 each for 16+; $95 setup per name-only
   index search; county copy fees pass through at cost. */
(function () {
  "use strict";

  var TIERS = { included: 5, tier1: 55, tier1Max: 15, tier2: 40, nameSetup: 95 };
  var COUNTIES = {
    la: { name: "LA County", tripFee: 175, certFirstPage: 6, certAddlPage: 3, plainFirstPage: 5, plainAddlPage: 3, certPerDoc: 0, plainPerDoc: 0 },
    ventura: { name: "Ventura County", tripFee: 200, certFirstPage: 2, certAddlPage: 1, plainFirstPage: 2, plainAddlPage: 1, certPerDoc: 1, plainPerDoc: 0 },
    oc: { name: "Orange County", tripFee: 225, certFirstPage: 1, certAddlPage: 1, plainFirstPage: 1, plainAddlPage: 1, certPerDoc: 1, plainPerDoc: 0 }
  };
  var MAX_PROPS = 5;

  function money(n) {
    return "$" + n.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  }
  function int(v, d, min) {
    var n = parseInt(v, 10);
    if (isNaN(n)) n = d;
    if (min != null && n < min) n = min;
    return n;
  }

  var form = document.getElementById("rof-form");
  if (!form) return;
  var steps = Array.prototype.slice.call(form.querySelectorAll(".rof-step"));
  var propsBox = document.getElementById("rof-props");
  var addBtn = document.getElementById("rof-add-prop");
  var quoteBox = document.getElementById("rof-quote-lines");
  var quoteTotal = document.getElementById("rof-quote-total");
  var summaryField = document.getElementById("rof-summary");
  var errBox = document.getElementById("rof-error");
  var current = 0;
  var propSeq = 0;

  function propCard() {
    propSeq += 1;
    var id = propSeq;
    var el = document.createElement("div");
    el.className = "rof-prop";
    el.innerHTML =
      '<h3>Property ' + id + ' <button type="button" class="rof-prop-remove">Remove</button></h3>' +
      '<div class="rof-field"><label>Property address</label><input type="text" class="rof-p-addr" placeholder="123 Main St, Los Angeles, CA 90012"></div>' +
      '<div class="rof-row">' +
        '<div class="rof-field"><label>APN / parcel ID (optional)</label><input type="text" class="rof-p-apn" placeholder="e.g. 2345-678-9010"></div>' +
        '<div class="rof-field"><label>County recorder</label><select class="rof-p-county">' +
          '<option value="la" selected>Los Angeles County</option>' +
          '<option value="ventura">Ventura County</option>' +
          '<option value="oc">Orange County</option>' +
        '</select></div>' +
      '</div>' +
      '<div class="rof-field"><label>Owner / grantor &amp; grantee names</label><input type="text" class="rof-p-names" placeholder="e.g. Garcia, Maria (grantor) and Lee, David (grantee)"></div>' +
      '<div class="rof-row">' +
        '<div class="rof-field"><label>Do you have document numbers or book/page?</label><select class="rof-p-hasdocs">' +
          '<option value="yes">Yes - I have document numbers</option>' +
          '<option value="no">No - search the index by name</option>' +
        '</select></div>' +
        '<div class="rof-field"><label>Approx. recording years (optional)</label><input type="text" class="rof-p-years" placeholder="e.g. 1998-2015"></div>' +
      '</div>' +
      '<div class="rof-field rof-p-docnums-row"><label>Document numbers / book &amp; page (one per line)</label><textarea class="rof-p-docnums" placeholder="DG-123456789&#10;Bk 4521 Pg 88"></textarea></div>' +
      '<div class="rof-field rof-p-namecount-row" style="display:none"><label>Names to search in the index</label><input type="number" class="rof-p-namecount" min="1" max="20" value="1"></div>' +
      '<div class="rof-field"><label>How many documents do you expect for this property?</label><input type="number" class="rof-p-doccount" min="1" max="200" value="5"></div>';
    el.querySelector(".rof-prop-remove").addEventListener("click", function () {
      if (propsBox.querySelectorAll(".rof-prop").length <= 1) return;
      el.parentNode.removeChild(el);
      renumber();
      refresh();
    });
    el.querySelector(".rof-p-hasdocs").addEventListener("change", function () {
      syncProp(el);
      refresh();
    });
    el.querySelectorAll("input, select, textarea").forEach(function (f) {
      f.addEventListener("input", refresh);
    });
    return el;
  }

  function syncProp(el) {
    var has = el.querySelector(".rof-p-hasdocs").value === "yes";
    el.querySelector(".rof-p-docnums-row").style.display = has ? "" : "none";
    el.querySelector(".rof-p-namecount-row").style.display = has ? "none" : "";
  }

  function renumber() {
    propsBox.querySelectorAll(".rof-prop").forEach(function (el, i) {
      el.querySelector("h3").firstChild.textContent = "Property " + (i + 1) + " ";
    });
    if (addBtn) addBtn.disabled = propsBox.querySelectorAll(".rof-prop").length >= MAX_PROPS;
  }

  function props() {
    return Array.prototype.slice.call(propsBox.querySelectorAll(".rof-prop")).map(function (el) {
      return {
        addr: el.querySelector(".rof-p-addr").value.trim(),
        apn: el.querySelector(".rof-p-apn").value.trim(),
        county: el.querySelector(".rof-p-county").value,
        names: el.querySelector(".rof-p-names").value.trim(),
        hasDocs: el.querySelector(".rof-p-hasdocs").value === "yes",
        docnums: el.querySelector(".rof-p-docnums").value.trim(),
        nameCount: int(el.querySelector(".rof-p-namecount").value, 1, 1),
        years: el.querySelector(".rof-p-years").value.trim(),
        docCount: int(el.querySelector(".rof-p-doccount").value, 5, 1)
      };
    });
  }

  function copyFee(c, pages, certified) {
    var fee = certified ? c.certFirstPage + c.certAddlPage * (pages - 1)
                        : c.plainFirstPage + c.plainAddlPage * (pages - 1);
    return fee + (certified ? c.certPerDoc : c.plainPerDoc);
  }

  function quote() {
    var ps = props();
    var certified = form.querySelector(".rof-copytype").value === "certified";
    var pages = int(form.querySelector(".rof-pages").value, 3, 1);
    var counties = {};
    var totalDocs = 0, nameSearches = 0;
    ps.forEach(function (p) {
      counties[p.county] = (counties[p.county] || 0) + p.docCount;
      totalDocs += p.docCount;
      if (!p.hasDocs) nameSearches += p.nameCount;
    });
    var countyKeys = Object.keys(counties);
    var tripFee = 0;
    countyKeys.forEach(function (k) { tripFee += COUNTIES[k].tripFee; });
    var included = TIERS.included * countyKeys.length;
    var research = Math.max(0, totalDocs - included);
    var tier1Docs = Math.min(research, TIERS.tier1Max - TIERS.included);
    var tier2Docs = Math.max(0, research - (TIERS.tier1Max - TIERS.included));
    var researchFee = tier1Docs * TIERS.tier1 + tier2Docs * TIERS.tier2;
    var nameFee = nameSearches * TIERS.nameSetup;
    var copyEst = 0;
    countyKeys.forEach(function (k) {
      copyEst += counties[k] * copyFee(COUNTIES[k], pages, certified);
    });
    return {
      ps: ps, counties: countyKeys, tripFee: tripFee, totalDocs: totalDocs,
      research: research, researchFee: researchFee, nameSearches: nameSearches,
      nameFee: nameFee, copyEst: copyEst, certified: certified, pages: pages,
      service: tripFee + researchFee + nameFee,
      total: tripFee + researchFee + nameFee + copyEst
    };
  }

  function refresh() {
    var q = quote();
    var lines = [];
    q.counties.forEach(function (k) {
      lines.push([COUNTIES[k].name + " trip fee", money(COUNTIES[k].tripFee)]);
    });
    if (q.research > 0) {
      var t1 = Math.min(q.research, TIERS.tier1Max - TIERS.included);
      var t2 = q.research - t1;
      if (t1 > 0) lines.push([t1 + " documents researched ($55 ea)", money(t1 * TIERS.tier1)]);
      if (t2 > 0) lines.push([t2 + " documents researched ($40 ea)", money(t2 * TIERS.tier2)]);
    }
    if (q.nameSearches > 0) lines.push([q.nameSearches + " name index search" + (q.nameSearches > 1 ? "es" : "") + " ($95 setup)", money(q.nameFee)]);
    lines.push([
      "County " + (q.certified ? "certified copy" : "plain copy") + " fees (est. " + q.totalDocs + " docs x " + q.pages + " pp, at cost)",
      money(q.copyEst)
    ]);
    quoteBox.innerHTML = lines.map(function (l) {
      return "<li><span>" + l[0] + "</span><span>" + l[1] + "</span></li>";
    }).join("");
    quoteTotal.querySelector("span:last-child").textContent = money(q.total);
    summaryField.value = buildSummary(q);
  }

  function buildSummary(q) {
    var out = [];
    out.push("DOCUMENT RETRIEVAL & RESEARCH ORDER REQUEST");
    out.push("================================");
    out.push("Contact: " + form.querySelector("#rof-name").value + " / " + form.querySelector("#rof-phone").value + " / " + form.querySelector("#rof-email").value);
    out.push("");
    out.push("PROPERTIES (" + q.ps.length + "):");
    q.ps.forEach(function (p, i) {
      out.push("  " + (i + 1) + ". " + (p.addr || "(no address)") + (p.apn ? " | APN " + p.apn : ""));
      out.push("     County: " + COUNTIES[q.ps[i].county].name + " | Names: " + (p.names || "(none given)"));
      out.push("     Recording years: " + (p.years || "(not given)"));
      if (p.hasDocs) {
        out.push("     Document numbers provided: " + (p.docnums ? p.docnums.replace(/\n/g, "; ") : "(none typed)"));
      } else {
        out.push("     Index search by name: " + p.nameCount + " name(s)");
      }
      out.push("     Expected documents: " + p.docCount);
    });
    out.push("");
    out.push("DOCUMENT TYPES: " + Array.prototype.slice.call(form.querySelectorAll(".rof-doctype:checked")).map(function (c) { return c.value; }).join(", "));
    out.push("COPIES: " + (q.certified ? "Certified" : "Plain") + ", est. " + q.pages + " pages per document");
    out.push("DELIVERY: " + form.querySelector(".rof-delivery").value);
    if (form.querySelector("#rof-notes").value.trim()) {
      out.push("NOTES: " + form.querySelector("#rof-notes").value.trim());
    }
    out.push("");
    out.push("SITE ESTIMATE (not-to-exceed, county fees at cost):");
    out.push("  Trip fees (" + q.counties.length + " county visit" + (q.counties.length > 1 ? "s" : "") + "): " + money(q.tripFee));
    if (q.research > 0) out.push("  Research past included 5: " + q.research + " docs = " + money(q.researchFee));
    if (q.nameSearches > 0) out.push("  Name index search setup: " + q.nameSearches + " x $95 = " + money(q.nameFee));
    out.push("  County copy fees (estimate, billed at cost): " + money(q.copyEst));
    out.push("  TOTAL ESTIMATE: " + money(q.total));
    return out.join("\n");
  }

  function showStep(i) {
    steps.forEach(function (s, j) { s.hidden = j !== i; });
    current = i;
    errBox.hidden = true;
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function validateStep(i) {
    var bad = null;
    if (i === 0) {
      ["#rof-name", "#rof-phone", "#rof-email"].forEach(function (sel) {
        var f = form.querySelector(sel);
        if (!f.value.trim()) bad = bad || "Please fill in your name, phone, and email.";
      });
    }
    if (i === 1) {
      props().forEach(function (p, idx) {
        if (!p.addr && !p.names) bad = bad || "Property " + (idx + 1) + ": give at least an address or owner names.";
      });
    }
    if (bad) {
      errBox.textContent = bad;
      errBox.hidden = false;
      return false;
    }
    return true;
  }

  form.querySelectorAll("[data-rof-next]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      if (validateStep(current)) showStep(current + 1);
    });
  });
  form.querySelectorAll("[data-rof-back]").forEach(function (btn) {
    btn.addEventListener("click", function () { showStep(current - 1); });
  });

  if (addBtn) {
    addBtn.addEventListener("click", function () {
      if (propsBox.querySelectorAll(".rof-prop").length >= MAX_PROPS) return;
      var el = propCard();
      propsBox.appendChild(el);
      syncProp(el);
      renumber();
      refresh();
    });
  }

  form.querySelectorAll(".rof-copytype, .rof-pages").forEach(function (f) {
    f.addEventListener("input", refresh);
  });

  form.addEventListener("submit", function (e) {
    if (!validateStep(0)) { showStep(0); errBox.textContent = "Please fill in your name, phone, and email."; errBox.hidden = false; e.preventDefault(); return; }
    refresh();
  });

  // ---- CSV / Excel import (step 2) ----
  var importInput = document.getElementById("rof-import-file");
  var importStatus = document.getElementById("rof-import-status");

  function parseCSV(text) {
    text = text.replace(/^\uFEFF/, "");
    var rows = [], row = [], field = "", inQ = false, i = 0, ch;
    while (i < text.length) {
      ch = text[i];
      if (inQ) {
        if (ch === '"') {
          if (text[i + 1] === '"') { field += '"'; i += 2; continue; }
          inQ = false; i += 1; continue;
        }
        field += ch; i += 1; continue;
      }
      if (ch === '"') { inQ = true; i += 1; continue; }
      if (ch === ",") { row.push(field); field = ""; i += 1; continue; }
      if (ch === "\r") { i += 1; continue; }
      if (ch === "\n") { row.push(field); field = ""; rows.push(row); row = []; i += 1; continue; }
      field += ch; i += 1;
    }
    if (field !== "" || row.length) { row.push(field); rows.push(row); }
    return rows.filter(function (r) {
      return r.some(function (c) { return String(c).trim() !== ""; });
    });
  }

  function norm(s) { return String(s).toLowerCase().replace(/[^a-z0-9]+/g, " ").trim(); }

  var HEADER_MAP = {
    "address": "addr", "property address": "addr", "street address": "addr", "street": "addr", "property": "addr", "property location": "addr",
    "county": "county", "county recorder": "county", "recorder": "county",
    "apn": "apn", "apn parcel id": "apn", "parcel id": "apn", "parcel number": "apn", "parcel": "apn", "apn parcel number": "apn", "tax parcel number": "apn", "assessor parcel number": "apn", "apn number": "apn",
    "owner names": "names", "owner": "names", "owners": "names", "grantor": "names", "grantee": "names", "grantor grantee": "names", "names": "names", "owner grantor grantee names": "names", "owner name": "names", "parties": "names",
    "document numbers": "docnums", "document number": "docnums", "doc numbers": "docnums", "doc number": "docnums", "instrument number": "docnums", "instrument numbers": "docnums", "book page": "docnums", "book and page": "docnums", "book page number": "docnums", "recording number": "docnums", "document numbers book page": "docnums",
    "recording years": "years", "years": "years", "recording date": "years", "recording dates": "years", "approx recording years": "years", "approximate recording years": "years", "year recorded": "years",
    "expected documents": "docCount", "documents": "docCount", "document count": "docCount", "doc count": "docCount", "number of documents": "docCount", "documents needed": "docCount", "expected documents needed": "docCount", "how many documents": "docCount"
  };

  function countyOf(v) {
    var s = norm(v);
    if (/ventura|^vc$/.test(s)) return "ventura";
    if (/orange|^oc$/.test(s)) return "oc";
    return "la";
  }

  function tableToRows(rows) {
    if (rows.length < 2) return null;
    var cols = rows[0].map(function (h) { return HEADER_MAP[norm(h)] || null; });
    if (!cols.some(function (c) { return c; })) return null;
    return rows.slice(1).map(function (r) {
      var o = { addr: "", county: "la", apn: "", names: "", docnums: "", years: "", docCount: "" };
      cols.forEach(function (key, i) {
        if (!key) return;
        var v = String(r[i] == null ? "" : r[i]).trim();
        if (v) o[key] = v;
      });
      return o;
    }).filter(function (o) { return o.addr || o.names || o.apn || o.docnums; });
  }

  function loadXlsxLib(cb, onErr) {
    if (window.XLSX) { cb(); return; }
    var s = document.createElement("script");
    s.src = "/assets/js/lib/xlsx-mini.js";
    s.onload = cb;
    s.onerror = onErr;
    document.head.appendChild(s);
  }

  function setStatus(msg, isErr) {
    if (!msg) { importStatus.hidden = true; return; }
    importStatus.hidden = false;
    importStatus.textContent = msg;
    importStatus.className = "rof-import-status" + (isErr ? " rof-import-status--err" : "");
  }

  function propIsBlank(el) {
    return !el.querySelector(".rof-p-addr").value.trim() && !el.querySelector(".rof-p-names").value.trim() &&
           !el.querySelector(".rof-p-apn").value.trim() && !el.querySelector(".rof-p-docnums").value.trim();
  }

  function fillProp(el, o) {
    el.querySelector(".rof-p-addr").value = o.addr || "";
    el.querySelector(".rof-p-apn").value = o.apn || "";
    el.querySelector(".rof-p-county").value = countyOf(o.county);
    el.querySelector(".rof-p-names").value = o.names || "";
    el.querySelector(".rof-p-years").value = o.years || "";
    var hasDocs = !!(o.docnums && o.docnums.trim());
    el.querySelector(".rof-p-hasdocs").value = hasDocs ? "yes" : "no";
    el.querySelector(".rof-p-docnums").value = hasDocs ? o.docnums.replace(/;/g, "\n") : "";
    var dc = parseInt(o.docCount, 10);
    el.querySelector(".rof-p-doccount").value = (!isNaN(dc) && dc >= 1) ? Math.min(dc, 200) : 5;
    syncProp(el);
  }

  function importRows(rows, label) {
    if (!rows || !rows.length) {
      setStatus("Could not read " + label + ": no recognizable columns. Use the template's headers (address, county, apn, owner_names, document_numbers, recording_years, expected_documents).", true);
      return;
    }
    var existing = Array.prototype.slice.call(propsBox.querySelectorAll(".rof-prop"));
    var allBlank = existing.length && existing.every(propIsBlank);
    if (allBlank) {
      existing.forEach(function (el) { propsBox.removeChild(el); });
    }
    var room = MAX_PROPS - propsBox.querySelectorAll(".rof-prop").length;
    var take = rows.slice(0, Math.max(room, 0));
    take.forEach(function (o) {
      var el = propCard();
      propsBox.appendChild(el);
      fillProp(el, o);
    });
    renumber();
    refresh();
    var msg = "Imported " + take.length + " propert" + (take.length === 1 ? "y" : "ies") + " from " + label + ".";
    if (rows.length > take.length) msg += " " + (rows.length - take.length) + " row" + (rows.length - take.length === 1 ? "" : "s") + " over the 5-property limit were skipped; send a second request for the rest.";
    setStatus(msg, false);
  }

  if (importInput) {
    importInput.addEventListener("change", function () {
      var file = importInput.files && importInput.files[0];
      if (!file) return;
      var name = file.name;
      var lower = name.toLowerCase();
      if (/\.(xlsx|xls)$/.test(lower)) {
        setStatus("Reading " + name + "...", false);
        loadXlsxLib(function () {
          try {
            var reader = new FileReader();
            reader.onload = function () {
              try {
                var wb = XLSX.read(new Uint8Array(reader.result), { type: "array" });
                var ws = wb.Sheets[wb.SheetNames[0]];
                var grid = XLSX.utils.sheet_to_json(ws, { header: 1, raw: false, defval: "" });
                importRows(tableToRows(grid), name);
              } catch (e) {
                setStatus("Could not read " + name + ". If it is an older Excel file, save it as .xlsx or .csv and try again.", true);
              }
            };
            reader.onerror = function () { setStatus("Could not read " + name + ".", true); };
            reader.readAsArrayBuffer(file);
          } catch (e) {
            setStatus("Could not read " + name + ".", true);
          }
        }, function () {
          setStatus("The Excel reader failed to load. Save the file as .csv and try again.", true);
        });
      } else {
        var reader2 = new FileReader();
        reader2.onload = function () {
          importRows(tableToRows(parseCSV(String(reader2.result))), name);
        };
        reader2.onerror = function () { setStatus("Could not read " + name + ".", true); };
        reader2.readAsText(file);
      }
      importInput.value = "";
    });
  }

  // init: one property card
  var first = propCard();
  propsBox.appendChild(first);
  syncProp(first);
  renumber();
  refresh();
})();
