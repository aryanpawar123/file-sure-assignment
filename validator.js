(function (root, factory) {
  const api = factory();

  if (typeof module === "object" && module.exports) {
    module.exports = api;
  } else {
    root.CinValidator = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const CURRENT_YEAR = new Date().getFullYear();
  const COMPANY_TYPES = {
    PLC: "Public Limited Company",
    PTC: "Private Limited Company",
    OPC: "One Person Company",
    GOI: "Government of India company",
    SGC: "State Government company",
    FTC: "Subsidiary of foreign company",
    NPL: "Not-for-profit (Section 8) company",
    ULL: "Unlimited liability company",
    ULT: "Unlimited company with share capital",
    GAP: "Guarantee & association public",
    GAT: "Guarantee & association private",
    FLC: "Financial lending company"
  };

  // Verify this state/UT code list against MCA before relying on it as an official reference.
  const STATES = {
    AN: "Andaman & Nicobar",
    AP: "Andhra Pradesh",
    AR: "Arunachal Pradesh",
    AS: "Assam",
    BR: "Bihar",
    CH: "Chandigarh",
    CT: "Chhattisgarh",
    DD: "Daman & Diu",
    DL: "Delhi",
    DN: "Dadra & Nagar Haveli",
    GA: "Goa",
    GJ: "Gujarat",
    HP: "Himachal Pradesh",
    HR: "Haryana",
    JH: "Jharkhand",
    JK: "Jammu & Kashmir",
    KA: "Karnataka",
    KL: "Kerala",
    LA: "Ladakh",
    LD: "Lakshadweep",
    MH: "Maharashtra",
    ML: "Meghalaya",
    MN: "Manipur",
    MP: "Madhya Pradesh",
    MZ: "Mizoram",
    NL: "Nagaland",
    OR: "Odisha",
    PB: "Punjab",
    PY: "Puducherry",
    RJ: "Rajasthan",
    SK: "Sikkim",
    TG: "Telangana",
    TN: "Tamil Nadu",
    TR: "Tripura",
    TS: "Telangana (legacy code)",
    UP: "Uttar Pradesh",
    UR: "Uttarakhand",
    UT: "Uttarakhand",
    WB: "West Bengal"
  };

  const ZERO_WIDTH = /[\u180E\u200B-\u200D\u2060\uFEFF]/g;
  const WRAPPERS = /^[\s"',]+|[\s"',]+$/g;
  const LISTING_INCOMPATIBLE_TYPES = new Set([
    "PTC", "OPC", "NPL", "ULL", "ULT", "GAT"
  ]);
  const CIN_SEGMENTS = [
    { label: "Listing status", start: 0, end: 1 },
    { label: "NIC industry code", start: 1, end: 6 },
    { label: "State / UT", start: 6, end: 8 },
    { label: "Incorporation year", start: 8, end: 12 },
    { label: "Company type", start: 12, end: 15 },
    { label: "Registration number", start: 15, end: 21 }
  ];

  function normalizeIdentifier(value) {
    return String(value == null ? "" : value)
      .replace(ZERO_WIDTH, "")
      .replace(WRAPPERS, "")
      .toUpperCase();
  }

  function error(message, start, end) {
    return { message: message, start: start, end: end };
  }

  function validateIdentifier(value) {
    const identifier = normalizeIdentifier(value);

    if (!identifier) {
      return {
        identifier: identifier,
        kind: "unknown",
        valid: false,
        errors: [error("Enter a CIN or LLPIN to check.", 0, 0)],
        warnings: [],
        details: {}
      };
    }

    const llpinMatch = identifier.match(/^([A-Z]{3})(-?)(\d{4})$/);
    if (llpinMatch) {
      const normalized = llpinMatch[1] + "-" + llpinMatch[3];
      return {
        identifier: normalized,
        inputIdentifier: identifier,
        kind: "llp",
        valid: true,
        errors: [],
        warnings: [],
        details: {
          type: "LLP",
          normalized: normalized !== identifier,
          explanation: "LLPINs carry no encoded state, year, or listing information, so only format validity can be reported."
        }
      };
    }

    if ((identifier.indexOf("-") !== -1 && identifier.length !== 21) || identifier.length < 21) {
      const message = identifier.indexOf("-") !== -1
        ? "LLPIN must contain 3 letters followed by 4 digits (for example, AAA-1234)."
        : "Too short: " + identifier.length + " characters, a CIN has 21.";
      return {
        identifier: identifier,
        kind: identifier.indexOf("-") !== -1 ? "llp" : "cin",
        valid: false,
        errors: [error(message, identifier.indexOf("-") !== -1 ? 0 : identifier.length, identifier.length)],
        warnings: [],
        details: {}
      };
    }

    if (identifier.length > 21) {
      return {
        identifier: identifier,
        kind: "cin",
        valid: false,
        errors: [
          error("Too long: " + identifier.length + " characters, a CIN has 21.", 21, identifier.length)
        ],
        warnings: [],
        details: {}
      };
    }

    const errors = [];
    const warnings = [];
    const listing = identifier.slice(0, 1);
    const nic = identifier.slice(1, 6);
    const stateCode = identifier.slice(6, 8);
    const yearText = identifier.slice(8, 12);
    const companyCode = identifier.slice(12, 15);
    const registration = identifier.slice(15, 21);
    const year = /^\d{4}$/.test(yearText) ? Number(yearText) : null;
    const stateNote = year !== null && year < 2014 && ["AP", "TG", "TS"].indexOf(stateCode) !== -1
      ? "For Telangana registrations before 2014, AP may appear; TS may also appear. Verify the code against MCA."
      : "";

    if (listing !== "L" && listing !== "U") {
      errors.push(error("Position 1 must be L (listed) or U (unlisted); found '" + listing + "'.", 0, 1));
    }
    if (!/^\d{5}$/.test(nic)) {
      errors.push(error("Positions 2-6 must be 5 digits; found '" + nic + "'.", 1, 6));
    }
    if (!/^[A-Z]{2}$/.test(stateCode)) {
      errors.push(error("Positions 7-8 must be 2 letters; found '" + stateCode + "'.", 6, 8));
    } else if (!Object.prototype.hasOwnProperty.call(STATES, stateCode)) {
      errors.push(error("Positions 7-8 '" + stateCode + "' is not a recognised state code.", 6, 8));
    }
    if (!/^\d{4}$/.test(yearText)) {
      errors.push(error("Positions 9-12 must be a 4-digit incorporation year; found '" + yearText + "'.", 8, 12));
    } else if (year < 1850) {
      errors.push(error("Positions 9-12: year " + year + " is before the supported minimum of 1850.", 8, 12));
    } else if (year > CURRENT_YEAR) {
      errors.push(error("Positions 9-12: year " + year + " is in the future.", 8, 12));
    }
    if (!Object.prototype.hasOwnProperty.call(COMPANY_TYPES, companyCode)) {
      errors.push(error("Positions 13-15 '" + companyCode + "' is not a known company type.", 12, 15));
    }
    if (!/^\d{6}$/.test(registration)) {
      errors.push(error("Positions 16-21 must be 6 digits; found '" + registration + "'.", 15, 21));
    }
    if (nic === "00000") {
      warnings.push("NIC industry code 00000 is unusual; check it against the source record.");
    }
    if (listing === "L" && LISTING_INCOMPATIBLE_TYPES.has(companyCode)) {
      warnings.push("A listed CIN with " + (COMPANY_TYPES[companyCode] || companyCode) + " is unusual; check the source record.");
    }

    const valid = errors.length === 0;
    return {
      identifier: identifier,
      kind: "cin",
      valid: valid,
      errors: errors,
      warnings: warnings,
      details: {
        listing: listing === "L" ? "Listed" : listing === "U" ? "Unlisted" : "",
        nic: nic,
        stateCode: stateCode,
        state: STATES[stateCode] || "",
        stateNote: stateNote,
        year: year,
        companyCode: companyCode,
        companyType: COMPANY_TYPES[companyCode] || "",
        registration: registration,
        segments: CIN_SEGMENTS
      }
    };
  }

  return {
    validateIdentifier: validateIdentifier,
    normalizeIdentifier: normalizeIdentifier,
    companyTypes: COMPANY_TYPES,
    states: STATES
  };
});
