# Formshift Studio

The Formshift Studio website, with the home, portfolio, services, about, contact, and consultation pages.

- [studio/](studio/) contains the editable HTML, CSS, JavaScript, and artwork, plus the Python inquiry server. See the [studio guide](studio/README.md) for local setup, the inbox, and editing instructions.
- [dist/](dist/) contains the static version published on ChatGPT Sites. Its contact and consultation forms open email drafts. The [hosting manifest](.openai/hosting.json) points Sites to this directory.

To preview the editable version with the inquiry inbox, run `python3 studio/formshift_server.py --local-inbox` from the repository root, then visit [localhost:3000](http://localhost:3000). Both versions include the three-image galleries for all four Concept Studies.

Keep the inquiry database and SMTP settings outside version control.
