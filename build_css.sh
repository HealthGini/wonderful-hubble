#!/usr/bin/env bash
set -euo pipefail

# Build self-hosted, minified Tailwind CSS without requiring Node.js/npm.
# Downloads the pinned Tailwind CSS standalone CLI into .tools/ (gitignored)
# and verifies its SHA-256 checksum before executing.

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
TW_VERSION="v3.4.17"
TOOLS_DIR="${ROOT_DIR}/.tools"
OS="$(uname -s)"
ARCH="$(uname -m)"

case "${OS}:${ARCH}" in
  Linux:x86_64)
    ASSET="tailwindcss-linux-x64"
    EXPECTED_SHA="7d24f7fa191d2193b78cd5f5a42a6093e14409521908529f42d80b11fde1f1d4"
    ;;
  Linux:aarch64|Linux:arm64)
    ASSET="tailwindcss-linux-arm64"
    EXPECTED_SHA="69b1378b8133192d7d2feb12a116fa12d035594f58db3eff215879e4ad8cf39b"
    ;;
  Darwin:arm64)
    ASSET="tailwindcss-macos-arm64"
    EXPECTED_SHA="a1d0c7985759accca0bf12e51ac1dcbf0f6cf2fffb62e6e0f62d091c477a10a3"
    ;;
  Darwin:x86_64)
    ASSET="tailwindcss-macos-x64"
    EXPECTED_SHA="6cbdad74be776c087ffa5e9a057512c54898f9fe8828d3362212dfe32fc933a3"
    ;;
  *)
    echo "❌ Unsupported platform: ${OS}/${ARCH}" >&2
    exit 1
    ;;
esac

BIN_PATH="${TOOLS_DIR}/${ASSET}-${TW_VERSION}"
mkdir -p "${TOOLS_DIR}"

verify_sha256() {
  local file="$1"
  local expected="$2"
  local actual=""
  if command -v sha256sum >/dev/null 2>&1; then
    actual="$(sha256sum "${file}" | awk '{print $1}')"
  elif command -v shasum >/dev/null 2>&1; then
    actual="$(shasum -a 256 "${file}" | awk '{print $1}')"
  else
    actual="$(python3 -c 'import hashlib,sys; print(hashlib.sha256(open(sys.argv[1],"rb").read()).hexdigest())' "${file}")"
  fi
  if [[ "${actual}" != "${expected}" ]]; then
    echo "❌ SHA-256 mismatch for ${file}: expected ${expected}, got ${actual}" >&2
    return 1
  fi
}

if [[ ! -x "${BIN_PATH}" ]] || ! verify_sha256 "${BIN_PATH}" "${EXPECTED_SHA}"; then
  echo "⬇️  Downloading Tailwind CSS ${TW_VERSION} (${ASSET})..."
  TMP_PATH="${BIN_PATH}.tmp"
  curl -fsSL "https://github.com/tailwindlabs/tailwindcss/releases/download/${TW_VERSION}/${ASSET}" -o "${TMP_PATH}"
  verify_sha256 "${TMP_PATH}" "${EXPECTED_SHA}"
  chmod +x "${TMP_PATH}"
  mv "${TMP_PATH}" "${BIN_PATH}"
  echo "✅ Verified Tailwind CLI SHA-256."
fi

cd "${ROOT_DIR}"
"${BIN_PATH}" \
  -c "${ROOT_DIR}/tailwind.config.js" \
  -i "${ROOT_DIR}/static/tailwind.input.css" \
  -o "${ROOT_DIR}/static/tailwind.css" \
  --minify

echo "✅ Built static/tailwind.css ($(wc -c < "${ROOT_DIR}/static/tailwind.css") bytes)"
