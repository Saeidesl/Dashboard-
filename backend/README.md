# Dashboard Google Apps Script Backend

This folder is the source of truth for the Dashboard Apps Script backend.

## Source layout

- `backend/Code.gs`: JSONP/JSON API endpoint, Google Sheets reader, operator reader, and project-list refresh logic.
- `backend/appsscript.json`: Apps Script V8 manifest.
- `.github/workflows/sync-apps-script.yml`: GitHub Actions workflow for validated source sync and Web App deployment.

The deployment workflow builds an isolated temporary `deploy/` directory, copies the manifest and backend source into it, generates `.clasp.json` at runtime, then runs `clasp push --force`. The generated deployment files are not committed.

## Automatic deployment

Backend changes merged or pushed to `main` are automatically synchronized to the configured Google Apps Script project and deployed to the existing Web App deployment.

The automatic trigger watches:

- `backend/**`
- `.github/workflows/sync-apps-script.yml`

For each matching push to `main`, the workflow:

1. Validates the Apps Script manifest and source files.
2. Validates the configured Script ID and Deployment ID secrets.
3. Configures clasp from the `CLASP_CREDENTIALS` secret.
4. Pushes the backend source with `clasp push --force`.
5. Updates the existing Web App deployment with `clasp deploy --deploymentId`.

Changes on feature branches do not deploy until they reach `main`. Frontend-only changes do not trigger the Apps Script deployment.

## Manual deployment and recovery

Manual execution remains available under **Actions → Sync and deploy Dashboard backend to Google Apps Script**.

- `push_only`: transfer source without updating the Web App deployment.
- `push_and_deploy`: transfer source and publish the existing Web App deployment.
- Manual runs require `confirm_production_action` to be enabled.

Use manual execution for recovery or an intentional source-only push. Check the workflow run and confirm both the source push and deployment steps succeeded before treating a release as complete.

The existing Web App deployment ID is reused, so its `/exec` URL remains unchanged.

## GitHub Actions configuration

Repository **Settings → Secrets and variables → Actions** must contain:

- Secret `CLASP_CREDENTIALS`: complete valid contents of the clasp `.clasprc.json` file. The workflow accepts supported clasp v3 and legacy credential layouts and normalizes them without printing secret values.
- Secret `GAS_SCRIPT_ID`: Script ID of the Dashboard Apps Script project.
- Secret `GAS_DEPLOYMENT_ID`: existing Web App deployment ID whose URL is configured in the frontend.

The GitHub secret values are write-only. If a workflow reports invalid JSON, replace `CLASP_CREDENTIALS` with the complete original file contents; do not paste tokens into issues, pull requests, or chat.

## Google Apps Script setup

The Apps Script project may be standalone. It opens the existing spreadsheet explicitly through `SpreadsheetApp.openById()`; it does not need to be bound to the spreadsheet.

The manifest uses V8, `Asia/Tehran`, executes as the deploying user, and allows anonymous web-app requests because the Dashboard frontend reads the endpoint through JSONP.

## Safety notes

- `clasp push --force` replaces the remote Apps Script source with the source staged from `backend/`. Keep this Apps Script project dedicated to Dashboard.
- Never commit `.clasprc.json`, OAuth tokens, or secret values.
- The endpoint is publicly callable. Return only information intended for Dashboard users.
- `refreshProjectList` rebuilds columns A:O in the `List` sheet while preserving manually maintained K and M values. Do not invoke it until the sheet structure has been verified.
