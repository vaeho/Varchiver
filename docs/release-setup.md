# Release Setup

This project already includes a GitHub Actions workflow at `.github/workflows/build.yml`.

## When the Workflow Runs

The workflow does **not** run on normal pushes.

It runs only when:

- you push a tag that starts with `v`
- or you start it manually from GitHub Actions with `workflow_dispatch`

That means you can safely push the repo to GitHub without immediately triggering release packaging.

## Current Workflow Behavior

The workflow builds:

- macOS `.dmg`
- Windows `.exe`

Then, for tagged builds, it creates a draft GitHub Release and uploads the artifacts.

## Secrets You Need

### Automatic / already available

- `GITHUB_TOKEN`

GitHub provides this automatically inside Actions. You do not need to create it manually for this workflow.

### Required for macOS signing / notarization setup

- `MAC_CERTIFICATE`
- `MAC_CERTIFICATE_PASSWORD`
- `APPLE_ID`
- `APPLE_APP_SPECIFIC_PASSWORD`
- `APPLE_TEAM_ID`

## What Each Secret Is

### `MAC_CERTIFICATE`

This should be a base64-encoded exported `.p12` certificate for:

- `Developer ID Application`

You get this from Apple Developer / Keychain:

1. Create or download the Developer ID Application certificate on your Mac.
2. Export it from Keychain Access as a `.p12`.
3. Protect it with a password.
4. Base64-encode that `.p12` file.
5. Store the base64 string in the GitHub secret `MAC_CERTIFICATE`.

Example command:

```bash
base64 -i developer-id-application.p12 | pbcopy
```

### `MAC_CERTIFICATE_PASSWORD`

The password you set when exporting the `.p12` certificate.

### `APPLE_ID`

Your Apple Developer account email address.

### `APPLE_APP_SPECIFIC_PASSWORD`

An app-specific password generated from your Apple ID account:

- go to [appleid.apple.com](https://appleid.apple.com/)
- sign in
- create an app-specific password

### `APPLE_TEAM_ID`

Your Apple Developer Team ID.

You can find it in:

- Apple Developer account membership details
- or App Store Connect / developer account settings

## Important Note About This Repo

In `electron-builder.yml`, macOS notarization is currently set to:

```yml
notarize: false
```

So today the workflow mainly needs the macOS certificate for signing/package compatibility. If you later enable notarization, the Apple ID secrets become more important as part of the notarization step.

## Windows Signing

The current workflow does not require a Windows code-signing certificate.

That means Windows artifacts can build without extra Windows signing secrets, though SmartScreen reputation/signing is still a future improvement if you want cleaner first-run trust.

## Recommended First Publish Path

1. Push the repo to GitHub.
2. Do **not** push a `v*` tag yet.
3. Add the macOS signing secrets in the repo settings.
4. Optionally run the workflow manually from GitHub Actions.
5. Once artifacts build successfully, tag a release like `v0.1.0-beta.1`.

## GitHub Secrets Path

In GitHub:

- open the repository
- go to `Settings`
- go to `Secrets and variables`
- go to `Actions`
- add the secrets there

## Suggested Initial Repo Description

`Desktop app for organizing snowboard footage, cutting highlights, building compilations, and uploading directly to YouTube.`
