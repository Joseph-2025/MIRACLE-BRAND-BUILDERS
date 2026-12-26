"""Serve the studio website and accept project inquiries with Python's standard library."""

import argparse
from contextlib import closing
from dataclasses import dataclass
from datetime import datetime, timezone
from email.message import EmailMessage
from functools import partial
from html import escape
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path, PurePosixPath
import re
import smtplib
import sqlite3
import ssl
from threading import Thread
from time import sleep, time
from urllib.parse import parse_qs, quote, unquote, urlsplit
from uuid import UUID

ROOT = Path(__file__).resolve().parent
INQUIRY_PATH = "/api/inquiries"
INBOX_PATH = "/studio-inbox"
MAX_REQUEST_SIZE = 16_384
FIELDS = {
    "name": (1, 120),
    "email": (3, 254),
    "service": (1, 120),
    "package": (0, 120),
    "timeline": (0, 120),
    "details": (1, 4_000),
}
EMAIL = re.compile(r"[^@\s]+@[^@\s]+\.[^@\s]+")
STATIC_FILES = {
    "index.html", "about.html", "contact.html", "portfolio.html", "services.html", "consultation.html",
    "style.css", "studio.js",
}
IMAGE_EXTENSIONS = {".webp", ".jpg", ".jpeg", ".png", ".svg", ".avif", ".gif"}
INBOX_COLUMNS = {
    "kind": "TEXT NOT NULL DEFAULT 'inquiry'",
    "alert_state": "TEXT NOT NULL DEFAULT 'off'",
    "alert_attempts": "INTEGER NOT NULL DEFAULT 0",
    "alert_due": "INTEGER NOT NULL DEFAULT 0",
}


def inquiry_reference(submission_id):
    return "FS-" + submission_id[:12].upper()


