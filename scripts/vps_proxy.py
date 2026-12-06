#!/usr/bin/env python3
"""Minimal HTTP CONNECT stdio tunnel for SSH ProxyCommand."""
import os
import select
import socket
import sys


def main():
    if len(sys.argv) < 3:
        sys.stderr.write("Usage: vps_proxy.py <target_host> <target_port>\n")
        sys.exit(2)

    target_host = sys.argv[1]
    target_port = sys.argv[2]
    proxy_host = os.environ.get("VPS_PROXY_HOST", "127.0.0.1").strip()
    proxy_port_str = os.environ.get("VPS_PROXY_PORT", "").strip()
    if not proxy_port_str:
        sys.stderr.write("VPS_PROXY_PORT is not set\n")
        sys.exit(2)

    target = f"{target_host}:{target_port}"
    sock = socket.create_connection((proxy_host, int(proxy_port_str)), 10)
    req = f"CONNECT {target} HTTP/1.1\r\nHost: {target}\r\n\r\n".encode("ascii")
    sock.sendall(req)

    resp = b""
    while b"\r\n\r\n" not in resp:
        chunk = sock.recv(1)
        if not chunk:
            sys.exit(1)
        resp += chunk
    status_line = resp.split(b"\r\n", 1)[0]
    if b" 200" not in status_line:
        sys.stderr.write(f"CONNECT failed: {resp!r}\n")
        sys.exit(1)

    while True:
        rd, _, _ = select.select([sock, 0], [], [])
        if sock in rd:
            data = sock.recv(65536)
            if not data:
                break
            sys.stdout.buffer.write(data)
            sys.stdout.buffer.flush()
        if 0 in rd:
            data = os.read(0, 65536)
            if not data:
                sock.shutdown(socket.SHUT_WR)
                break
            sock.sendall(data)


if __name__ == "__main__":
    main()
