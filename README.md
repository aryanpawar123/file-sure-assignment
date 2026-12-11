# FileSure CIN & LLPIN Checker

A static, client-side format checker for Indian Corporate Identification Numbers (CINs) and Limited Liability Partnership Identification Numbers (LLPINs). It has no framework, build step, backend, or external runtime dependency.

## Run locally

1. Open `index.html` in a modern browser, or serve this folder from a local static server.
2. Paste one CIN or LLPIN per line and select **Check identifiers**. You can also press `Ctrl+Enter` (`Command+Enter` on macOS) while the input is focused.
3. Run the pure-validator unit tests with Node.js:

   ```sh
   node validator.test.js
   ```

The scripts are plain JavaScript. No package installation is needed.

## Deploy

Publish the contents of this folder as the site root; no build command or output directory is required.

- **Netlify:** Create a new site from the repository or drag this folder into Netlify Drop. Leave the build command empty and use `.` as the publish directory if prompted.
- **GitHub Pages:** Push these files to a repository, then select the branch and `/ (root)` under **Settings → Pages**.
- **Vercel:** Import the repository and choose **Other** as the framework preset. Leave the build command empty and set the output directory to `.`.

All three providers serve `index.html` and the adjacent CSS/JavaScript files directly.

## What it checks

- CIN length and the six encoded segments: listing status, NIC industry code, state/UT code, incorporation year, company type, and registration number.
- CIN year range of 1850 through the current year according to the browser clock.
- LLPIN shape (`AAA-1234`). A missing hyphen is accepted and normalised in the displayed result.
- Duplicate identifiers, reported against the first input line where the identifier appeared.
- Soft checks for NIC code `00000` and listing/company-type combinations that are unusual.

The tool checks format and decodes structure. It **does not** confirm that a company or LLP exists on the MCA register or that any field matches an official record. LLPINs encode no state, incorporation year, or listing information, so only their format can be reported.

## Known limitations

- Identifier processing runs in the browser. The tool does not upload or persist the pasted identifiers; clipboard copying and CSV download are initiated only by user actions.
- State/UT names are based on the code list supplied for this tool and must be verified against MCA. Telangana's historical coding can vary: AP may appear for Telangana registrations before 2014, and TS may also appear. Treat the mapping as a format aid, not an official reference.
- NIC codes are shown as their five-digit code only; no NIC division names are guessed.
- No live MCA lookup, existence check, incorporation-data verification, or company-name resolution is performed.
- Each check is capped at 5,000 non-blank input lines. Results beyond the cap are left unchecked. Very long identifiers are shown in truncated form in the results, with their full length indicated.
