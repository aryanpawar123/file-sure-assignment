# FileSure CIN & LLPIN Checker

A React app for checking and decoding the format of Indian Corporate Identification Numbers (CINs) and Limited Liability Partnership Identification Numbers (LLPINs). Validation runs in the browser; pasted identifiers are not uploaded or persisted.

## Run locally

1. Install Node.js 18 or newer.
2. Install dependencies:

   ```sh
   npm install
   ```

3. Start the development server:

   ```sh
   npm run dev
   ```

   Open the local URL printed by Vite.

To create and serve a production build:

```sh
npm run build
npm run preview
```

Run the validator unit tests with `npm test`.

## What it checks

- CIN length and the six encoded segments: listing status, NIC industry code, state/UT code, incorporation year, company type, and registration number.
- CIN year range of 1850 through the current year according to the browser clock.
- LLPIN shape (`AAA-1234`). A missing hyphen is accepted and normalised in the displayed result.
- Duplicate identifiers, reported against the first input line where the identifier appeared.
- Soft checks for NIC code `00000` and listing/company-type combinations that are unusual.

The tool checks format and decodes structure. It **does not** confirm that a company or LLP exists on the MCA register or that any field matches an official record. LLPINs encode no state, incorporation year, or listing information, so only their format can be reported.

## Known limitations

- Identifier processing runs in the browser. Clipboard copying and CSV download happen only after the user requests them.
- State/UT names are based on the code list supplied for this tool and must be verified against MCA. Telangana's historical coding can vary; treat the mapping as a format aid, not an official reference.
- NIC codes are shown as their five-digit code only; no NIC division names are guessed.
- Each check is capped at 5,000 non-blank input lines. Additional lines are reported as unchecked.
