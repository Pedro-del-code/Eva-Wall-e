#!/usr/bin/env python3
"""Servidor local simples (módulos ES não funcionam abrindo o index.html por file://)."""
import http.server, socketserver, webbrowser
PORTA = 8000
with socketserver.TCPServer(("", PORTA), http.server.SimpleHTTPRequestHandler) as s:
    print(f"Abra http://localhost:{PORTA}  (Ctrl+C para sair)")
    webbrowser.open(f"http://localhost:{PORTA}")
    s.serve_forever()