class StudioHandler(SimpleHTTPRequestHandler):
    inquiry_db = ROOT / ".formshift-data" / "inquiries.sqlite3"
    show_owner_inbox = False
    alerts_enabled = False

    @property
    def route(self):
        return urlsplit(self.path).path

    def send_json(self, status, data):
        content = json.dumps(data, ensure_ascii=False).encode("utf-8")
        self.send_content(status, "application/json", content)

    def send_content(self, status, content_type, content):
        self.send_response(status)
        self.send_header("Content-Type", content_type + "; charset=utf-8")
        self.send_header("Content-Length", str(len(content)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(content)

    def send_head(self):
        if self.route == INQUIRY_PATH:
            self.send_json(200, {"acceptsInquiries": True})
            return None
        if self.route == INBOX_PATH and self.show_owner_inbox:
            self.send_inbox()
            return None
        path = unquote(self.route).lstrip("/")
        asset = PurePosixPath(path)
        valid_asset = (
            asset.parts[:1] == ("assets",)
            and ".." not in asset.parts
            and asset.suffix.lower() in IMAGE_EXTENSIONS
        )
        if not (path == "" or path in STATIC_FILES or valid_asset):
            self.send_error(404)
            return None
        return super().send_head()

    def do_POST(self):
        if self.route != INQUIRY_PATH:
            self.send_error(405)
            return
        if self.headers.get("Sec-Fetch-Site") == "cross-site":
            self.send_json(403, {"message": "Please submit from the studio website."})
            return
        if self.headers.get_content_type() != "application/json":
            self.send_json(415, {"message": "Please submit using the inquiry form."})
            return
        length = self.headers.get("Content-Length", "")
        if not length.isdecimal() or len(length) > 5 or not 0 < int(length) <= MAX_REQUEST_SIZE:
            self.send_json(413, {"message": "Please shorten your inquiry and try again."})
            return

        try:
            payload = json.loads(self.rfile.read(int(length)))
            values, submission_id, kind = self.validate_inquiry(payload)
        except ValueError as error:
            message = (
                "The inquiry format is invalid. Please refresh the page and try again."
                if isinstance(error, (UnicodeDecodeError, json.JSONDecodeError))
                else str(error)
            )
            self.send_json(400, {"message": message})
            return

        reference = inquiry_reference(submission_id)
        alert_state = "pending" if self.alerts_enabled else "off"
        try:
            with closing(self.open_inbox()) as connection, connection:
                existing = connection.execute(
                    """INSERT INTO inquiries
                        (submission_id, received, name, email, service, package, timeline, details, kind, alert_state)
                       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(submission_id) DO NOTHING RETURNING id""",
                    (submission_id, datetime.now(timezone.utc).isoformat(timespec="seconds"),
                     *values.values(), kind, alert_state),
                ).fetchone()
        except (OSError, sqlite3.Error):
            self.log_error("Unable to save an inquiry")
            self.send_json(503, {"message": "The studio inbox is temporarily unavailable. Please try again or email the studio."})
            return
        self.send_json(201 if existing else 200, {"reference": reference})

    @staticmethod
    def validate_inquiry(payload):
        if not isinstance(payload, dict):
            raise ValueError("Please complete the inquiry form.")
        fields = {}
        for name, (minimum, maximum) in FIELDS.items():
            supplied = payload.get(name, "")
            if not isinstance(supplied, str):
                raise ValueError("Please enter text in each inquiry field.")
            value = supplied.strip()
            if not minimum <= len(value) <= maximum:
                raise ValueError(f"Please check the {name} field and try again.")
            try:
                value.encode("utf-8")
            except UnicodeEncodeError:
                raise ValueError(f"Please check the {name} field and try again.") from None
            fields[name] = value
        if not EMAIL.fullmatch(fields["email"]):
            raise ValueError("Enter a valid email address.")
        kind = payload.get("kind", "inquiry")
        if kind not in ("inquiry", "consultation"):
            raise ValueError("Please start from the inquiry or consultation form.")
        if kind == "consultation" and not fields["timeline"]:
            raise ValueError("Please include the days, times and time zone that work for you.")
        try:
            submission_id = UUID(payload.get("submissionId", "")).hex
        except (ValueError, TypeError, AttributeError):
            raise ValueError("Please refresh the page and try again.") from None
        return fields, submission_id, kind

    @classmethod
    def open_inbox(cls):
        cls.inquiry_db.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
        connection = sqlite3.connect(cls.inquiry_db, timeout=10)
        try:
            connection.row_factory = sqlite3.Row
            connection.execute(
                """CREATE TABLE IF NOT EXISTS inquiries (
                    id INTEGER PRIMARY KEY, submission_id TEXT NOT NULL UNIQUE, received TEXT NOT NULL,
                    name TEXT NOT NULL, email TEXT NOT NULL, service TEXT NOT NULL,
                    package TEXT NOT NULL, timeline TEXT NOT NULL, details TEXT NOT NULL,
                    kind TEXT NOT NULL DEFAULT 'inquiry', alert_state TEXT NOT NULL DEFAULT 'off',
                    alert_attempts INTEGER NOT NULL DEFAULT 0, alert_due INTEGER NOT NULL DEFAULT 0
                )"""
            )
            columns = {column["name"] for column in connection.execute("PRAGMA table_info(inquiries)")}
            if INBOX_COLUMNS.keys() - columns:
                with connection:
                    connection.execute("BEGIN IMMEDIATE")
                    columns = {column["name"] for column in connection.execute("PRAGMA table_info(inquiries)")}
                    for name, definition in INBOX_COLUMNS.items():
                        if name not in columns:
                            connection.execute(f"ALTER TABLE inquiries ADD COLUMN {name} {definition}")
        except sqlite3.Error:
            connection.close()
            raise
        return connection

    def send_inbox(self):
        raw_before = parse_qs(urlsplit(self.path).query).get("before", ["0"])[0]
        before = int(raw_before) if raw_before.isdecimal() and len(raw_before) < 19 else 0
        with closing(self.open_inbox()) as connection:
            rows = connection.execute(
                "SELECT * FROM inquiries WHERE (? = 0 OR id < ?) ORDER BY id DESC LIMIT 51",
                (before, before),
            ).fetchall()
        cards = []
        for row in rows[:50]:
            ref = inquiry_reference(row["submission_id"])
            package = f"<p>Package · {escape(row['package'])}</p>" if row["package"] else ""
            kind = "Consultation request" if row["kind"] == "consultation" else "Project inquiry"
            timing = "Requested availability" if row["kind"] == "consultation" else "Preferred timeline"
            alert = {
                "pending": "<p>Email alert queued</p>",
                "sending": "<p>Email alert queued</p>",
                "sent": "<p>Email alert sent</p>",
                "failed": "<p>Email alert delivery failed</p>",
            }.get(row["alert_state"], "")
            cards.append(
                f'<article class="inbox-entry"><h2>{escape(row["service"])}</h2>'
                f'<p>{kind} · {ref} · {escape(row["received"][:10])} UTC</p>'
                f'<p>{escape(row["name"])} · <a href="mailto:{quote(row["email"], safe="@")}">{escape(row["email"])}</a></p>'
                f'{package}<p>{timing} · {escape(row["timeline"] or "Flexible")}</p>'
                f'<p class="inbox-brief">{escape(row["details"])}</p>{alert}</article>'
            )
        entries = "".join(cards) or "<p>New inquiries will appear here.</p>"
        pagination = f'<a class="portfolio-link" href="?before={rows[49]["id"]}">Older inquiries</a>' if len(rows) > 50 else ""
        newest = '<a class="portfolio-link" href="/studio-inbox">Newest inquiries</a>' if before else ""
        alert_status = "Email alerts are enabled." if self.alerts_enabled else "Connect a mail service to enable email alerts."
        content = f"""<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <meta name="robots" content="noindex">
  <title>Inquiry Inbox | Formshift Studio</title>
  <link rel="stylesheet" href="/style.css">
</head>
<body>
<header class="header"><div class="wrap inbox-header"><a class="logo" href="/">FORMSHIFT<span class="dot">.</span></a></div></header>
<main class="section wrap">
  <p class="eyebrow section-label">Studio workspace</p>
  <h1 class="page-title">Inquiry inbox<span class="accent">.</span></h1>
  <p>{alert_status}</p>
  <div class="inbox-entries">{entries}</div>
  {newest} {pagination}
</main>
</body>
</html>"""
        self.send_content(200, "text/html", content.encode("utf-8"))


@dataclass(frozen=True)
class AlertSettings:
    host: str
    port: int
    sender: str
    recipient: str
    username: str
    password: str

    @classmethod
    def from_environment(cls):
        host = os.getenv("FORMSHIFT_SMTP_HOST", "").strip()
        sender = os.getenv("FORMSHIFT_SMTP_FROM", "").strip()
        recipient = os.getenv("FORMSHIFT_ALERT_TO", "Josephdonkoh100@gmail.com").strip()
        username = os.getenv("FORMSHIFT_SMTP_USERNAME", "")
        password = os.getenv("FORMSHIFT_SMTP_PASSWORD", "")
        if not host or not EMAIL.fullmatch(sender) or not EMAIL.fullmatch(recipient):
            return None
        if bool(username) != bool(password):
            return None
        try:
            port = int(os.getenv("FORMSHIFT_SMTP_PORT", "587"))
        except ValueError:
            return None
        return cls(host, port, sender, recipient, username, password) if 0 < port <= 65535 else None

    def send(self, inquiry):
        ref = inquiry_reference(inquiry["submission_id"])
        kind = "consultation request" if inquiry["kind"] == "consultation" else "project inquiry"
        message = EmailMessage()
        message["From"] = self.sender
        message["To"] = self.recipient
        message["Subject"] = f"Formshift Studio: new {kind} {ref}"
        message["Message-ID"] = f"<formshift-{inquiry['submission_id']}@{self.sender.rsplit('@', 1)[1]}>"
        message.set_content(f"A new {kind} has arrived. Open the Formshift Studio inquiry inbox to review {ref}.")
        context = ssl.create_default_context()
        transport = (
            smtplib.SMTP_SSL(self.host, self.port, timeout=10, context=context)
            if self.port == 465
            else smtplib.SMTP(self.host, self.port, timeout=10)
        )
        with transport as smtp:
            if self.port != 465:
                smtp.starttls(context=context)
            if self.username:
                smtp.login(self.username, self.password)
            smtp.send_message(message)


def deliver_next_alert(handler_type, settings):
    now = int(time())
    with closing(handler_type.open_inbox()) as connection, connection:
        connection.execute(
            "UPDATE inquiries SET alert_state='failed' WHERE alert_state='sending' AND alert_due<=? AND alert_attempts>=3",
            (now,),
        )
        inquiry = connection.execute(
            """UPDATE inquiries SET alert_state='sending', alert_due=?, alert_attempts=alert_attempts+1
               WHERE id=(SELECT id FROM inquiries
                         WHERE alert_state IN ('pending', 'sending') AND alert_due<=? AND alert_attempts<3
                         ORDER BY id LIMIT 1)
               RETURNING id, submission_id, kind, alert_attempts""",
            (now + 120, now),
        ).fetchone()
    if inquiry is None:
        return False
    try:
        settings.send(inquiry)
        state, due = "sent", 0
    except (OSError, smtplib.SMTPException, ValueError):
        state = "pending" if inquiry["alert_attempts"] < 3 else "failed"
        due = int(time()) + 60 * inquiry["alert_attempts"]
    with closing(handler_type.open_inbox()) as connection, connection:
        connection.execute(
            "UPDATE inquiries SET alert_state=?, alert_due=? WHERE id=? AND alert_attempts=?",
            (state, due, inquiry["id"], inquiry["alert_attempts"]),
        )
    return True


def start_alert_worker(handler_type):
    settings = AlertSettings.from_environment()
    if settings is None:
        return
    handler_type.alerts_enabled = True

    def poll_inbox():
        while True:
            try:
                if deliver_next_alert(handler_type, settings):
                    continue
            except (OSError, sqlite3.Error):
                print("Formshift email alerts will retry when the inbox is available.", flush=True)
            sleep(10)

    Thread(target=poll_inbox, daemon=True, name="formshift-alerts").start()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, default=3000)
    parser.add_argument("--local-inbox", action="store_true", help="Enable the inbox on this computer.")
    options = parser.parse_args()
    StudioHandler.show_owner_inbox = options.local_inbox
    start_alert_worker(StudioHandler)
    handler = partial(StudioHandler, directory=str(ROOT))
    with ThreadingHTTPServer(("127.0.0.1", options.port), handler) as server:
        print(f"Formshift Studio is running at http://localhost:{options.port}/", flush=True)
        server.serve_forever()
