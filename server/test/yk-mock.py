#!/usr/bin/env python3
# Имитация API ЮKassa для проверки оплаты без настоящих ключей (только 127.0.0.1).
#   POST /v3/payments          — создать платёж (как ЮKassa: id, status=pending, confirmation_url)
#   GET  /v3/payments/<id>     — платёж
#   POST /mock/<id>/<status>   — поменять статус: succeeded | canceled (для проверки)
import json, uuid, sys, os
from http.server import BaseHTTPRequestHandler, HTTPServer
P, KEYS = {}, {}
class H(BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def send(self, code, obj):
        b = json.dumps(obj).encode(); self.send_response(code); self.send_header('Content-Type', 'application/json'); self.send_header('Content-Length', str(len(b))); self.end_headers(); self.wfile.write(b)
    def do_POST(self):
        body = json.loads(self.rfile.read(int(self.headers.get('Content-Length') or 0)) or b'{}')
        if self.path == '/v3/payments':
            if not self.headers.get('Authorization', '').startswith('Basic '): return self.send(401, {'code': 'invalid_credentials'})
            k = self.headers.get('Idempotence-Key')
            if k in KEYS: return self.send(200, P[KEYS[k]])
            pid = str(uuid.uuid4()); KEYS[k] = pid
            P[pid] = {'id': pid, 'status': 'pending', 'paid': False, 'amount': body['amount'], 'metadata': body.get('metadata', {}), 'receipt_sent': 'receipt' in body,
                      # MOCK_RETURN=1 — «страница оплаты» сразу возвращает на сайт (для проверки в браузере)
                      'confirmation': {'type': 'redirect', 'confirmation_url': body['confirmation']['return_url'] if os.environ.get('MOCK_RETURN') else 'https://yoomoney.ru/checkout/payments/v2/contract?orderId=' + pid}}
            return self.send(200, P[pid])
        if self.path.startswith('/mock/'):
            _, _, pid, st = self.path.split('/')
            P[pid]['status'] = st; P[pid]['paid'] = st == 'succeeded'
            return self.send(200, P[pid])
        self.send(404, {})
    def do_GET(self):
        pid = self.path.rsplit('/', 1)[-1]
        if self.path.startswith('/v3/payments/') and pid in P: return self.send(200, P[pid])
        self.send(404, {'code': 'not_found'})
HTTPServer(('127.0.0.1', int(sys.argv[1]) if len(sys.argv) > 1 else 8099), H).serve_forever()
