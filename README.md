# booky

Booky is a static GitHub Pages app for browsing a Calibre library with a modern, card-based UI.

## Features

- Browse books by author, genre/tag, language, and publication year.
- Full-text search across title, author, tags, series, and publisher.
- Book detail modal showing common Calibre metadata (series, rating, ISBN, formats, etc.).
- EPUB download link on each book detail page.
- Works as a static site (`index.html`, `styles.css`, `app.js`) and can be hosted on GitHub Pages.

## Use with Google Drive + Calibre

1. In Calibre, export your library metadata to JSON (or use an equivalent plugin/export process).
2. Ensure each book item includes an EPUB download URL (`epubUrl`) and metadata fields.
3. Upload the JSON file and EPUB files to a public Google Drive folder.
4. Copy a direct URL to your JSON file and load it using the **Calibre metadata JSON URL** form in the app.

## GitHub Pages deployment

This repository includes a GitHub Actions workflow that publishes the static app with GitHub Pages.

1. Open **Settings → Pages** in the GitHub repository.
2. Set **Build and deployment → Source** to **GitHub Actions**.
3. Optionally open **Settings → Secrets and variables → Actions → Variables** and add:
   - `BOOKY_METADATA_URL`: the public/direct URL to your Calibre metadata JSON file.
4. Push to `main` or run **Deploy to GitHub Pages** manually from the Actions tab.

The workflow exposes `BOOKY_METADATA_URL` as a deployment environment variable and writes it to `config.json`,
so the app loads it automatically. When the variable is not set, the app uses `sample-library.json`.

### Expected JSON shape

```json
{
  "books": [
    {
      "title": "Book title",
      "authors": ["Author Name"],
      "tags": ["Genre"],
      "publisher": "Publisher",
      "language": "en",
      "pubdate": "2020-01-01",
      "rating": 4,
      "isbn": "1234567890",
      "formats": ["EPUB"],
      "comments": "Description",
      "coverUrl": "https://...",
      "epubUrl": "https://.../book.epub"
    }
  ]
}
```

A sample file is provided at `/sample-library.json`.
