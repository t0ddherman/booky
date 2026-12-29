const state = {
  books: [],
  filtered: [],
};

const sourceForm = document.getElementById("source-form");
const metadataUrlInput = document.getElementById("metadata-url");
const searchInput = document.getElementById("search-input");
const authorFilter = document.getElementById("author-filter");
const genreFilter = document.getElementById("genre-filter");
const languageFilter = document.getElementById("language-filter");
const yearFilter = document.getElementById("year-filter");
const clearFiltersButton = document.getElementById("clear-filters");
const statusNode = document.getElementById("status");
const resultCount = document.getElementById("result-count");
const bookGrid = document.getElementById("book-grid");
const detailDialog = document.getElementById("book-detail");
const detailContent = document.getElementById("book-detail-content");

const SAMPLE_CONFIG_URL = "./sample-library.json";

init();

function init() {
  sourceForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const metadataUrl = metadataUrlInput.value.trim();

    if (!metadataUrl) {
      setStatus("Provide a metadata URL.", true);
      return;
    }

    await loadLibrary(metadataUrl);
  });

  [searchInput, authorFilter, genreFilter, languageFilter, yearFilter].forEach((el) => {
    el.addEventListener("input", applyFilters);
    el.addEventListener("change", applyFilters);
  });

  clearFiltersButton.addEventListener("click", () => {
    searchInput.value = "";
    authorFilter.value = "";
    genreFilter.value = "";
    languageFilter.value = "";
    yearFilter.value = "";
    applyFilters();
  });

  bootLibrary();
}

async function bootLibrary() {
  let metadataUrl = "";

  try {
    const response = await fetch("./config.json", { cache: "no-store" });
    if (response.ok) {
      const config = await response.json();
      metadataUrl = config.metadataUrl || "";
    }
  } catch {
    // A missing config is normal for a local/static development server.
  }

  if (metadataUrl) {
    metadataUrlInput.value = metadataUrl;
    await loadLibrary(metadataUrl);
  } else {
    await loadLibrary(SAMPLE_CONFIG_URL);
  }
}

