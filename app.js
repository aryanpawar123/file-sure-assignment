(function () {
  "use strict";

  const MAX_LINES = 5000;
  const CHUNK_SIZE = 100;
  const SEGMENTS = [
    { label: "Listing status", start: 0, end: 1 },
    { label: "NIC industry code", start: 1, end: 6 },
    { label: "State / UT code", start: 6, end: 8 },
    { label: "Incorporation year", start: 8, end: 12 },
    { label: "Company type code", start: 12, end: 15 },
    { label: "Registration number", start: 15, end: 21 }
  ];
  const input = document.getElementById("identifier-input");
  const lineCount = document.getElementById("line-count");
  const checkButton = document.getElementById("check-button");
  const exampleButton = document.getElementById("example-button");
  const clearButton = document.getElementById("clear-button");
  const emptyState = document.getElementById("empty-state");
  const resultsSection = document.getElementById("results-section");
  const resultsMessage = document.getElementById("results-message");
  const resultsBody = document.getElementById("results-body");
  const progress = document.getElementById("render-progress");
  const progressBar = document.getElementById("progress-bar");
  const progressLabel = document.getElementById("progress-label");
  const noFilterResults = document.getElementById("no-filter-results");
  const limitMessage = document.getElementById("limit-message");
  const toast = document.getElementById("toast");
  const counters = {
    total: document.getElementById("total-count"),
    valid: document.getElementById("valid-count"),
    invalid: document.getElementById("invalid-count"),
    warnings: document.getElementById("warning-count"),
    allFilter: document.getElementById("all-filter-count"),
    validFilter: document.getElementById("valid-filter-count"),
    invalidFilter: document.getElementById("invalid-filter-count")
  };
  let results = [];
  let activeFilter = "all";
  let renderId = 0;
  let toastTimer;

  function showToast(message) {
    toast.textContent = message;
    toast.hidden = false;
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () { toast.hidden = true; }, 3600);
  }

  function setLineCount() {
    const count = input.value.split(/\r\n|\n|\r/).filter(function (line) {
      return CinValidator.normalizeIdentifier(line).length > 0;
    }).length;
    lineCount.textContent = count + (count === 1 ? " non-blank line" : " non-blank lines");
  }

  function appendText(parent, tag, text, className) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    element.textContent = text;
    parent.appendChild(element);
    return element;
  }

  function visibleResults() {
    if (activeFilter === "valid") return results.filter(function (row) { return row.validation.valid; });
    if (activeFilter === "invalid") return results.filter(function (row) { return !row.validation.valid; });
    return results;
  }

  function appendIdentifier(parent, row) {
    const line = document.createElement("div");
    line.className = "identifier-line";
    const code = document.createElement("span");
    code.className = "identifier-code";
    const value = row.validation.identifier;
    const displayLimit = 96;
    const displayValue = value.slice(0, displayLimit);

    if (row.validation.kind === "cin" && displayValue.length > 0) {
      SEGMENTS.forEach(function (segment) {
        const content = displayValue.slice(segment.start, Math.min(segment.end, displayValue.length));
        if (!content) return;
        const group = document.createElement("span");
        group.className = "id-segment";
        group.setAttribute("aria-label", segment.label + ": " + content);
        for (let index = segment.start; index < Math.min(segment.end, displayValue.length); index += 1) {
          const character = document.createElement("span");
          const hasError = row.validation.errors.some(function (item) {
            return index >= item.start && index < item.end;
          });
          if (hasError) character.className = "id-char-error";
          character.textContent = value[index];
          group.appendChild(character);
        }
        code.appendChild(group);
      });
      if (displayValue.length > 21) {
        const extra = document.createElement("span");
        extra.className = "id-segment";
        extra.setAttribute("aria-label", "Extra characters");
        for (let index = 21; index < displayValue.length; index += 1) {
          const character = document.createElement("span");
          const hasError = row.validation.errors.some(function (item) {
            return index >= item.start && index < item.end;
          });
          if (hasError) character.className = "id-char-error";
          character.textContent = displayValue[index];
          extra.appendChild(character);
        }
        code.appendChild(extra);
      }
    } else if (row.validation.kind === "llp" && !row.validation.valid) {
      for (let index = 0; index < displayValue.length; index += 1) {
        const character = document.createElement("span");
        const hasError = row.validation.errors.some(function (item) {
          return index >= item.start && index < item.end;
        });
        if (hasError) character.className = "id-char-error";
        character.textContent = displayValue[index];
        code.appendChild(character);
      }
    } else {
      appendText(code, "span", displayValue || "—");
    }

    if (value.length > displayLimit) {
      appendText(code, "span", "… (" + value.length.toLocaleString() + " chars)", "id-truncated");
      code.setAttribute("aria-label", "Identifier " + value.length + " characters long; showing the first " + displayLimit + " characters.");
    }
    line.appendChild(code);
    const copy = document.createElement("button");
    copy.type = "button";
    copy.className = "copy-row";
    copy.textContent = "Copy";
    copy.setAttribute("aria-label", "Copy identifier from line " + row.lineNumber);
    copy.addEventListener("click", function () {
      copyText(row.validation.identifier, "Identifier copied.");
    });
    line.appendChild(copy);
    parent.appendChild(line);

    if (row.validation.kind === "cin" && value.length > 0) {
      const details = document.createElement("details");
      details.className = "row-details";
      appendText(details, "summary", "Breakdown");
      const list = document.createElement("dl");
      list.className = "breakdown-list";
      SEGMENTS.forEach(function (segment) {
        const entry = document.createElement("div");
        appendText(entry, "dt", segment.label);
        appendText(entry, "dd", value.slice(segment.start, segment.end) || "—");
        list.appendChild(entry);
      });
      details.appendChild(list);
      parent.appendChild(details);
    }
  }

  function buildNotes(row) {
    const notes = document.createElement("div");
    notes.className = "notes-list";
    const validation = row.validation;
    validation.errors.forEach(function (item) {
      appendText(notes, "span", item.message, "note-error");
    });
    validation.warnings.forEach(function (item) {
      appendText(notes, "span", item, "note-warning");
    });
    if (row.duplicateOf) {
      appendText(notes, "span", "Duplicate of line " + row.duplicateOf + ".", "note-neutral");
    }
    if (validation.details.stateNote) {
      appendText(notes, "span", validation.details.stateNote, "note-neutral");
    }
    if (validation.kind === "llp" && validation.valid) {
      if (validation.details.normalized) {
        appendText(notes, "span", "Hyphen added to normalise LLPIN format.", "note-neutral");
      }
      appendText(notes, "span", validation.details.explanation, "note-neutral");
    }
    return notes;
  }

  function buildRow(row) {
    const validation = row.validation;
    const details = validation.details || {};
    const tr = document.createElement("tr");
    const cells = [
      { label: "#", value: String(row.lineNumber), className: "row-number" },
      { label: "Identifier", className: "identifier-cell" },
      { label: "Status" },
      { label: "Type", value: validation.kind === "cin" ? "Company" : validation.kind === "llp" ? "LLP" : "—", className: "type-label" },
      { label: "Listed / unlisted", value: details.listing || "—" },
      { label: "State", value: details.state || (details.stateCode ? details.stateCode + " (unrecognised)" : "—") },
      { label: "Year", value: details.year || "—" },
      { label: "Company type", value: details.companyType ? details.companyCode + " · " + details.companyType : details.companyCode || "—" },
      { label: "Notes" }
    ];

    cells.forEach(function (cell, index) {
      const td = document.createElement("td");
      td.dataset.label = cell.label;
      if (cell.className) td.className = cell.className;
      if (index === 1) {
        appendIdentifier(td, row);
      } else if (index === 2) {
        const statusClass = validation.valid
          ? validation.warnings.length ? "status-pill status-warning" : "status-pill status-valid"
          : "status-pill status-invalid";
        const icon = validation.valid ? validation.warnings.length ? "!" : "✓" : "×";
        appendText(td, "span", icon + " " + (validation.valid ? validation.warnings.length ? "Check this" : "Valid" : "Invalid"), statusClass);
      } else if (index === 8) {
        td.appendChild(buildNotes(row));
      } else {
        appendText(td, "span", cell.value, cell.className === "type-label" ? cell.className : "");
      }
      tr.appendChild(td);
    });
    return tr;
  }

  function updateSummary() {
    const valid = results.filter(function (row) { return row.validation.valid; }).length;
    const invalid = results.length - valid;
    const warningCount = results.filter(function (row) {
      return row.validation.warnings.length > 0;
    }).length;
    counters.total.textContent = String(results.length);
    counters.valid.textContent = String(valid);
    counters.invalid.textContent = String(invalid);
    counters.warnings.textContent = String(warningCount);
    counters.allFilter.textContent = String(results.length);
    counters.validFilter.textContent = String(valid);
    counters.invalidFilter.textContent = String(invalid);
    resultsMessage.textContent = results.length > 0 && invalid === results.length
      ? "No format-valid identifiers in this batch. The notes below explain what to check."
      : results.length + " identifier" + (results.length === 1 ? "" : "s") + " checked. Format checks do not confirm MCA registration.";
  }

  function renderResults() {
    const thisRender = ++renderId;
    const rows = visibleResults();
    resultsBody.replaceChildren();
    noFilterResults.hidden = rows.length > 0;
    progress.hidden = rows.length <= CHUNK_SIZE;
    progressBar.style.width = rows.length > 0 && rows.length <= CHUNK_SIZE ? "100%" : "0%";
    progressLabel.textContent = "Rendering 0 of " + rows.length + " results…";

    if (rows.length === 0) {
      progress.hidden = true;
      return;
    }

    let offset = 0;
    function renderChunk() {
      if (thisRender !== renderId) return;
      const fragment = document.createDocumentFragment();
      const end = Math.min(offset + CHUNK_SIZE, rows.length);
      for (; offset < end; offset += 1) fragment.appendChild(buildRow(rows[offset]));
      resultsBody.appendChild(fragment);
      progressBar.style.width = Math.round(offset / rows.length * 100) + "%";
      progressLabel.textContent = "Rendering " + offset + " of " + rows.length + " results…";
      if (offset < rows.length) {
        window.requestAnimationFrame(renderChunk);
      } else {
        progress.hidden = true;
      }
    }
    window.requestAnimationFrame(renderChunk);
  }

  function parseLines() {
    const text = input.value;
    const rows = [];
    const firstLineByIdentifier = new Map();
    let start = 0;
    let lineNumber = 1;
    let ignoredCount = 0;

    while (start <= text.length) {
      const lineFeed = text.indexOf("\n", start);
      const carriageReturn = text.indexOf("\r", start);
      let end = text.length;
      if (lineFeed !== -1 && lineFeed < end) end = lineFeed;
      if (carriageReturn !== -1 && carriageReturn < end) end = carriageReturn;
      let next = text.length + 1;
      if (end < text.length) {
        next = end + 1;
        if (text[end] === "\r" && text[next] === "\n") next += 1;
      }

      const original = text.slice(start, end);
      if (CinValidator.normalizeIdentifier(original)) {
        if (rows.length >= MAX_LINES) {
          ignoredCount += 1;
        } else {
          const validation = CinValidator.validateIdentifier(original);
          const key = validation.identifier;
          const duplicateOf = firstLineByIdentifier.get(key) || null;
          if (!duplicateOf) firstLineByIdentifier.set(key, lineNumber);
          rows.push({ lineNumber: lineNumber, input: original, validation: validation, duplicateOf: duplicateOf });
        }
      }

      if (next > text.length) break;
      start = next;
      lineNumber += 1;
    }

    return {
      rows: rows,
      wasCapped: ignoredCount > 0,
      ignoredCount: ignoredCount
    };
  }

  function checkIdentifiers() {
    const parsed = parseLines();
    if (parsed.rows.length === 0) {
      input.focus();
      showToast("Paste at least one CIN or LLPIN to check.");
      return;
    }
    results = parsed.rows;
    activeFilter = "all";
    document.querySelectorAll(".filter-chip").forEach(function (button) {
      button.setAttribute("aria-pressed", String(button.dataset.filter === activeFilter));
    });
    emptyState.hidden = true;
    resultsSection.hidden = false;
    limitMessage.hidden = !parsed.wasCapped;
    if (parsed.wasCapped) {
      limitMessage.textContent = "Showing the first " + MAX_LINES.toLocaleString() +
        " non-blank lines. " + parsed.ignoredCount.toLocaleString() + " additional identifier" +
        (parsed.ignoredCount === 1 ? " was" : "s were") + " not checked; split the paste into smaller batches to review them.";
    }
    updateSummary();
    renderResults();
    resultsSection.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function copyText(text, successMessage) {
    if (!navigator.clipboard || !navigator.clipboard.writeText) {
      showToast("Clipboard access is unavailable in this browser. Select and copy the identifier manually.");
      return;
    }
    navigator.clipboard.writeText(text).then(function () {
      showToast(successMessage);
    }).catch(function () {
      showToast("Could not copy to the clipboard. Check browser permissions and try again.");
    });
  }

  function copyAll() {
    copyText(results.map(function (row) {
      return row.validation.identifier;
    }).join("\n"), "All " + results.length + " identifiers copied.");
  }

  function csvCell(value) {
    const text = String(value == null ? "" : value);
    return '"' + text.replace(/"/g, '""') + '"';
  }

  function downloadCsv() {
    const header = [
      "line_number", "input_identifier", "identifier", "status", "type",
      "listed_unlisted", "state_code", "state", "year", "company_type_code",
      "company_type", "notes", "duplicate_of_line"
    ];
    const rows = results.map(function (row) {
      const validation = row.validation;
      const details = validation.details || {};
      const notes = validation.errors.map(function (item) { return item.message; })
        .concat(validation.warnings)
        .concat(row.duplicateOf ? ["Duplicate of line " + row.duplicateOf + "."] : [])
        .concat(details.stateNote ? [details.stateNote] : [])
        .concat(validation.kind === "llp" && validation.valid ? [details.explanation] : []);
      return [
        row.lineNumber, row.input, validation.identifier,
        validation.valid ? "Valid" : "Invalid",
        validation.kind === "cin" ? "Company" : validation.kind === "llp" ? "LLP" : "",
        details.listing || "", details.stateCode || "", details.state || "",
        details.year || "", details.companyCode || "", details.companyType || "",
        notes.join(" | "), row.duplicateOf || ""
      ].map(csvCell).join(",");
    });
    const csv = "\uFEFF" + [header.map(csvCell).join(",")].concat(rows).join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "filesure-cin-llpin-check.csv";
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  function clearAll() {
    input.value = "";
    results = [];
    activeFilter = "all";
    renderId += 1;
    resultsBody.replaceChildren();
    resultsSection.hidden = true;
    emptyState.hidden = false;
    limitMessage.hidden = true;
    progress.hidden = true;
    setLineCount();
    input.focus();
  }

  const sample = [
    "L17110MH1973PLC019786",
    "U74999DL2015PTC123456",
    "L17110MH2099PLC019786",
    "L17110XX1973PLC019786",
    "L17110MH1973ABC019786",
    "L17110MH1973PLC01978",
    "AAA-1234",
    "AA-12345",
    "",
    "L17110MH1973PLC019786"
  ].join("\n");

  input.addEventListener("input", setLineCount);
  checkButton.addEventListener("click", checkIdentifiers);
  exampleButton.addEventListener("click", function () {
    input.value = sample;
    setLineCount();
    input.focus();
  });
  clearButton.addEventListener("click", clearAll);
  document.querySelectorAll(".filter-chip").forEach(function (button) {
    button.addEventListener("click", function () {
      activeFilter = button.dataset.filter;
      document.querySelectorAll(".filter-chip").forEach(function (chip) {
        chip.setAttribute("aria-pressed", String(chip === button));
      });
      renderResults();
    });
  });
  document.getElementById("copy-all-button").addEventListener("click", copyAll);
  document.getElementById("download-button").addEventListener("click", downloadCsv);
  input.addEventListener("keydown", function (event) {
    if ((event.ctrlKey || event.metaKey) && event.key === "Enter") checkIdentifiers();
  });
  setLineCount();
})();
