const assert = require("node:assert/strict");
const { validateIdentifier } = require("./validator.js");

function assertError(input, expectedFragment) {
  const result = validateIdentifier(input);
  assert.equal(result.valid, false, input + " should be invalid");
  assert.ok(
    result.errors.some(function (item) { return item.message.includes(expectedFragment); }),
    input + " should report: " + expectedFragment + "\nGot: " +
      result.errors.map(function (item) { return item.message; }).join("; ")
  );
}

const listed = validateIdentifier("L17110MH1973PLC019786");
assert.equal(listed.valid, true);
assert.equal(listed.kind, "cin");
assert.equal(listed.details.listing, "Listed");
assert.equal(listed.details.state, "Maharashtra");
assert.equal(listed.details.year, 1973);
assert.equal(listed.details.companyType, "Public Limited Company");

const privateCompany = validateIdentifier("U74999DL2015PTC123456");
assert.equal(privateCompany.valid, true);
assert.equal(privateCompany.details.state, "Delhi");
assert.equal(privateCompany.details.companyType, "Private Limited Company");

assertError("L17110MH1973PLC01978", "Too short: 20 characters");
assertError("L17110MH1973PLC019786X", "Too long: 22 characters");
assertError("X17110MH1973PLC019786", "Position 1 must be L");
assertError("L17A10MH1973PLC019786", "Positions 2-6 must be 5 digits");
assertError("L17110Z11973PLC019786", "Positions 7-8 must be 2 letters");
assertError("L17110XX1973PLC019786", "not a recognised state code");
assertError("L17110MH20A3PLC019786", "Positions 9-12 must be a 4-digit");
assertError("L17110MH1849PLC019786", "before the supported minimum of 1850");
assertError("L17110MH2099PLC019786", "is in the future");
assertError("L17110MH1973ABC019786", "is not a known company type");
assertError("L17110MH1973PLC01978A", "Positions 16-21 must be 6 digits");
assertError("AA-12345", "LLPIN must contain 3 letters followed by 4 digits");
assert.equal(validateIdentifier("AA-12345").errors[0].start, 0);
const cinWithHyphen = validateIdentifier("L17110MH1973PLC01978-");
assert.equal(cinWithHyphen.kind, "cin");
assertError(cinWithHyphen.identifier, "Positions 16-21");

const llpin = validateIdentifier("AAA-1234");
assert.equal(llpin.valid, true);
assert.equal(llpin.kind, "llp");
assert.equal(llpin.identifier, "AAA-1234");

const normalizedLlpin = validateIdentifier(" aaa1234 ");
assert.equal(normalizedLlpin.valid, true);
assert.equal(normalizedLlpin.identifier, "AAA-1234");
assert.equal(normalizedLlpin.details.normalized, true);
assert.match(normalizedLlpin.details.explanation, /no encoded state, year, or listing information/);

const cleaned = validateIdentifier('\u200BL17110MH1973PLC019786",');
assert.equal(cleaned.valid, true);
assert.equal(cleaned.identifier, "L17110MH1973PLC019786");
assert.equal(validateIdentifier("'L17110MH1973PLC019786',").valid, true);
assert.equal(validateIdentifier("").valid, false);

const multipleErrors = validateIdentifier("X17A10XX2099ABC01978A");
assert.ok(multipleErrors.errors.length >= 6);
assert.ok(multipleErrors.errors.every(function (item) {
  return Number.isInteger(item.start) && Number.isInteger(item.end);
}));

const warning = validateIdentifier("L00000MH2020PTC123456");
assert.equal(warning.valid, true);
assert.equal(warning.warnings.length, 2);
assert.match(validateIdentifier("U17110AP2010PTC123456").details.stateNote, /before 2014/);

console.log("validator tests passed");
