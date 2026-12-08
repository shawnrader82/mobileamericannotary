/**
 * Real Estate Records Retrieval Fee Calculator
 * Mobile American Notary & Apostilles
 *
 * Scope: retrieval (purchase / in-person pickup) of documents ALREADY on record,
 * including index RESEARCH needed to locate them.
 * This is NOT the recording calculator — no SB2, no fraud fee, no AB 1466.
 *
 * ── Our fee, two parts ──────────────────────────────────────────────────────
 * 1. TRIP FEE (flat). Covers travel, counter time, purchase, and hand-back.
 *    It includes retrieval of up to `researchIncluded` documents.
 * 2. RESEARCH FEE (per document, beyond the included count). Locating and
 *    pulling records is index work measured in hours, not a flat errand, so
 *    documents past the included allowance are priced individually:
 *      documents (included+1) .. researchTier1Max  -> researchTier1 each
 *      documents past researchTier1Max             -> researchTier2 each
 *    The tier-2 step down is a volume concession: past the first tier you are
 *    scrolling the same index run, so marginal time drops.
 * 3. NAME SEARCH SETUP (per name). Charged when the client cannot supply a
 *    document number or book and page. Reading an index by name and year is the
 *    slow part of the job, and Orange and Ventura recorder staff will not search
 *    for the public at all — the search is ours, start to finish.
 *
 * Each recorder VISIT carries its own trip fee. A job that takes three visits
 * bills three trip fees; the calculator prices one visit.
 *
 * ── County pass-through ─────────────────────────────────────────────────────
 * Copy fees are per page, never a flat per-document rate.
 *
 * certMode controls how the itemization is DISPLAYED so that each line matches
 * the county's own published fee table verbatim — important when a client
 * questions the charge:
 *   'integrated' (LA)  — the county publishes a separate certified per-page rate,
 *                        so certification is folded into the page rates.
 *   'separate' (OC/VC) — the county publishes a base copy rate plus a distinct
 *                        per-document certification fee, so it gets its own line.
 *
 *   LA County      certified $6.00 first / $3.00 addl
 *                  plain     $5.00 first / $3.00 addl
 *                  Source: lavote.gov real-estate-records-request/fees
 *   Orange County  $1.00 per page + $1.00 certification per document
 *                  Source: ocrecorder.com obtaining-official-record-copies
 *   Ventura County $2.00 first / $1.00 addl + $1.00 certification
 *                  Source: clerkrecorder.venturacounty.gov ordering-a-copy-of-official-records
 *
 * County copy fees verified December 2026. Our service fees set December 2026.
 * Final amount confirmed at the counter.
 */
