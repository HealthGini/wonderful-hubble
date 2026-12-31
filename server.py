"""
GoodDeeds.space Backend Server.

This module implements a threaded HTTP server using the standard http.server library.
It serves static frontend files and routes API requests to the handlers module.
"""

import os
import sys
import json
import mimetypes
import traceback
from urllib.parse import urlparse
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler
from email_templates import load_dotenv_file

# Auto-load git-ignored `.env` before reading PORT or initializing handlers
if os.environ.get("GOODDEEDS_SKIP_DOTENV") != "1":
    load_dotenv_file()

from database import init_db
from handlers import handle_api_request

def get_default_bind_host() -> str:
    """
    Returns the address to bind the HTTP server to:
    - Uses explicit HOST env var when provided.
    - Inside Render's isolated container runtime (RENDER=true / RENDER_EXTERNAL_URL),
      binds 0.0.0.0 so Render's edge router & health check can reach $PORT even if
      Blueprint env sync hasn't run yet.
    - Otherwise defaults to 127.0.0.1 (for bare-metal/VM deployments behind Caddy).
    """
    explicit = (os.environ.get("HOST") or "").strip()
    if explicit:
        return explicit
    if (os.environ.get("RENDER") or "").strip().lower() in ("1", "true", "yes") or (
        os.environ.get("RENDER_EXTERNAL_URL") or ""
    ).strip():
        return "0.0.0.0"
    return "127.0.0.1"


HOST = get_default_bind_host()
PORT = int(os.environ.get("PORT", 8080))
STATIC_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "static")
MAX_REQUEST_BODY_BYTES = int(os.environ.get("MAX_REQUEST_BODY_BYTES", str(15 * 1024 * 1024)))

CONTENT_SECURITY_POLICY = (
    "default-src 'self'; "
    "script-src 'self' https://accounts.google.com https://challenges.cloudflare.com; "
    "script-src-elem 'self' https://accounts.google.com https://challenges.cloudflare.com; "
    "script-src-attr 'unsafe-inline'; "
    "style-src 'self' https://accounts.google.com; "
    "style-src-elem 'self' https://accounts.google.com; "
    "style-src-attr 'unsafe-inline'; "
    "font-src 'self' data:; "
    "img-src 'self' data: blob: https:; "
    "connect-src 'self' https://accounts.google.com https://oauth2.googleapis.com https://challenges.cloudflare.com; "
    "frame-src 'self' blob: https://accounts.google.com https://challenges.cloudflare.com; "
    "frame-ancestors 'none'; "
    "object-src 'none'; "
    "base-uri 'self'; "
    "form-action 'self'"
)


def get_embed_frame_ancestors() -> str:
    """
    Returns the explicit CSP frame-ancestors allowlist for read-only /embed/* widget routes.
    Never allows wildcard `*`; defaults to same-origin + NAMI Eastside partner domains.
    """
    origins = ["'self'", "https://nami-eastside.org", "https://www.nami-eastside.org"]
    raw_extra = (os.environ.get("EMBED_ALLOWED_FRAME_ANCESTORS") or "").strip()
    if raw_extra:
        for item in raw_extra.split(","):
            cand = item.strip().rstrip("/")
            if cand and cand != "*" and (cand.startswith("https://") or cand.startswith("http://localhost") or cand.startswith("http://127.0.0.1")):
                if cand not in origins:
                    origins.append(cand)
    return " ".join(origins)


def build_embed_csp() -> str:
    """Builds CSP for read-only /embed/* pages with explicit partner frame-ancestors."""
    return CONTENT_SECURITY_POLICY.replace(
        "frame-ancestors 'none'",
        f"frame-ancestors {get_embed_frame_ancestors()}",
    )


