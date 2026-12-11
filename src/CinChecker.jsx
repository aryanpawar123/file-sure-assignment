import React, { useEffect, useMemo, useRef, useState } from "react";
import { normalizeIdentifier, validateIdentifier } from "../validator.js";

const MAX_LINES = 5000;
const CHUNK_SIZE = 100;
const SAMPLE = [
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
const SEGMENTS = [
  { label: "Listing status", start: 0, end: 1 },
  { label: "NIC industry code", start: 1, end: 6 },
  { label: "State / UT code", start: 6, end: 8 },
  { label: "Incorporation year", start: 8, end: 12 },
  { label: "Company type code", start: 12, end: 15 },
  { label: "Registration number", start: 15, end: 21 }
];
const CSV_HEADER = [
  "line_number", "input_identifier", "identifier", "status", "type",
  "listed_unlisted", "state_code", "state", "year", "company_type_code",
  "company_type", "notes", "duplicate_of_line"
];

function parseLines(text) {
  const rows = [];
  const firstLineByIdentifier = new Map();
  const lines = text.split(/\r\n|\n|\r/);
  let ignoredCount = 0;

  lines.forEach((input, index) => {
    if (!normalizeIdentifier(input)) return;
    if (rows.length >= MAX_LINES) {
      ignoredCount += 1;
      return;
    }

    const validation = validateIdentifier(input);
    const duplicateOf = firstLineByIdentifier.get(validation.identifier) || null;
    if (!duplicateOf) firstLineByIdentifier.set(validation.identifier, index + 1);
    rows.push({ lineNumber: index + 1, input, validation, duplicateOf });
  });

  return { rows, ignoredCount };
}

function csvCell(value) {
  return '"' + String(value == null ? "" : value).replace(/"/g, '""') + '"';
}

function IdentifierDisplay({ row }) {
  const { validation } = row;
  const value = validation.identifier;
  const shown = value.slice(0, 96);

  return (
    <div className="identifier-line">
      <span className="identifier-code">
        {validation.kind === "cin" && shown
          ? <>
              {SEGMENTS.map((segment) => {
                const content = shown.slice(segment.start, Math.min(segment.end, shown.length));
                if (!content) return null;
                return (
                  <span className="id-segment" aria-label={`${segment.label}: ${content}`} key={segment.label}>
                    {Array.from(content, (character, offset) => {
                      const position = segment.start + offset;
                      const hasError = validation.errors.some((item) => position >= item.start && position < item.end);
                      return <span className={hasError ? "id-char-error" : ""} key={position}>{character}</span>;
                    })}
                  </span>
                );
              })}
              {shown.length > 21 && (
                <span className="id-segment" aria-label="Extra characters">
                  {Array.from(shown.slice(21), (character, offset) => {
                    const position = offset + 21;
                    const hasError = validation.errors.some((item) => position >= item.start && position < item.end);
                    return <span className={hasError ? "id-char-error" : ""} key={position}>{character}</span>;
                  })}
                </span>
              )}
            </>
          : validation.kind === "llp" && !validation.valid
            ? Array.from(shown, (character, position) => {
                const hasError = validation.errors.some((item) => position >= item.start && position < item.end);
                return <span className={hasError ? "id-char-error" : ""} key={position}>{character}</span>;
              })
            : <span>{shown || "—"}</span>}
        {value.length > 96 && <span className="id-truncated">… ({value.length.toLocaleString()} chars)</span>}
      </span>
    </div>
  );
}

function Breakdown({ identifier }) {
  if (!identifier || identifier.length === 0) return null;
  return (
    <details className="row-details">
      <summary>Breakdown</summary>
      <dl className="breakdown-list">
        {SEGMENTS.map((segment) => (
          <div key={segment.label}>
            <dt>{segment.label}</dt>
            <dd>{identifier.slice(segment.start, segment.end) || "—"}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}

function Notes({ row }) {
  const { validation } = row;
  const details = validation.details || {};
  return (
    <div className="notes-list">
      {validation.errors.map((item, index) => <span className="note-error" key={`error-${index}`}>{item.message}</span>)}
      {validation.warnings.map((item, index) => <span className="note-warning" key={`warning-${index}`}>{item}</span>)}
      {row.duplicateOf && <span className="note-neutral">Duplicate of line {row.duplicateOf}.</span>}
      {details.stateNote && <span className="note-neutral">{details.stateNote}</span>}
      {validation.kind === "llp" && validation.valid && (
        <>
          {details.normalized && <span className="note-neutral">Hyphen added to normalise LLPIN format.</span>}
          <span className="note-neutral">{details.explanation}</span>
        </>
      )}
    </div>
  );
}

function ResultRow({ row, onCopy }) {
  const { validation } = row;
  const details = validation.details || {};
  const statusClass = validation.valid
    ? validation.warnings.length ? "status-pill status-warning" : "status-pill status-valid"
    : "status-pill status-invalid";
  const status = validation.valid
    ? validation.warnings.length ? "Check this" : "Valid"
    : "Invalid";
  const statusIcon = validation.valid ? validation.warnings.length ? "!" : "✓" : "×";
  const cells = [
    ["#", row.lineNumber, "row-number"],
    ["Type", validation.kind === "cin" ? "Company" : validation.kind === "llp" ? "LLP" : "—", "type-label"],
    ["Listed / unlisted", details.listing || ""],
    ["State", details.state || (details.stateCode ? `${details.stateCode} (unrecognised)` : "")],
    ["Year", details.year || ""],
    ["Company type", details.companyType ? `${details.companyCode} · ${details.companyType}` : details.companyCode || ""]
  ];

  return (
    <tr>
      <td className="row-number" data-label="#">{row.lineNumber}</td>
      <td className="identifier-cell" data-label="Identifier">
        <IdentifierDisplay row={row} />
        <button className="copy-row" type="button" aria-label={`Copy identifier from line ${row.lineNumber}`} onClick={() => onCopy(validation.identifier)}>
          Copy
        </button>
        {validation.kind === "cin" && <Breakdown identifier={validation.identifier} />}
      </td>
      <td data-label="Status"><span className={statusClass}>{statusIcon} {status}</span></td>
      {cells.slice(1).map(([label, value, className]) => (
        <td data-label={label} className={className || ""} key={label}>{value || "—"}</td>
      ))}
      <td data-label="Notes"><Notes row={row} /></td>
    </tr>
  );
}

export default function CINChecker() {
  const [identifiers, setIdentifiers] = useState("");
  const [results, setResults] = useState([]);
  const [activeFilter, setActiveFilter] = useState("all");
  const [toast, setToast] = useState("");
  const [visibleCount, setVisibleCount] = useState(0);
  const [limitMessage, setLimitMessage] = useState("");
  const inputRef = useRef(null);
  const resultsRef = useRef(null);
  const toastTimer = useRef(null);

  const lineCount = useMemo(() => identifiers.split(/\r\n|\n|\r/)
    .filter((line) => normalizeIdentifier(line).length > 0).length, [identifiers]);
  const counts = useMemo(() => results.reduce((summary, row) => {
    if (row.validation.valid) summary.valid += 1;
    else summary.invalid += 1;
    if (row.validation.warnings.length > 0) summary.warnings += 1;
    return summary;
  }, { valid: 0, invalid: 0, warnings: 0 }), [results]);
  const filteredResults = useMemo(() => {
    if (activeFilter === "valid") return results.filter((row) => row.validation.valid);
    if (activeFilter === "invalid") return results.filter((row) => !row.validation.valid);
    return results;
  }, [activeFilter, results]);
  const shownResults = filteredResults.slice(0, visibleCount);

  useEffect(() => {
    if (filteredResults.length === 0) {
      setVisibleCount(0);
      return undefined;
    }
    let frame;
    let cancelled = false;
    setVisibleCount(Math.min(CHUNK_SIZE, filteredResults.length));
    const revealNextChunk = () => {
      if (cancelled) return;
      setVisibleCount((count) => {
        const nextCount = Math.min(count + CHUNK_SIZE, filteredResults.length);
        if (nextCount < filteredResults.length) frame = window.requestAnimationFrame(revealNextChunk);
        return nextCount;
      });
    };
    if (filteredResults.length > CHUNK_SIZE) frame = window.requestAnimationFrame(revealNextChunk);
    return () => {
      cancelled = true;
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [filteredResults]);

  useEffect(() => () => window.clearTimeout(toastTimer.current), []);

  function showToast(message) {
    setToast(message);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(""), 3600);
  }

  async function copyText(text, successMessage) {
    if (!navigator.clipboard || !navigator.clipboard.writeText) {
      showToast("Clipboard access is unavailable in this browser. Select and copy the identifier manually.");
      return;
    }
    try {
      await navigator.clipboard.writeText(text);
      showToast(successMessage);
    } catch {
      showToast("Could not copy to the clipboard. Check browser permissions and try again.");
    }
  }

  function checkIdentifiers() {
    const parsed = parseLines(identifiers);
    if (parsed.rows.length === 0) {
      inputRef.current?.focus();
      showToast("Paste at least one CIN or LLPIN to check.");
      return;
    }
    setResults(parsed.rows);
    setActiveFilter("all");
    setLimitMessage(parsed.ignoredCount > 0
      ? `Showing the first ${MAX_LINES.toLocaleString()} non-blank lines. ${parsed.ignoredCount.toLocaleString()} additional identifier${parsed.ignoredCount === 1 ? " was" : "s were"} not checked; split the paste into smaller batches to review them.`
      : "");
    window.requestAnimationFrame(() => resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }

  function clearAll() {
    setIdentifiers("");
    setResults([]);
    setActiveFilter("all");
    setVisibleCount(0);
    setLimitMessage("");
    inputRef.current?.focus();
  }

  function downloadCsv() {
    const rows = results.map((row) => {
      const { validation } = row;
      const details = validation.details || {};
      const notes = validation.errors.map((item) => item.message)
        .concat(validation.warnings)
        .concat(row.duplicateOf ? [`Duplicate of line ${row.duplicateOf}.`] : [])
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
    const csv = "\uFEFF" + [CSV_HEADER.map(csvCell).join(",")].concat(rows).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "filesure-cin-llpin-check.csv";
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function handleInputKeyDown(event) {
    if ((event.ctrlKey || event.metaKey) && event.key === "Enter") checkIdentifiers();
  }

  const resultMessage = results.length > 0 && counts.invalid === results.length
    ? "No format-valid identifiers in this batch. The notes below explain what to check."
    : `${results.length} identifier${results.length === 1 ? "" : "s"} checked. Format checks do not confirm MCA registration.`;

  return (
    <>
      <a className="skip-link" href="#main">Skip to checker</a>
      <header className="site-header">
        <div className="header-inner">
          <a className="wordmark" href="https://filesure.in" aria-label="FileSure home">
            <span className="wordmark-mark" aria-hidden="true">F</span><span>FileSure</span>
          </a>
          <a className="header-link" href="https://filesure.in">Explore company records <span aria-hidden="true">↗</span></a>
        </div>
      </header>

      <main id="main" className="page-shell">
        <section className="intro" aria-labelledby="page-title">
          <p className="eyebrow">IDENTIFIER TOOLS</p>
          <h1 id="page-title">CIN &amp; LLPIN Checker</h1>
          <p className="intro-copy">Check identifier formats and understand what each part means.</p>
          <p className="honesty-note"><span className="note-icon" aria-hidden="true">i</span>This checks format and decodes the structure. It does not confirm that the company exists on the MCA register.</p>
        </section>

        <section className="checker-panel" aria-labelledby="input-heading">
          <div className="panel-heading">
            <div>
              <h2 id="input-heading">Enter identifiers</h2>
              <p>One CIN or LLPIN per line. Blank lines are ignored.</p>
            </div>
            <span className="private-badge"><span aria-hidden="true">●</span>Private by design</span>
          </div>
          <label className="visually-hidden" htmlFor="identifier-input">CIN or LLPIN identifiers, one per line</label>
          <textarea
            id="identifier-input"
            ref={inputRef}
            spellCheck="false"
            autoCapitalize="characters"
            placeholder={"Paste identifiers here, one per line\nExample: L17110MH1973PLC019786"}
            value={identifiers}
            onChange={(event) => setIdentifiers(event.target.value)}
            onKeyDown={handleInputKeyDown}
          />
          <div className="input-meta">
            <span>{lineCount} non-blank {lineCount === 1 ? "line" : "lines"}</span>
            <span>Up to 5,000 identifiers per check</span>
          </div>
          <div className="input-actions">
            <div className="primary-actions">
              <button className="button button-primary" type="button" onClick={checkIdentifiers}>Check identifiers</button>
              <button className="button button-secondary" type="button" onClick={() => { setIdentifiers(SAMPLE); inputRef.current?.focus(); }}>Try an example</button>
            </div>
            <button className="button button-quiet" type="button" onClick={clearAll}>Clear</button>
          </div>
        </section>

        {results.length === 0 ? (
          <section className="empty-state" aria-labelledby="empty-heading">
            <div className="empty-copy">
              <h2 id="empty-heading">A quick structure check, before the paperwork</h2>
              <p>Paste identifiers above to see a clear breakdown of their format. Nothing is sent to a server.</p>
            </div>
            <div className="format-guide" aria-label="CIN format: listing status, NIC industry code, state, incorporation year, company type, registration number">
              <div className="guide-id" aria-hidden="true">
                <span className="segment segment-list">L</span>
                <span className="segment segment-nic">17110</span>
                <span className="segment segment-state">MH</span>
                <span className="segment segment-year">1973</span>
                <span className="segment segment-company">PLC</span>
                <span className="segment segment-registration">019786</span>
              </div>
              <div className="guide-labels">
                <span>Listing</span><span>NIC code</span><span>State</span><span>Year</span><span>Company type</span><span>Reg. no.</span>
              </div>
            </div>
            <p className="format-example">CIN example: <code>L17110MH1973PLC019786</code> <span>·</span> LLPIN: <code>AAA-1234</code></p>
          </section>
        ) : (
          <section className="results-section" ref={resultsRef} aria-labelledby="results-heading">
            <div className="results-heading">
              <div>
                <h2 id="results-heading">Check results</h2>
                <p className="results-message" aria-live="polite">{resultMessage}</p>
              </div>
              <div className="export-actions">
                <button className="button button-secondary" type="button" onClick={() => copyText(results.map((row) => row.validation.identifier).join("\n"), `All ${results.length} identifiers copied.`)}>Copy all</button>
                <button className="button button-secondary" type="button" onClick={downloadCsv}>Download CSV</button>
              </div>
            </div>

            <div className="summary-strip" aria-label="Result summary">
              <div className="summary-counts">
                <span><strong>{results.length}</strong> total</span>
                <span className="count-valid"><strong>{counts.valid}</strong> valid</span>
                <span className="count-invalid"><strong>{counts.invalid}</strong> invalid</span>
                <span className="count-warning"><strong>{counts.warnings}</strong> with checks</span>
              </div>
              <div className="filter-chips" role="group" aria-label="Filter results">
                {[
                  ["all", results.length],
                  ["valid", counts.valid],
                  ["invalid", counts.invalid]
                ].map(([filter, count]) => (
                  <button
                    type="button"
                    className="filter-chip"
                    data-filter={filter}
                    aria-pressed={activeFilter === filter}
                    key={filter}
                    onClick={() => setActiveFilter(filter)}
                  >
                    {filter[0].toUpperCase() + filter.slice(1)} <span>{count}</span>
                  </button>
                ))}
              </div>
            </div>

            {limitMessage && <p className="limit-message">{limitMessage}</p>}
            {filteredResults.length === 0 ? (
              <p className="no-filter-results">No results match this filter.</p>
            ) : (
              <>
                <div className="render-progress" hidden={visibleCount >= filteredResults.length}>
                  <span className="progress-track"><span style={{ width: `${Math.round(visibleCount / filteredResults.length * 100)}%` }} /></span>
                  <span>Rendering {visibleCount} of {filteredResults.length} results…</span>
                </div>
                <div className="table-wrap">
                  <table className="results-table">
                    <caption className="visually-hidden">CIN and LLPIN format check results</caption>
                    <thead>
                      <tr>
                        <th scope="col">#</th><th scope="col">Identifier</th><th scope="col">Status</th>
                        <th scope="col">Type</th><th scope="col">Listed / unlisted</th><th scope="col">State</th>
                        <th scope="col">Year</th><th scope="col">Company type</th><th scope="col">Notes</th>
                      </tr>
                    </thead>
                    <tbody>
                      {shownResults.map((row) => <ResultRow key={row.lineNumber} row={row} onCopy={(value) => copyText(value, "Identifier copied.")} />)}
                    </tbody>
                  </table>
                </div>
              </>
            )}
            <p className="records-cta">Need the official record? <a href="https://filesure.in">Find company records on FileSure <span aria-hidden="true">↗</span></a></p>
          </section>
        )}

        <footer className="site-footer">
          <p><span className="footer-lock" aria-hidden="true">◆</span>Your identifiers are processed only in this browser. They are never uploaded or stored by this tool.</p>
          <p>Format checks are informational and are not an MCA verification.</p>
        </footer>
      </main>
      <div className="toast" role="status" aria-live="polite" hidden={!toast}>{toast}</div>
    </>
  );
}
