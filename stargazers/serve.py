"""Gelistirme sunucusu.

`python -m http.server` ES modullerini onbellekliyor ve kaynak degistiginde
tarayici eski surumu kullanmaya devam ediyor. Bu surum her yanita no-cache
basligi ekler.

Kullanim:  python serve.py [port]
"""
import sys
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer


class NoCacheHandler(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0')
        self.send_header('Pragma', 'no-cache')
        self.send_header('Expires', '0')
        super().end_headers()

    def log_message(self, fmt, *args):
        pass   # istek gunlugunu sustur


if __name__ == '__main__':
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8742
    handler = partial(NoCacheHandler, directory='.')
    print(f'http://localhost:{port}/  (Ctrl+C ile durdur)')
    ThreadingHTTPServer(('127.0.0.1', port), handler).serve_forever()
