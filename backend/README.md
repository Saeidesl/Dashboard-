# Dashboard Google Apps Script Backend

This folder is the source of truth for the Dashboard Apps Script backend.

## What is deployed

- `Code.gs`: API endpoint, JSONP response, project list reader, operator reader, and list refresh logic.
- `appsscript.json`: V8 runtime, Tehran timezone, and Web App access configuration.

The backend connects to the existing spreadsheet ID configured in `Code.gs`. It does not create, rename, or delete spreadsheet tabs.

## Automatic deployment

After the one-time setup below, every push to `main` that changes `backend/**` automatically:
1. Pushes the backend files to the configured Apps Script project using clasp.
2. Creates a new Apps Script version.
3. Updates the existing Web App deployment.

The frontend's existing `/exec` URL remains unchanged when the same deployment ID is updated.

## One-time setup (required)

Google does not allow GitHub Actions to access a user's Apps Script project without explicit Google authorization. Complete this once:

1. Open the target spreadsheet, then **Extensions → Apps Script**. This creates/opens the spreadsheet-bound Apps Script project. No code needs to be pasted manually.
2. In Apps Script **Project Settings**, copy the **Script ID**.
3. In Apps Script, create the initial Web App deployment once (Deploy → New deployment → Web app; execute as yourself; access for anyone). Copy the deployment ID from Manage deployments. Keep the existing frontend URL aligned with this deployment's `/exec` URL.
4. On a trusted computer, install clasp and run `clasp login` with the Google account that owns/has edit access to the script. The resulting `~/.clasprc.json` contains a refresh token. Never commit or share this file.
5. In GitHub repository **Settings → Secrets and variables → Actions**, add:
   - `CLASP_CREDENTIALS`: the complete contents of `~/.clasprc.json`.
   - `GAS_SCRIPT_ID`: the Script ID copied in step 2.
   - `GAS_DEPLOYMENT_ID`: the deployment ID copied in step 3.

After these one-time steps, backend source changes are deployed automatically from GitHub. Google authorization and the initial deployment cannot safely be bypassed.

## Safety notes

- The workflow uses `clasp push --force`; treat this Apps Script project as dedicated to this repository. It replaces the remote Apps Script source with the files in this folder.
- Do not commit credentials, `.clasprc.json`, deployment IDs, or OAuth tokens.
- The endpoint is publicly callable because the dashboard frontend uses JSONP. Only return data intended to be readable by dashboard users.
- `refreshProjectList` rebuilds columns A:O in the `List` sheet, preserving the existing manually maintained K and M values as the previous dashboard implementation did. Do not run it until the sheet structure has been verified.
