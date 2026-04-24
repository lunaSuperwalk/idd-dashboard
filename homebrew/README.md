# Homebrew tap for IDD Dashboard

This directory contains the cask template that belongs in your Homebrew tap repo — **not** in this app repo.

## Repo layout

```
github.com/lunaSuperwalk/idd-dashboard    ← app repo (this project, must be public for brew to work)
github.com/lunaSuperwalk/homebrew-tap     ← tap repo (only the Casks/*.rb file)
```

> **Rename required:** the tap repo was initially created as `idd-dashboard-tap`. Rename it to `homebrew-tap` on GitHub (Settings → General → Rename) so that `brew tap lunaSuperwalk/tap` resolves correctly. `brew` expects the `homebrew-` prefix and strips it when resolving.

## One-time setup

1. Make sure the tap repo is named `homebrew-tap` (see note above).
2. Copy [idd-dashboard.rb](idd-dashboard.rb) into `Casks/idd-dashboard.rb` of that tap repo.
3. Commit + push the tap repo.

## Per-release checklist

After the `release.yml` workflow finishes and uploads DMGs to GitHub Releases:

1. Download the DMGs and compute their SHA-256 locally:

   ```bash
   shasum -a 256 IDD-Dashboard-<version>-arm64.dmg
   shasum -a 256 IDD-Dashboard-<version>-x64.dmg
   ```

2. In the tap repo, update `Casks/idd-dashboard.rb`:
   - `version "<new version>"`
   - replace the `arm:` and `intel:` sha256 values
3. Commit and push.

Users install with:

```bash
brew tap lunaSuperwalk/tap
brew install --cask idd-dashboard
```

Upgrades work via `brew upgrade --cask idd-dashboard` as long as `version` and `sha256` stay current.

## Automating the bump

Once you're comfortable, add a `bump-cask.yml` workflow to the tap repo that uses `dawidd6/action-homebrew-bump-formula` (cask mode) triggered from a `repository_dispatch` event emitted by this app's `release.yml`. That removes the manual sha256 step.
