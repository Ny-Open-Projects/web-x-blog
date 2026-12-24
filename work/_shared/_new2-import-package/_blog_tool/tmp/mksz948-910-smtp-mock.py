# -*- coding: utf-8 -*-
# Minimal SMTP server mock for lesson 9-10 verification (explicitly a mock, NOT a real mail server).
# Accepts one client at a time, speaks a permissive SMTP subset, logs the whole conversation
# and the full DATA payload so the JavaMailSender session can be verified.
import sys, io, socket, threading

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

PORT = 1025

def handle(conn, addr):
    print("SMTP client connected:", addr, flush=True)
    f = conn.makefile('rwb')

    def send(line):
        f.write((line + "\r\n").encode('utf-8'))
        f.flush()
        print("S>", line, flush=True)

    send("220 mock-smtp ESMTP ready (mksz948-10 mock)")
    in_data = False
    data_lines = []
    while True:
        raw = f.readline()
        if not raw:
            break
        line = raw.decode('utf-8', errors='replace').rstrip('\r\n')
        if in_data:
            if line == '.':
                print("--- DATA payload ---", flush=True)
                for dl in data_lines:
                    print("D>", dl, flush=True)
                print("--- end of DATA ---", flush=True)
                in_data = False
                data_lines = []
                send("250 OK queued as mock001")
            else:
                data_lines.append(line)
            continue
        print("C>", line, flush=True)
        cmd = line.split(' ')[0].upper() if line else ''
        if cmd == 'EHLO':
            send("250-mock-smtp greets you")
            send("250 OK")
        elif cmd == 'HELO':
            send("250 OK")
        elif cmd == 'MAIL':
            send("250 OK")
        elif cmd == 'RCPT':
            send("250 OK")
        elif cmd == 'DATA':
            send("354 End data with <CR><LF>.<CR><LF>")
            in_data = True
        elif cmd == 'QUIT':
            send("221 Bye")
            break
        elif cmd == 'NOOP':
            send("250 OK")
        elif cmd == 'RSET':
            send("250 OK")
        else:
            send("250 OK")
    conn.close()
    print("SMTP client disconnected:", addr, flush=True)

if __name__ == '__main__':
    print("mock SMTP server on port", PORT, flush=True)
    srv = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    srv.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
    srv.bind(('0.0.0.0', PORT))
    srv.listen(5)
    while True:
        conn, addr = srv.accept()
        threading.Thread(target=handle, args=(conn, addr), daemon=True).start()
