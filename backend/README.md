# Dashboard Google Apps Script Backend

This folder is the source of truth for the Dashboard Apps Script backend.

## Source layout

- `backend/Code.gs`: JSONP/JSON API endpoint, Google Sheets reader, operator reader, and project-list refresh logic.
- `backend/appsscript.json`: Apps Script V8 manifest.
- `.github/workflows/sync-apps-script.yml`: guarded GitHub Actions workflow, following the proven deployment structure used by `PRSPRO2BACKEND-PRODUCTION`.

The deployment workflow builds an isolated temporary `deploy/` directory, copies the manifest and backend source into it, generates `.clasp.json` at runtime, then runs `clasp push --force`. The generated deployment files are not committed.

## Deployment procedure

Deployment is deliberately manual and protected; a push or merge to `main` does not publish to Google Apps Script.

1. Open **Actions → Sync and deploy Dashboard backend to Google Apps Script**.
2. Select `push_only` to transfer source without changing the Web App deployment, or `push_and_deploy` to transfer and publish.
3. Enable `confirm_production_action`.
4. For `push_and_deploy`, the repository variable `ALLOW_APPS_SCRIPT_DEPLOY` must be set to `true`.
5. Check every workflow step and its final conclusion before treating the operation as successful.

The existing Web App deployment ID is reused, so its `/exec` URL remains unchanged.

## GitHub Actions configuration

Repository **Settings → Secrets and variables → Actions**:

- Secret `CLASP_CREDENTIALS`: complete valid contents of the clasp `.clasprc.json` file. The workflow accepts supported clasp v3 and legacy credential layouts and normalizes them without printing secret values.
- Secret `GAS_SCRIPT_ID`: Script ID of the Dashboard Apps Script project.
- Secret `GAS_DEPLOYMENT_ID`: existing Web App deployment ID whose URL is configured in the frontend.
- Variable `ALLOW_APPS_SCRIPT_DEPLOY`: set to the string `true` only when an explicit Web App deployment is authorized; otherwise leave unset or set to `false`.

The GitHub secret values are write-only. If a workflow reports invalid JSON, replace `CLASP_CREDENTIALS` with the complete original file contents; do not paste tokens into issues, pull requests, or chat.

## Google Apps Script setup

The Apps Script project may be standalone. It opens the existing spreadsheet explicitly through `SpreadsheetApp.openById()`; it does not need to be bound to the spreadsheet.

The manifest uses V8, `Asia/Tehran`, executes as the deploying user, and allows anonymous web-app requests because the Dashboard frontend reads the endpoint through JSONP.

## Safety notes

- `clasp push --force` replaces the remote Apps Script source with the source staged from `backend/`. Keep this Apps Script project dedicated to Dashboard.
- Never commit `.clasprc.json`, OAuth tokens, or secret values.
- The endpoint is publicly callable. Return only information intended for Dashboard users.
- `refreshProjectList` rebuilds columns A:O in the `List` sheet while preserving manually maintained K and M values. Do not invoke it until the sheet structure has been verified.
