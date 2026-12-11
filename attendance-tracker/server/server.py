import http.server
import json
import os
import platform
import subprocess

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PUBLIC_DIR = os.path.join(BASE_DIR, "public")

bin_name = "attendance_core.exe" if platform.system() == "Windows" else "attendance_core"
C_BINARY = os.path.join(BASE_DIR, "core", bin_name)


class AttendanceHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=PUBLIC_DIR, **kwargs)

    def do_POST(self):
        if self.path != "/api/calculate":
            self.send_error(404, "Endpoint not found")
            return

        if not os.path.exists(C_BINARY):
            self.send_json(500, {"error": f"C binary not found at {C_BINARY}. Compile core/*.c first!"})
            return

        content_length = int(self.headers.get("Content-Length", 0))
        body = self.rfile.read(content_length)

        try:
            data = json.loads(body)
            args = [
                C_BINARY,
                "--json",
                str(data.get("name", "Subject")),
                str(int(data["credits"])),
                str(int(data["attended"])),
                str(int(data["held"])),
                str(int(data["remaining_weeks"])),
                str(float(data["target_pct"])),
            ]
            proc = subprocess.run(args, capture_output=True, text=True, check=True)
            result = json.loads(proc.stdout)
            self.send_json(200, result)
        except Exception as e:
            self.send_json(400, {"error": str(e)})

    def send_json(self, status, payload):
        encoded = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(encoded)))
        self.end_headers()
        self.wfile.write(encoded)


if __name__ == "__main__":
    PORT = 8000
    print(f"Serving at http://localhost:{PORT}")
    http.server.HTTPServer(("localhost", PORT), AttendanceHandler).serve_forever()