(function () {
  'use strict';

  /* Our service fees are the same in every county; only the trip fee moves. */
  var RESEARCH = {
    included: 5,      /* documents the trip fee already covers */
    tier1: 55,        /* per document, included+1 through tier1Max */
    tier1Max: 15,     /* last document billed at tier1 */
    tier2: 40,        /* per document, past tier1Max */
    nameSetup: 95     /* per name, when no document number is supplied */
  };

  var COUNTIES = {
    la: {
      name: 'LA County',
      tripFee: 175,
      certMode: 'integrated',
      firstPage: 5,
      addlPage: 3,
      certFirstPage: 6,
      certAddlPage: 3,
      certPerDoc: 1,
      /* Staff-assisted index search, per name per year. Non-refundable even
         if no document is found. */
      searchPerNameYear: 0.5,
      searchMinimum: 1,
      cardHandling: 1.75,
      offices: 'Norwalk, Van Nuys, Lancaster',
      sameDayFrom: 1985
    },
    oc: {
      name: 'Orange County',
      tripFee: 225,
      certMode: 'separate',
      firstPage: 1,
      addlPage: 1,
      certPerDoc: 1,
      /* Recorder staff do not search the index for the public. */
      searchPerNameYear: 0,
      searchMinimum: 0,
      cardHandling: 0,
      offices: 'Santa Ana',
      sameDayFrom: null
    },
    ventura: {
      name: 'Ventura County',
      tripFee: 200,
      certMode: 'separate',
      firstPage: 2,
      addlPage: 1,
      certPerDoc: 1,
      searchPerNameYear: 0,
      searchMinimum: 0,
      cardHandling: 0,
      offices: 'Ventura (Hall of Administration), Thousand Oaks',
      sameDayFrom: null
    }
  };

  function fmt(n) {
    return '$' + n.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  /* ── Calculation ───────────────────────────────────────────────────────── */
  function runCalc(opts) {
    var c = COUNTIES[opts.county] || COUNTIES.la;
    var docs = opts.docs;
    var pages = opts.pages;
    var certified = opts.certified;

    /* ── Group A: our service fee ──────────────────────────────────────── */
    var serviceLines = [];
    var serviceTotal = 0;

    serviceLines.push({
      label: c.name + ' recorder trip fee (in person, includes ' +
             RESEARCH.included + ' documents)',
      amount: c.tripFee
    });
    serviceTotal += c.tripFee;

    /* Research fee: per document past the trip-fee allowance. */
    if (docs > RESEARCH.included) {
      var tier1Count = Math.min(docs, RESEARCH.tier1Max) - RESEARCH.included;
      if (tier1Count > 0) {
        var tier1Total = tier1Count * RESEARCH.tier1;
        serviceLines.push({
          label: 'Records research — documents ' + (RESEARCH.included + 1) +
                 ' to ' + RESEARCH.tier1Max + ' (' + tier1Count + ' × ' +
                 fmt(RESEARCH.tier1) + ')',
          amount: tier1Total
        });
        serviceTotal += tier1Total;
      }
      if (docs > RESEARCH.tier1Max) {
        var tier2Count = docs - RESEARCH.tier1Max;
        var tier2Total = tier2Count * RESEARCH.tier2;
        serviceLines.push({
          label: 'Records research — documents past ' + RESEARCH.tier1Max +
                 ' (' + tier2Count + ' × ' + fmt(RESEARCH.tier2) + ')',
          amount: tier2Total
        });
        serviceTotal += tier2Total;
      }
    }

    /* Name search setup: our index reading, when no number was supplied. */
    if (opts.needSearch) {
      var setupTotal = opts.searchNames * RESEARCH.nameSetup;
      serviceLines.push({
        label: 'Index research setup — per name (' + opts.searchNames +
               ' name' + (opts.searchNames > 1 ? 's' : '') + ' × ' +
               fmt(RESEARCH.nameSetup) + ')',
        amount: setupTotal
      });
      serviceTotal += setupTotal;
    }

    /* ── Group B: county pass-through ──────────────────────────────────── */
    var countyLines = [];
    var countyTotal = 0;

    /* Pick the published rate pair for the requested copy type. */
    var integrated = certified && c.certMode === 'integrated';
    var rateFirst = integrated ? c.certFirstPage : c.firstPage;
    var rateAddl = integrated ? c.certAddlPage : c.addlPage;
    var copyLabel = integrated ? 'Certified copy' : (certified ? 'Copy fee' : 'Plain copy');

    var firstTotal = docs * rateFirst;
    countyLines.push({
      label: copyLabel + ' — first page (' + docs + ' doc' + (docs > 1 ? 's' : '') + ' × ' + fmt(rateFirst) + ')',
      amount: firstTotal
    });
    countyTotal += firstTotal;

    if (pages > 1) {
      var addlTotal = docs * (pages - 1) * rateAddl;
      countyLines.push({
        label: copyLabel + ' — additional pages (' + docs + ' × ' + (pages - 1) + ' × ' + fmt(rateAddl) + ')',
        amount: addlTotal
      });
      countyTotal += addlTotal;
    }

    /* Only counties that publish certification as a distinct fee get a line. */
    if (certified && c.certMode === 'separate') {
      var certTotal = docs * c.certPerDoc;
      countyLines.push({
        label: 'Certification (' + docs + ' × ' + fmt(c.certPerDoc) + ' per document)',
        amount: certTotal
      });
      countyTotal += certTotal;
    }

    /* County staff index search — LA only, and only when the client cannot
       supply a document number or book-and-page. Non-refundable. */
    var searchTotal = 0;
    if (opts.needSearch && c.searchPerNameYear > 0) {
      searchTotal = opts.searchNames * opts.searchYears * c.searchPerNameYear;
      if (searchTotal < c.searchMinimum) searchTotal = c.searchMinimum;
      countyLines.push({
        label: 'County index search — non-refundable (' + opts.searchNames + ' name' +
               (opts.searchNames > 1 ? 's' : '') + ' × ' + opts.searchYears + ' year' +
               (opts.searchYears > 1 ? 's' : '') + ' × ' + fmt(c.searchPerNameYear) + ')',
        amount: searchTotal
      });
      countyTotal += searchTotal;
    }

    if (opts.payByCard && c.cardHandling > 0) {
      countyLines.push({ label: 'Recorder card handling fee', amount: c.cardHandling });
      countyTotal += c.cardHandling;
    }

    return {
      county: c,
      research: RESEARCH,
      serviceLines: serviceLines,
      serviceTotal: serviceTotal,
      countyLines: countyLines,
      countyTotal: countyTotal,
      grandTotal: serviceTotal + countyTotal,
      certified: certified,
      needSearch: opts.needSearch,
      docs: docs
    };
  }

  /* ── Rendering ─────────────────────────────────────────────────────────── */
  function buildHTML(r) {
    function rowsFor(items) {
      return items.map(function (item) {
        return '<tr><td class="dr-calc__label">' + item.label + '</td>' +
               '<td class="dr-calc__amount">' + fmt(item.amount) + '</td></tr>';
      }).join('');
    }

    var notes = [];
    if (r.certified) {
      notes.push('Certified copies carry the recorder&rsquo;s seal and are accepted by courts, lenders, and title companies. Plain copies are informational only.');
    } else {
      notes.push('Plain copies have no official standing. If a lender, court, or title company is asking for the document, you almost certainly need a certified copy.');
    }
    if (r.docs > r.research.included) {
      notes.push('The trip fee covers travel and counter time for ' + r.research.included +
                 ' documents. Locating and pulling everything past that is index research, billed per document at ' +
                 fmt(r.research.tier1) + ' and ' + fmt(r.research.tier2) + ' by volume band.');
    }
    if (r.needSearch) {
      notes.push('Searching by name instead of document number is the slow part of the job, so it carries a ' +
                 fmt(r.research.nameSetup) + ' setup per name. In Orange and Ventura counties the recorder&rsquo;s staff will not search the index for the public at all — that search is ours, start to finish.');
      if (r.county.searchPerNameYear > 0) {
        notes.push('The county index search fee is <strong>non-refundable</strong> — the county keeps it even if no matching document is found.');
      }
    }
    notes.push('Recorders sell the <strong>complete document</strong> only. Page counts are unknown until we are at the counter, so we ask you to authorize a not-to-exceed dollar amount before the trip.');
    notes.push('Each recorder visit carries its own trip fee. If a large job cannot be finished in one visit, the trip fee applies per visit and we tell you before we go.');

    return (
      '<div class="dr-calc__groups">' +

        '<section class="dr-calc__group dr-calc__group--service" aria-label="Our service fee">' +
          '<header class="dr-calc__group-header">' +
            '<span class="dr-calc__group-title">Our Service Fee</span>' +
            '<span class="dr-calc__group-sub">In-person trip to the recorder, index research, retrieval, and hand-back to you</span>' +
          '</header>' +
          '<table class="dr-calc__table dr-calc__table--service" aria-label="Our service fee breakdown">' +
            '<tbody>' + rowsFor(r.serviceLines) + '</tbody>' +
            '<tfoot><tr>' +
              '<td class="dr-calc__label dr-calc__subtotal-label"><strong>Our fee subtotal</strong></td>' +
              '<td class="dr-calc__amount dr-calc__subtotal-amount"><strong>' + fmt(r.serviceTotal) + '</strong></td>' +
            '</tr></tfoot>' +
          '</table>' +
        '</section>' +

        '<section class="dr-calc__group dr-calc__group--passthrough" aria-label="County fees">' +
          '<header class="dr-calc__group-header">' +
            '<span class="dr-calc__group-title">County Fees <span class="dr-calc__pill">Pass-Through</span></span>' +
            '<span class="dr-calc__group-sub">Paid to the ' + r.county.name + ' Recorder at cost — not our fee</span>' +
          '</header>' +
          '<table class="dr-calc__table dr-calc__table--passthrough" aria-label="County fees breakdown">' +
            '<tbody>' + rowsFor(r.countyLines) + '</tbody>' +
            '<tfoot><tr>' +
              '<td class="dr-calc__label dr-calc__subtotal-label"><strong>County subtotal</strong></td>' +
              '<td class="dr-calc__amount dr-calc__subtotal-amount"><strong>' + fmt(r.countyTotal) + '</strong></td>' +
            '</tr></tfoot>' +
          '</table>' +
        '</section>' +

        '<div class="dr-calc__grand">' +
          '<span class="dr-calc__grand-label">Estimated Total</span>' +
          '<span class="dr-calc__grand-amount">' + fmt(r.grandTotal) + '</span>' +
        '</div>' +

      '</div>' +
      '<ul class="rr-calc__notes">' +
        notes.map(function (n) { return '<li>' + n + '</li>'; }).join('') +
      '</ul>' +
      '<p class="dr-calc__disclaimer">County copy fees verified December 2026 against the LA, Orange, and Ventura recorder fee schedules &middot; County fees are pass-through and paid directly to the recorder &middot; Final amount confirmed at the counter.</p>'
    );
  }

  /* ── Init ──────────────────────────────────────────────────────────────── */
  function initCalculator(wrapper) {
    var el = {
      county: wrapper.querySelector('[data-rr-county]'),
      type: wrapper.querySelector('[data-rr-type]'),
      lookup: wrapper.querySelector('[data-rr-lookup]'),
      docs: wrapper.querySelector('[data-rr-docs]'),
      pages: wrapper.querySelector('[data-rr-pages]'),
      names: wrapper.querySelector('[data-rr-names]'),
      years: wrapper.querySelector('[data-rr-years]'),
      cardRow: wrapper.querySelector('[data-rr-card-row]'),
      card: wrapper.querySelector('[data-rr-card]'),
      output: wrapper.querySelector('[data-rr-output]')
    };

    if (!el.county || !el.output) return;

    if (el.county.options.length === 0) {
      Object.keys(COUNTIES).forEach(function (key) {
        var opt = document.createElement('option');
        opt.value = key;
        opt.textContent = COUNTIES[key].name + ' (trip fee ' + fmt(COUNTIES[key].tripFee) + ')';
        el.county.appendChild(opt);
      });
    }

    function intVal(node, fallback, min) {
      var v = parseInt(node ? node.value : fallback, 10);
      if (isNaN(v)) v = fallback;
      if (v < min) v = min;
      return v;
    }

    function update() {
      var countyKey = el.county.value || 'la';
      var c = COUNTIES[countyKey];

      /* Only LA charges card handling on counter orders. */
      if (el.cardRow) el.cardRow.style.display = c.cardHandling > 0 ? '' : 'none';

      /* 'research' = the client has no document number or book-and-page. */
      var needSearch = !!(el.lookup && el.lookup.value === 'research');
      var namesRow = wrapper.querySelector('[data-rr-names-row]');
      var yearsRow = wrapper.querySelector('[data-rr-years-row]');
      if (namesRow) namesRow.style.display = needSearch ? '' : 'none';
      if (yearsRow) {
        /* Years only matter where the county bills its own search that way. */
        yearsRow.style.display = (needSearch && c.searchPerNameYear > 0) ? '' : 'none';
      }

      var result = runCalc({
        county: countyKey,
        certified: !el.type || el.type.value === 'certified',
        docs: intVal(el.docs, 1, 1),
        pages: intVal(el.pages, 3, 1),
        needSearch: needSearch,
        searchNames: intVal(el.names, 1, 1),
        searchYears: intVal(el.years, 1, 1),
        payByCard: !!(el.card && el.card.checked)
      });

      el.output.innerHTML = buildHTML(result);
    }

    ['county', 'type', 'lookup', 'docs', 'pages', 'names', 'years'].forEach(function (k) {
      if (el[k]) el[k].addEventListener(el[k].tagName === 'SELECT' ? 'change' : 'input', update);
    });
    if (el.card) el.card.addEventListener('change', update);

    update();
  }

  function autoInit() {
    var widgets = document.querySelectorAll('.rr-calculator');
    Array.prototype.forEach.call(widgets, function (w) { initCalculator(w); });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', autoInit);
  } else {
    autoInit();
  }

})();
