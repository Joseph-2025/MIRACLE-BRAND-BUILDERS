# Formshift Studio website

Open `index.html` in your browser for the static website. On a static host or in a direct file preview, the inquiry form opens an email draft.

To run direct submissions on your computer, open a terminal in this folder and run:

```sh
python3 formshift_server.py --local-inbox
```

Open `http://localhost:3000/` for the site and `http://localhost:3000/studio-inbox` for the inbox. The server binds to this computer only. Submitted inquiries are stored in `.formshift-data/inquiries.sqlite3`. Treat this directory as private and back it up separately from the website.

The Codex Cloud preview uses its authenticated preview link for the inbox. For public hosting, deploy the inquiry endpoint over HTTPS and put any owner inbox behind authentication.

Edit `services.html` to update package prices and individual service descriptions. The payment button in `contact.html` takes clients to PayPal to enter an approved amount.

## Consultations

Edit `consultation.html` to change the consultation page. A consultation request is saved in the same inbox as project inquiries. Reply to the client to confirm the time and send the call details.

## Email alerts

With an SMTP mail service connected, new inquiries and consultation requests queue an email alert. The alert contains the request type and reference. Client details stay in the inbox.

Set `FORMSHIFT_SMTP_HOST` and `FORMSHIFT_SMTP_FROM` in your server environment. Set `FORMSHIFT_SMTP_PORT` if the provider uses a port other than 587. The server uses STARTTLS, or implicit TLS on port 465. If the provider requires authentication, set `FORMSHIFT_SMTP_USERNAME` and add `FORMSHIFT_SMTP_PASSWORD` through the hosting provider’s secret settings. `FORMSHIFT_ALERT_TO` defaults to the studio email. Restart the server after configuring the mail service.

The inbox displays alert delivery status. Submissions are saved even when the mail service is unavailable.