async function loadLibrary(url) {
  setStatus("Loading Calibre library…");
  try {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Metadata fetch failed (${response.status})`);
    }

    const payload = await response.json();
    const books = normalizeBooks(payload);

    if (!books.length) {
      throw new Error("No book records were found in this metadata payload.");
    }

    state.books = books;
    populateFilterOptions(books);
    applyFilters();
    setStatus(`Loaded ${books.length} books.`);
  } catch (error) {
    state.books = [];
    state.filtered = [];
    renderBooks();
    setStatus(error.message, true);
  }
}

function normalizeBooks(payload) {
  const records = Array.isArray(payload) ? payload : payload.books;
  if (!Array.isArray(records)) {
    return [];
  }

  return records
    .map((rawBook, index) => {
      const title = rawBook.title || "Untitled";
      const authors = arrayify(rawBook.authors || rawBook.author_sort || rawBook.author);
      const tags = arrayify(rawBook.tags || rawBook.subjects || rawBook.genre);
      const year = extractYear(rawBook.pubdate || rawBook.published || rawBook.timestamp);

      const epub =
        rawBook.epubUrl ||
        rawBook.downloadUrl ||
        rawBook.epub_url ||
        rawBook.fileUrl ||
        rawBook.file_url ||
        rawBook.driveDownloadUrl ||
        "";

      const cover =
        rawBook.coverUrl ||
        rawBook.cover_url ||
        rawBook.thumbnail ||
        rawBook.thumbnailUrl ||
        "";

      return {
        id: rawBook.id || `book-${index + 1}`,
        title,
        authors,
        tags,
        series: rawBook.series || "",
        seriesIndex: rawBook.series_index || rawBook.seriesIndex || "",
        publisher: rawBook.publisher || "",
        language: rawBook.language || rawBook.languages?.[0] || "",
        rating: rawBook.rating ?? "",
        isbn: rawBook.isbn || rawBook.identifiers?.isbn || "",
        pubdate: rawBook.pubdate || rawBook.published || "",
        year,
        comments: rawBook.comments || rawBook.description || "",
        formats: arrayify(rawBook.formats),
        cover,
        epub,
        raw: rawBook,
      };
    })
    .sort((a, b) => a.title.localeCompare(b.title));
}

function arrayify(value) {
  if (Array.isArray(value)) {
    return value.map((v) => `${v}`.trim()).filter(Boolean);
  }

  if (typeof value === "string") {
    return value
      .split(/[,&;/]/)
      .map((v) => v.trim())
      .filter(Boolean);
  }

  return [];
}

function extractYear(rawDate) {
  if (!rawDate) {
    return "";
  }

  const text = `${rawDate}`;
  const yearMatch = text.match(/(19|20)\d{2}/);
  return yearMatch ? yearMatch[0] : "";
}

function populateFilterOptions(books) {
  populateSelect(authorFilter, unique(books.flatMap((book) => book.authors)), "All authors");
  populateSelect(genreFilter, unique(books.flatMap((book) => book.tags)), "All genres");
  populateSelect(
    languageFilter,
    unique(books.map((book) => book.language).filter(Boolean)),
    "All languages",
  );
  populateSelect(
    yearFilter,
    unique(books.map((book) => book.year).filter(Boolean)).sort((a, b) => Number(b) - Number(a)),
    "All years",
  );
}

function populateSelect(select, values, placeholder) {
  const current = select.value;
  select.innerHTML = "";

  const placeholderOption = document.createElement("option");
  placeholderOption.value = "";
  placeholderOption.textContent = placeholder;
  select.append(placeholderOption);

  values.forEach((value) => {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = value;
    select.append(option);
  });

  if (values.includes(current)) {
    select.value = current;
  }
}

function unique(list) {
  return [...new Set(list)].sort((a, b) => a.localeCompare(b));
}

function applyFilters() {
  const query = searchInput.value.trim().toLowerCase();
  const selectedAuthor = authorFilter.value;
  const selectedGenre = genreFilter.value;
  const selectedLanguage = languageFilter.value;
  const selectedYear = yearFilter.value;

  state.filtered = state.books.filter((book) => {
    const haystack = [book.title, ...book.authors, ...book.tags, book.publisher, book.series]
      .join(" ")
      .toLowerCase();

    const matchesQuery = !query || haystack.includes(query);
    const matchesAuthor = !selectedAuthor || book.authors.includes(selectedAuthor);
    const matchesGenre = !selectedGenre || book.tags.includes(selectedGenre);
    const matchesLanguage = !selectedLanguage || book.language === selectedLanguage;
    const matchesYear = !selectedYear || book.year === selectedYear;

    return matchesQuery && matchesAuthor && matchesGenre && matchesLanguage && matchesYear;
  });

  renderBooks();
}

function renderBooks() {
  bookGrid.innerHTML = "";

  if (!state.filtered.length) {
    const empty = document.createElement("p");
    empty.className = "muted";
    empty.textContent = "No books match the current filters.";
    bookGrid.append(empty);
  }

  state.filtered.forEach((book) => {
    const card = document.createElement("article");
    card.className = "book-card";
    card.tabIndex = 0;

    const tagMarkup = book.tags
      .slice(0, 3)
      .map((tag) => `<span class="badge">${escapeHtml(tag)}</span>`)
      .join("");

    card.innerHTML = `
      <img class="book-cover" src="${escapeHtml(book.cover || placeholderCover(book.title))}" alt="${escapeHtml(book.title)} cover" loading="lazy" />
      <div class="book-body">
        <h3 class="book-title">${escapeHtml(book.title)}</h3>
        <p class="book-authors">${escapeHtml(book.authors.join(", ") || "Unknown author")}</p>
        <div class="book-tags">${tagMarkup}</div>
      </div>
    `;

    const open = () => openBookDetail(book);
    card.addEventListener("click", open);
    card.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        open();
      }
    });

    bookGrid.append(card);
  });

  resultCount.textContent = `${state.filtered.length} result${state.filtered.length === 1 ? "" : "s"}`;
}

function openBookDetail(book) {
  const metadataItems = [
    ["Title", book.title],
    ["Authors", book.authors.join(", ") || "Unknown"],
    ["Genres", book.tags.join(", ") || "—"],
    ["Series", book.series ? `${book.series}${book.seriesIndex ? ` #${book.seriesIndex}` : ""}` : "—"],
    ["Publisher", book.publisher || "—"],
    ["Language", book.language || "—"],
    ["Published", book.pubdate || "—"],
    ["Year", book.year || "—"],
    ["Rating", book.rating || "—"],
    ["ISBN", book.isbn || "—"],
    ["Formats", book.formats.join(", ") || "—"],
  ];

  detailContent.innerHTML = `
    <div class="detail-layout">
      <img class="detail-cover" src="${escapeHtml(book.cover || placeholderCover(book.title))}" alt="${escapeHtml(book.title)} cover" />
      <section>
        <h2>${escapeHtml(book.title)}</h2>
        <p class="muted">${escapeHtml(book.authors.join(", ") || "Unknown author")}</p>
        ${book.comments ? `<p>${escapeHtml(book.comments)}</p>` : ""}
        <div class="meta-grid">
          ${metadataItems
            .map(
              ([label, value]) => `
                <div class="meta-item">
                  <span class="meta-label">${escapeHtml(label)}</span>
                  <span>${escapeHtml(value)}</span>
                </div>
              `,
            )
            .join("")}
        </div>
        ${
          book.epub
            ? `<a class="download-link" href="${escapeHtml(book.epub)}" download>Download EPUB</a>`
            : '<p class="muted">No EPUB download URL available for this item.</p>'
        }
      </section>
    </div>
  `;

  detailDialog.showModal();
}

function setStatus(message, isError = false) {
  statusNode.textContent = message;
  statusNode.style.color = isError ? "#fca5a5" : "var(--muted)";
}

function placeholderCover(title) {
  const encoded = encodeURIComponent(title.slice(0, 2).toUpperCase() || "BK");
  return `https://placehold.co/400x600/111827/9ca3af?text=${encoded}`;
}

function escapeHtml(text) {
  return `${text}`
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}
