// Small wrapper around fetch so every request is handled in the same place.
async function api(method, url, body) {
  const options = { method, headers: {} };
  if (body !== undefined) {
    options.headers["Content-Type"] = "application/json";
    options.body = JSON.stringify(body);
  }

  try {
    const response = await fetch(url, options);
    const data = await response.json().catch(() => null);
    return { ok: response.ok, status: response.status, data };
  } catch (error) {
    return {
      ok: false,
      status: 0,
      data: { error: "Could not reach the server. Is it still running?" },
    };
  }
}

function errorText(data) {
  if (data && typeof data.error === "string") return data.error;
  return "Something went wrong. Please try again.";
}

const nextButton = document.getElementById("next");
const buttonLabel = nextButton.querySelector(".button-label");
const message = document.getElementById("message");
const quoteContent = document.getElementById("quote-content");
const historyList = document.getElementById("history");
const historyEmpty = document.getElementById("history-empty");
const historyCount = document.getElementById("history-count");

function setMessage(text, type) {
  message.textContent = text;
  message.className = type ? `message ${type}` : "message";
}

function formatFetchedAt(value) {
  const date = new Date(String(value).replace(" ", "T") + "Z");
  if (Number.isNaN(date.getTime())) return value;

  const now = new Date();
  const sameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();

  const time = date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  if (sameDay) return `Today, ${time}`;

  const day = date.toLocaleDateString([], { day: "numeric", month: "short" });
  return `${day}, ${time}`;
}

function showPlaceholder() {
  const wrap = document.createElement("div");
  wrap.className = "quote-placeholder";

  const mark = document.createElement("span");
  mark.className = "placeholder-mark";
  mark.setAttribute("aria-hidden", "true");
  mark.textContent = "\u201C";

  const title = document.createElement("p");
  title.className = "placeholder-title";
  title.textContent = "Your next favourite line is one click away.";

  const hint = document.createElement("p");
  hint.className = "placeholder-text";
  hint.append(document.createTextNode("Press "));
  const strong = document.createElement("strong");
  strong.textContent = "New quote";
  hint.append(strong, document.createTextNode(" and see what turns up."));

  wrap.append(mark, title, hint);
  quoteContent.replaceChildren(wrap);
}

function showQuote(quote) {
  const figure = document.createElement("figure");
  figure.className = "quote-figure";

  const mark = document.createElement("span");
  mark.className = "quote-mark";
  mark.setAttribute("aria-hidden", "true");
  mark.textContent = "\u201C";

  const text = document.createElement("blockquote");
  text.textContent = quote.text;

  const author = document.createElement("figcaption");
  author.className = "quote-author";
  const line = document.createElement("span");
  line.className = "author-line";
  line.setAttribute("aria-hidden", "true");
  const name = document.createElement("span");
  name.textContent = quote.author;
  author.append(line, name);

  figure.append(mark, text, author);
  quoteContent.replaceChildren(figure);
}

function sameQuote(a, b) {
  return Boolean(a && b) && a.text === b.text && a.author === b.author;
}

function renderHistory(quotes, currentQuote = null) {
  historyList.replaceChildren();
  historyCount.textContent = `${quotes.length} / 10`;
  historyEmpty.hidden = quotes.length > 0;

  if (quotes.length === 0) {
    historyEmpty.textContent = "Nothing saved yet. The first quote you pull will show up here.";
    return;
  }

  quotes.forEach((quote, index) => {
    const item = document.createElement("li");
    item.className = "history-item";
    if (sameQuote(quote, currentQuote)) item.classList.add("current");

    const rank = document.createElement("span");
    rank.className = "history-rank";
    rank.setAttribute("aria-hidden", "true");
    rank.textContent = String(index + 1).padStart(2, "0");

    const body = document.createElement("div");
    body.className = "history-body";

    const text = document.createElement("p");
    text.className = "history-text";
    text.textContent = quote.text;

    const meta = document.createElement("div");
    meta.className = "history-meta";

    const author = document.createElement("span");
    author.className = "history-author";
    author.textContent = quote.author;

    const time = document.createElement("time");
    time.dateTime = String(quote.fetched_at).replace(" ", "T") + "Z";
    time.textContent = formatFetchedAt(quote.fetched_at);

    meta.append(author, time);
    body.append(text, meta);
    item.append(rank, body);
    historyList.append(item);
  });
}

async function loadHistory() {
  const result = await api("GET", "/api/history");

  if (result.ok && Array.isArray(result.data)) {
    renderHistory(result.data);
    if (result.data.length > 0) {
      showQuote(result.data[0]);
    } else {
      showPlaceholder();
    }
    return;
  }

  historyEmpty.textContent = "Could not load saved quotes right now.";
  setMessage(errorText(result.data), "error");
}

async function getQuote() {
  if (nextButton.disabled) return;

  nextButton.disabled = true;
  nextButton.classList.add("loading");
  buttonLabel.textContent = "Finding a quote...";
  setMessage("");

  const result = await api("GET", "/api/quote");

  if (result.ok && result.data && result.data.quote) {
    showQuote(result.data.quote);
    renderHistory(result.data.history || [], result.data.quote);
    setMessage(
      result.data.added
        ? "Saved to your history."
        : "Already in your history, so no duplicate was saved.",
      "ok"
    );
  } else {
    // Keep whatever quote is on screen, and refresh the history if the server sent it back.
    setMessage(errorText(result.data), "error");
    if (result.data && Array.isArray(result.data.history)) {
      renderHistory(result.data.history);
    }
  }

  nextButton.disabled = false;
  nextButton.classList.remove("loading");
  buttonLabel.textContent = "New quote";
}

nextButton.addEventListener("click", getQuote);
loadHistory();
