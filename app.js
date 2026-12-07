/* Don't Believe Me, Just Watch.
   The home page, volume tables of contents, and chapter film pages
   are all drawn from data/bible.json and data/films.json. */

(function () {
  function el(tag, attrs, children) {
    const node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (key) {
        const value = attrs[key];
        if (value == null || value === false) return;
        if (key === "class") node.className = value;
        else if (key === "text") node.textContent = value;
        else if (key === "hidden") node.hidden = true;
        else node.setAttribute(key, value === true ? "" : String(value));
      });
    }
    (children || []).forEach(function (child) {
      if (child) node.append(child);
    });
    return node;
  }

  function safeUrl(value) {
    if (typeof value !== "string") return "";
    const raw = value.trim();
    if (!raw) return "";
    if (raw.startsWith("/") && !raw.startsWith("//") && !raw.startsWith("/\\")) return raw;
    try {
      const url = new URL(raw);
      if (url.protocol === "https:" || url.protocol === "http:") return url.href;
    } catch (error) {
      return "";
    }
    return "";
  }

  function parseFilm(entry) {
    if (!entry) return null;
    if (typeof entry === "string") {
      const video = safeUrl(entry);
      return video ? { video: video, poster: "" } : null;
    }
    const video = safeUrl(entry.video);
    if (!video) return null;
    return { video: video, poster: safeUrl(entry.poster) };
  }

  function filmFor(films, bookId, chapter) {
    const book = films.chapters && films.chapters[bookId];
    if (!book) return null;
    return parseFilm(book[String(chapter)]);
  }

  function volumeFilm(films, volumeId) {
    const entry = films.volumes && films.volumes[volumeId];
    return parseFilm(entry);
  }

  function chapterTotal(volume) {
    return volume.books.reduce(function (sum, book) { return sum + book.chapters; }, 0);
  }

  function countLabel(volume) {
    const books = volume.books.length;
    const chapters = chapterTotal(volume);
    const bookWord = books === 1 ? "book" : "books";
    const chapterWord = chapters === 1 ? "chapter" : "chapters";
    return books + " " + bookWord + " · " + chapters + " " + chapterWord;
  }

  function rangeLabel(volume) {
    const first = volume.books[0];
    const last = volume.books[volume.books.length - 1];
    if (!first) return "";
    if (!last || first === last) return first.name;
    return first.name + " – " + last.name;
  }

  function publishedIn(films, book) {
    let ready = 0;
    for (let n = 1; n <= book.chapters; n += 1) {
      if (filmFor(films, book.id, n)) ready += 1;
    }
    return ready;
  }

  function bookMeta(films, book) {
    const ready = publishedIn(films, book);
    if (ready === 0) return "Coming soon";
    if (ready === book.chapters) {
      return book.chapters === 1 ? "1 chapter" : book.chapters + " chapters";
    }
    return ready + " of " + book.chapters;
  }

  function watchHref(bookId, chapter) {
    return "/watch/?book=" + encodeURIComponent(bookId) + "&chapter=" + chapter;
  }

  function volumeHref(volumeId) {
    return "/volumes/" + volumeId + "/";
  }

  function flatten(bible) {
    const chapters = [];
    bible.volumes.forEach(function (volume) {
      volume.books.forEach(function (book) {
        for (let n = 1; n <= book.chapters; n += 1) {
          chapters.push({ volume: volume, book: book, chapter: n });
        }
      });
    });
    return chapters;
  }

  function findVolume(bible, id) {
    return bible.volumes.find(function (volume) { return volume.id === id; }) || null;
  }

  function findBook(bible, id) {
    for (let i = 0; i < bible.volumes.length; i += 1) {
      const volume = bible.volumes[i];
      const book = volume.books.find(function (item) { return item.id === id; });
      if (book) return { volume: volume, book: book };
    }
    return null;
  }

  function coverArt(volume, alt) {
    if (volume.cover) {
      return el("img", {
        class: "cover-img",
        src: volume.cover,
        alt: alt,
        width: "1024",
        height: "1536"
      });
    }
    return el("div", { class: "title-card" }, [
      el("p", { class: "title-card-kicker", text: "Don't Believe Me, Just Watch" }),
      el("p", { class: "title-card-name", text: volume.title })
    ]);
  }

  function mountCover(host, volume, caption) {
    host.append(coverArt(volume, "Front cover of " + volume.title));
    if (caption) host.append(el("p", { class: "caption", text: caption }));
  }

  let introOpen = false;

  function openIntro(volume, film) {
    if (introOpen) return;
    introOpen = true;
    const label = volume.title + " title film";
    const video = el("video", {
      class: "intro-video",
      poster: film.poster || null,
      preload: "auto",
      playsinline: true,
      "webkit-playsinline": true,
      width: "1280",
      height: "720",
      "aria-label": label
    });
    video.playsInline = true;
    video.muted = false;
    video.src = film.video;
    video.append(document.createTextNode("Your browser cannot play this film."));

    const unmute = el("button", {
      class: "unmute",
      type: "button",
      text: "Unmute",
      hidden: true,
      "aria-label": "Unmute " + label
    });
    const fullscreenBtn = el("button", {
      class: "fullscreen-btn",
      type: "button",
      text: "Full screen",
      "aria-label": "Play full screen"
    });
    const skip = el("button", {
      class: "skip",
      type: "button",
      text: "Skip"
    });
    const overlay = el("div", {
      class: "intro",
      role: "dialog",
      "aria-modal": "true",
      "aria-label": label
    }, [
      video,
      el("div", { class: "intro-actions" }, [unmute, fullscreenBtn, skip]),
      el("p", { class: "intro-hint", text: "Turn the phone sideways for a larger picture." })
    ]);

    const landscapeQuery = window.matchMedia("(orientation: landscape) and (max-height: 600px)");
    let sawLandscape = landscapeQuery.matches;

    function isPhoneLandscape() {
      return landscapeQuery.matches;
    }

    function enterNativeFullscreen() {
      try {
        if (typeof video.webkitEnterFullscreen === "function") {
          video.webkitEnterFullscreen();
          return;
        }
      } catch (error) {}
      try {
        if (typeof video.requestFullscreen === "function") {
          const pending = video.requestFullscreen();
          if (pending && typeof pending.catch === "function") pending.catch(function () {});
        }
      } catch (error) {}
    }

    function exitNativeFullscreen() {
      try {
        if (video.webkitDisplayingFullscreen && typeof video.webkitExitFullscreen === "function") {
          video.webkitExitFullscreen();
        }
      } catch (error) {}
      try {
        if (document.fullscreenElement && document.exitFullscreen) {
          const pending = document.exitFullscreen();
          if (pending && typeof pending.catch === "function") pending.catch(function () {});
        }
      } catch (error) {}
      try {
        if (document.webkitFullscreenElement && document.webkitExitFullscreen) {
          document.webkitExitFullscreen();
        }
      } catch (error) {}
    }

    function onOrientation() {
      const landscape = isPhoneLandscape();
      if (landscape && !sawLandscape) enterNativeFullscreen();
      sawLandscape = landscape;
    }

    let left = false;
    function cleanupIntro() {
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("orientationchange", onOrientation);
      if (landscapeQuery.removeEventListener) landscapeQuery.removeEventListener("change", onOrientation);
      else if (landscapeQuery.removeListener) landscapeQuery.removeListener(onOrientation);
      if (screen.orientation && screen.orientation.removeEventListener) {
        screen.orientation.removeEventListener("change", onOrientation);
      }
    }
    function goToContents() {
      if (left) return;
      left = true;
      video.pause();
      exitNativeFullscreen();
      cleanupIntro();
      window.location.assign(volumeHref(volume.id));
    }
    function onKey(event) {
      if (event.key === "Escape") goToContents();
    }

    skip.addEventListener("click", goToContents);
    fullscreenBtn.addEventListener("click", function (event) {
      event.stopPropagation();
      enterNativeFullscreen();
    });
    video.addEventListener("click", function () {
      if (isPhoneLandscape()) enterNativeFullscreen();
    });
    video.addEventListener("ended", goToContents);
    if (landscapeQuery.addEventListener) landscapeQuery.addEventListener("change", onOrientation);
    else if (landscapeQuery.addListener) landscapeQuery.addListener(onOrientation);
    window.addEventListener("orientationchange", onOrientation);
    if (screen.orientation && screen.orientation.addEventListener) {
      screen.orientation.addEventListener("change", onOrientation);
    }
    unmute.addEventListener("click", function () {
      video.muted = false;
      unmute.hidden = true;
      const pending = video.play();
      if (pending && pending.catch) {
        pending.catch(function () {
          video.muted = true;
          unmute.hidden = false;
        });
      }
    });
    video.addEventListener("error", function () {
      const note = el("p", { class: "intro-note", text: "This title film could not be loaded." });
      overlay.insertBefore(note, overlay.querySelector(".intro-actions"));
    });

    document.body.classList.add("intro-open");
    document.body.append(overlay);
    document.addEventListener("keydown", onKey);

    function playMuted() {
      video.muted = true;
      unmute.hidden = false;
      const retry = video.play();
      if (retry && retry.catch) retry.catch(function () {});
    }

    const started = video.play();
    if (started && started.catch) {
      started.catch(function () { playMuted(); });
    }
    skip.focus();
  }

  function renderHome(bible, films) {
    const root = document.getElementById("volumes");
    if (!root) return;
    root.classList.add("volumes");
    const tiles = bible.volumes.map(function (volume) {
      const film = volumeFilm(films, volume.id);
      const tile = el("a", {
        class: "volume-tile",
        href: volumeHref(volume.id),
        id: volume.id
      }, [
        coverArt(volume, ""),
        el("span", { class: "tile-title", text: volume.title })
      ]);
      if (film) {
        tile.addEventListener("click", function (event) {
          if (event.defaultPrevented || event.button !== 0) return;
          if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
          event.preventDefault();
          openIntro(volume, film);
        });
      }
      return tile;
    });
    root.replaceChildren.apply(root, tiles);
  }

  function renderBook(volume, book, films) {
    const ready = publishedIn(films, book);
    const links = el("div", { class: "chapter-links" });
    for (let n = 1; n <= book.chapters; n += 1) {
      const film = filmFor(films, book.id, n);
      if (film) {
        links.append(el("a", {
          class: "chapter ready",
          href: watchHref(book.id, n),
          "aria-label": "Watch " + book.name + " " + n
        }, [
          el("span", { class: "num", text: String(n) }),
          el("span", { class: "state", text: "Watch" })
        ]));
      } else {
        links.append(el("span", { class: "chapter soon" }, [
          el("span", { class: "num", text: String(n) }),
          el("span", { class: "state", text: "Coming soon" })
        ]));
      }
    }
    const details = el("details", { class: "book-chapters" + (ready ? " has-films" : "") }, [
      el("summary", {}, [
        el("span", { class: "book-name", text: book.name }),
        el("span", { class: "book-meta", text: bookMeta(films, book) }),
        el("span", { class: "chev", "aria-hidden": "true", text: "▾" })
      ]),
      links
    ]);
    return details;
  }

  function renderVolume(bible, films) {
    const volume = findVolume(bible, document.body.dataset.volume);
    const toc = document.getElementById("toc");
    const media = document.getElementById("volume-media");
    const loading = toc && toc.querySelector(".loading");
    if (!volume) {
      if (loading) {
        loading.className = "message";
        loading.textContent = "That volume is not on this site.";
      }
      return;
    }
    if (media) {
      const film = volumeFilm(films, volume.id);
      mountCover(media, volume, film ? "" : "Title film coming soon");
    }
    if (!toc) return;
    if (loading) loading.remove();
    toc.append(el("p", {
      class: "toc-note",
      text: "Choose a book, then a chapter. A chapter without a film yet says coming soon."
    }));
    volume.books.forEach(function (book) {
      toc.append(renderBook(volume, book, films));
    });
  }

  function renderFilm(bible, films) {
    const title = document.getElementById("film-title");
    const player = document.getElementById("player");
    const pager = document.getElementById("pager");
    const back = document.querySelector(".back");
    const params = new URLSearchParams(window.location.search);
    const bookId = params.get("book") || "";
    const chapter = Number(params.get("chapter"));
    const found = findBook(bible, bookId);

    function showMissing(message) {
      if (title) title.textContent = "Chapter not found";
      document.title = "Chapter not found · Don't Believe Me, Just Watch";
      if (player) player.replaceChildren(el("p", { class: "message", text: message }));
      if (pager) pager.replaceChildren();
    }

    if (!found || !Number.isInteger(chapter) || chapter < 1 || chapter > found.book.chapters) {
      showMissing("Choose a chapter from the volume pages.");
      return;
    }

    const label = found.book.name + " " + chapter;
    if (title) title.textContent = label;
    document.title = label + " · Don't Believe Me, Just Watch";
    if (back) {
      back.href = volumeHref(found.volume.id);
      back.textContent = found.volume.title;
    }

    const film = filmFor(films, found.book.id, chapter);
    if (player) {
      if (!film) {
        player.replaceChildren(el("div", { class: "soon-panel" }, [
          el("p", { class: "kicker", text: "Coming soon" }),
          el("p", { text: "This chapter film is not published yet." })
        ]));
      } else {
        const video = el("video", {
          class: "film-video",
          controls: true,
          playsinline: true,
          preload: "metadata",
          poster: film.poster || null,
          width: "1280",
          height: "720"
        });
        video.playsInline = true;
        video.src = film.video;
        video.append(document.createTextNode("Your browser cannot play this film."));
        const note = el("p", { class: "film-note", text: "World English Bible subtitles." });
        video.addEventListener("error", function () {
          video.hidden = true;
          note.textContent = "This film could not be loaded. Check its address in the film list.";
        });
        player.replaceChildren(el("div", { class: "player-wrap" }, [video]), note);
      }
    }

    if (!pager) return;
    const sequence = flatten(bible);
    const index = sequence.findIndex(function (item) {
      return item.book.id === found.book.id && item.chapter === chapter;
    });
    pager.replaceChildren();
    function pagerLink(item, direction) {
      const link = el("a", {
        class: direction,
        href: watchHref(item.book.id, item.chapter)
      }, [
        el("small", { text: direction === "prev" ? "Previous" : "Next" }),
        el("span", { text: item.book.name + " " + item.chapter })
      ]);
      return link;
    }
    if (index > 0) pager.append(pagerLink(sequence[index - 1], "prev"));
    if (index >= 0 && index < sequence.length - 1) pager.append(pagerLink(sequence[index + 1], "next"));
  }

  function fail(message) {
    document.querySelectorAll(".loading").forEach(function (node) {
      node.className = "message";
      node.textContent = message;
    });
  }

  function boot() {
    const page = document.body.dataset.page;
    if (!page) return;
    Promise.all([
      fetch("/data/bible.json").then(function (response) {
        if (!response.ok) throw new Error("bible");
        return response.json();
      }),
      fetch("/data/films.json").then(function (response) {
        if (!response.ok) throw new Error("films");
        return response.json();
      })
    ]).then(function (pair) {
      const bible = pair[0];
      const films = pair[1];
      if (!bible || !Array.isArray(bible.volumes)) throw new Error("shape");
      if (page === "home") renderHome(bible, films);
      else if (page === "volume") renderVolume(bible, films);
      else if (page === "film") renderFilm(bible, films);
    }).catch(function () {
      fail("The film list could not be loaded. Please refresh the page.");
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