def get_allowed_cors_origins(host_header: str = "") -> set:
    """Returns the set of explicitly trusted origins for CORS (never wildcard `*`)."""
    allowed = {
        "https://gooddeeds.space",
        "https://www.gooddeeds.space",
    }
    raw_custom = (os.environ.get("CORS_ALLOWED_ORIGINS") or "").strip()
    if raw_custom:
        for item in raw_custom.split(","):
            cand = item.strip().rstrip("/")
            if cand and cand != "*":
                allowed.add(cand)

    for env_key in ("PUBLIC_BASE_URL", "RENDER_EXTERNAL_URL"):
        raw_url = (os.environ.get(env_key) or "").strip()
        if raw_url:
            parsed = urlparse(raw_url)
            if parsed.scheme and parsed.netloc:
                allowed.add(f"{parsed.scheme}://{parsed.netloc}")

    host_clean = (host_header or "").strip()
    host_only = host_clean.split(":")[0].lower()
    if host_only in ("localhost", "127.0.0.1"):
        allowed.add("http://localhost")
        allowed.add("http://127.0.0.1")
        allowed.add(f"http://localhost:{PORT}")
        allowed.add(f"http://127.0.0.1:{PORT}")
        if ":" in host_clean:
            allowed.add(f"http://{host_clean.lower()}")
    return allowed


