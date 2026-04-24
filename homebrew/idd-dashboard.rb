cask "idd-dashboard" do
  version "0.0.1"

  # To refresh these after a new release:
  #   shasum -a 256 IDD-Dashboard-<version>-arm64.dmg
  #   shasum -a 256 IDD-Dashboard-<version>-x64.dmg
  sha256 arm:   "REPLACE_WITH_ARM64_DMG_SHA256",
         intel: "REPLACE_WITH_X64_DMG_SHA256"

  arch_suffix = Hardware::CPU.arm? ? "arm64" : "x64"

  url "https://github.com/lunaSuperwalk/idd-dashboard/releases/download/v#{version}/IDD-Dashboard-#{version}-#{arch_suffix}.dmg",
      verified: "github.com/lunaSuperwalk/idd-dashboard/"

  name "IDD Dashboard"
  desc "Minimal GUI for AI code agents"
  homepage "https://github.com/lunaSuperwalk/idd-dashboard"

  livecheck do
    url :url
    strategy :github_latest
  end

  auto_updates true
  depends_on macos: ">= :monterey"

  app "IDD Dashboard.app"

  zap trash: [
    "~/Library/Application Support/IDD Dashboard",
    "~/Library/Caches/com.proground.idd-dashboard",
    "~/Library/Caches/com.proground.idd-dashboard.ShipIt",
    "~/Library/Preferences/com.proground.idd-dashboard.plist",
    "~/Library/Saved Application State/com.proground.idd-dashboard.savedState",
  ]
end