class GoodDeedsServerHandler(BaseHTTPRequestHandler):
    """
    HTTP Request Handler for GoodDeeds.space.
    
    Handles security & origin-restricted CORS headers, routes API requests to handlers.py,
    and serves static frontend files.
    """

    def send_security_headers(self, allow_embed: bool = False):
        """Sends baseline HTTP security headers (CSP, HSTS, X-Content-Type-Options, X-Frame-Options)."""
        if allow_embed:
            self.send_header("Content-Security-Policy", build_embed_csp())
        else:
            self.send_header("Content-Security-Policy", CONTENT_SECURITY_POLICY)
            self.send_header("X-Frame-Options", "DENY")
        self.send_header("Strict-Transport-Security", "max-age=31536000; includeSubDomains")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "strict-origin-when-cross-origin")

    def _matched_cors_origin(self) -> str:
        """Returns the validated request Origin if it belongs to our own allowed origins, else ''."""
        req_headers = getattr(self, "headers", None) or {}
        req_origin = (req_headers.get("Origin") or req_headers.get("origin") or "").strip().rstrip("/")
        if not req_origin:
            return ""
        host_hdr = (req_headers.get("Host") or req_headers.get("host") or "").strip()
        if req_origin in get_allowed_cors_origins(host_hdr):
            return req_origin
        return ""

    def send_cors_headers(self):
        """Sends origin-restricted CORS headers only for trusted own origins (never `*`)."""
        self.send_header("Vary", "Origin")
        matched_origin = self._matched_cors_origin()
        if matched_origin:
            self.send_header("Access-Control-Allow-Origin", matched_origin)
            self.send_header("Access-Control-Allow-Credentials", "true")
            self.send_header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
            self.send_header("Access-Control-Allow-Headers", "Content-Type, Authorization, X-Requested-With, X-GoodDeeds-Session-Mode")

    def do_OPTIONS(self):
        """Handles preflight OPTIONS requests for CORS, rejecting untrusted cross-origin preflights."""
        req_headers = getattr(self, "headers", None) or {}
        req_origin = (req_headers.get("Origin") or req_headers.get("origin") or "").strip()
        if req_origin and not self._matched_cors_origin():
            self.send_response(403)
            self.send_security_headers()
            self.send_header("Vary", "Origin")
            self.end_headers()
            return
        self.send_response(204)
        self.send_security_headers()
        self.send_cors_headers()
        self.end_headers()

    def handle_request(self, method):
        """
        Routes the request based on the path.
        
        If the path starts with '/api/' or '/auth/', it reads the body and delegates to
        handlers.handle_api_request. Otherwise, it serves static files (GET only).
        """
        if self.path.startswith("/api/") or self.path.startswith("/auth/"):
            raw_cl = (self.headers.get("Content-Length") or "0").strip()
            try:
                content_len = int(raw_cl)
                if content_len < 0:
                    raise ValueError("negative Content-Length")
            except ValueError:
                self.send_response(400)
                self.send_security_headers()
                self.send_cors_headers()
                self.send_header("Content-Type", "application/json")
                self.end_headers()
                self.wfile.write(json.dumps({"success": False, "error": "Invalid Content-Length header."}).encode("utf-8"))
                return
            if content_len > MAX_REQUEST_BODY_BYTES:
                self.send_response(413)
                self.send_security_headers()
                self.send_cors_headers()
                self.send_header("Content-Type", "application/json")
                self.end_headers()
                self.wfile.write(json.dumps({"success": False, "error": "Payload Too Large."}).encode("utf-8"))
                return

            body_bytes = self.rfile.read(content_len) if content_len > 0 else b""
            req_headers = {k: v for k, v in self.headers.items() if k.lower() != "x-gooddeeds-peer-ip"}
            peer_ip = self.client_address[0] if getattr(self, "client_address", None) else "127.0.0.1"
            req_headers["X-GoodDeeds-Peer-IP"] = str(peer_ip)
            try:
                status, headers, resp_body = handle_api_request(method, self.path, req_headers, body_bytes)
            except Exception:
                traceback.print_exc(file=sys.stderr)
                status = 500
                headers = {"Content-Type": "application/json"}
                resp_body = json.dumps({"success": False, "error": "Internal Server Error"})

            self.send_response(status)
            self.send_security_headers()
            self.send_cors_headers()
            self.send_header("Cache-Control", "no-cache, no-store, must-revalidate")
            self.send_header("Pragma", "no-cache")
            self.send_header("Expires", "0")
            for k, v in headers.items():
                if k.lower() not in ("cache-control", "pragma", "expires"):
                    if isinstance(v, (list, tuple)):
                        for item in v:
                            self.send_header(k, item)
                    else:
                        self.send_header(k, v)
            self.end_headers()
            if isinstance(resp_body, str):
                resp_body = resp_body.encode("utf-8")
            self.wfile.write(resp_body)
        else:
            if method != "GET":
                self.send_response(405)
                self.send_security_headers()
                self.end_headers()
                return
            self.serve_static_file()

    def do_HEAD(self):
        """Handles HEAD requests (used by cloud health checks and load balancers)."""
        self.send_response(200)
        self.send_security_headers()
        self.send_cors_headers()
        self.send_header("Content-Type", "text/html")
        self.end_headers()

    def do_GET(self):
        """Handles GET requests."""
        self.handle_request("GET")

    def do_POST(self):
        """Handles POST requests."""
        self.handle_request("POST")

    def do_PUT(self):
        """Handles PUT requests."""
        self.handle_request("PUT")

    def do_DELETE(self):
        """Handles DELETE requests."""
        self.handle_request("DELETE")

    def serve_static_file(self):
        """
        Serves static files from the static/ directory.
        
        Resolves the file path, guesses the MIME type, and writes the file content
        to the response. Defaults to serving index.html for SPA routing support.
        """
        path = self.path.split("?")[0].split("#")[0]
        is_embed_route = path == "/embed" or path.startswith("/embed/")
        is_nami_demo_route = path.rstrip("/") in ("/demo/nami-eastside", "/demo/nami-eastside-embed")

        if path == "/":
            path = "/index.html"
        elif path.rstrip("/") in ("/privacy", "/privacy-policy"):
            path = "/privacy.html"
        elif path.rstrip("/") in ("/terms", "/tos", "/terms-of-service"):
            path = "/terms.html"
        elif is_embed_route:
            path = "/embed.html"
        elif is_nami_demo_route:
            path = "/demo_nami_embed.html"

        real_static = os.path.realpath(STATIC_DIR)
        file_path = os.path.realpath(os.path.join(real_static, path.lstrip("/")))
        try:
            in_static = (os.path.commonpath([real_static, file_path]) == real_static)
        except ValueError:
            in_static = False

        http_status = 200
        if (
            not in_static
            or not os.path.exists(file_path)
            or os.path.isdir(file_path)
            or file_path.endswith(".metadata.json")
        ):
            norm_path = path.rstrip("/") or "/"
            known_spa_exact = {
                "/", "/index.html", "/feed", "/groups", "/volunteers",
                "/volunteer-details", "/volunteer-listing", "/volunteer-profile", "/service-hours", "/messages", "/profile",
                "/edit-profile", "/settings",
                "/signup", "/join", "/register", "/guidelines", "/give-kudos",
                "/send-kudos", "/analytics", "/moderation", "/outbox",
                "/reset-password", "/verify-email", "/unsubscribe", "/create-post",
                "/spotlight", "/code", "/source", "/browse",
            }
            known_spa_prefixes = (
                "/group/", "/user/", "/kudos/", "/post/", "/posts/",
                "/messages/", "/verify-hours/",
            )
            is_known_spa_route = (
                norm_path in known_spa_exact
                or any(norm_path.startswith(pfx) for pfx in known_spa_prefixes)
            )
            is_embed_route = False
            if is_known_spa_route:
                file_path = os.path.join(real_static, "index.html")
                http_status = 200
            else:
                # Unknown non-app path: return a genuine HTTP 404 (no soft-404 200s!)
                base_seg = os.path.basename(norm_path)
                is_asset_or_probe = (
                    "." in base_seg
                    or norm_path.startswith("/.well-known")
                    or "text/html" not in (self.headers.get("Accept") or "").lower()
                )
                if is_asset_or_probe:
                    self.send_response(404)
                    self.send_security_headers()
                    self.send_header("Content-Type", "text/plain; charset=utf-8")
                    self.send_header("Cache-Control", "no-cache, no-store, must-revalidate")
                    self.end_headers()
                    self.wfile.write(b"404 - Not Found")
                    return
                # Browser HTML navigation to unknown page: serve SPA shell with genuine HTTP 404 status
                file_path = os.path.join(real_static, "index.html")
                http_status = 404

        if not os.path.exists(file_path):
            self.send_response(404)
            self.send_security_headers(allow_embed=is_embed_route)
            self.send_header("Content-Type", "text/plain; charset=utf-8")
            self.end_headers()
            self.wfile.write(b"404 - Static File Not Found")
            return

        mime_type, _ = mimetypes.guess_type(file_path)
        if not mime_type:
            if file_path.endswith(".js"):
                mime_type = "application/javascript"
            elif file_path.endswith(".css"):
                mime_type = "text/css"
            elif file_path.endswith(".html"):
                mime_type = "text/html"
            elif file_path.endswith(".woff2"):
                mime_type = "font/woff2"
            elif file_path.endswith(".ico"):
                mime_type = "image/x-icon"
            elif file_path.endswith(".xml"):
                mime_type = "application/xml; charset=utf-8"
            elif file_path.endswith(".json") or file_path.endswith(".webmanifest"):
                mime_type = "application/json; charset=utf-8"
            elif file_path.endswith(".txt"):
                mime_type = "text/plain; charset=utf-8"
            else:
                mime_type = "application/octet-stream"

        try:
            with open(file_path, "rb") as f:
                content = f.read()
            self.send_response(http_status)
            if file_path.endswith(".svg"):
                # Defense-in-depth: sandbox standalone SVG asset loads so no script can ever run
                self.send_header("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'; sandbox")
                self.send_header("X-Content-Type-Options", "nosniff")
                self.send_header("X-Frame-Options", "DENY")
            else:
                self.send_security_headers(allow_embed=is_embed_route)
            self.send_header("Content-Type", mime_type)
            self.send_header("Content-Length", str(len(content)))
            self.send_header("Cache-Control", "no-cache, no-store, must-revalidate")
            self.send_header("Pragma", "no-cache")
            self.send_header("Expires", "0")
            self.send_cors_headers()
            self.end_headers()
            self.wfile.write(content)
        except Exception as e:
            print(f"⚠️ Static file serving error ({self.path}): {e}", file=sys.stderr)
            self.send_response(500)
            self.send_security_headers()
            self.send_header("Content-Type", "text/plain; charset=utf-8")
            self.end_headers()
            self.wfile.write(b"500 Internal Server Error")

def run():
    """
    Initializes the database and starts the HTTP server.
    
    Defaults to binding 127.0.0.1:<PORT> behind Caddy (overridable via HOST env var).
    """
    print("Initializing SQLite database & demo seed data...")
    init_db()
    if (os.environ.get("SEED_SHOWCASE_DATA") or "").strip().lower() in ("1", "true", "yes"):
        try:
            from scripts.seed_demo_showcase import seed_showcase
            seed_showcase()
        except Exception as exc:
            print(f"⚠️ Warning: SEED_SHOWCASE_DATA skipped ({exc})")
    server_address = (HOST, PORT)
    httpd = ThreadingHTTPServer(server_address, GoodDeedsServerHandler)
    print(f"☀️ gooddeeds.space backend server running cleanly on http://{HOST}:{PORT}")
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print("\nShutting down server gracefully...")
        httpd.server_close()

if __name__ == "__main__":
    run()
