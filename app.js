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

  const titleVideos = [];

  function syncSound(video) {
    const button = video._soundButton;
    if (!button) return;
    const on = !video.muted;
    button.textContent = on ? "Mute" : "Unmute";
    button.setAttribute("aria-pressed", on ? "true" : "false");
    const name = video.getAttribute("aria-label") || "Title film";
    button.setAttribute("aria-label", (on ? "Mute " : "Unmute ") + name);
  }

  function showPlay(video) {
    if (video._playButton) video._playButton.hidden = false;
  }

  function hidePlay(video) {
    if (video._playButton) video._playButton.hidden = true;
  }

  function tryPlay(video) {
    if (!video._wantPlay || document.hidden || !video._inView) return;
    video.preload = "auto";
    const pending = video.play();
    if (pending && typeof pending.then === "function") {
      pending.then(function () { hidePlay(video); }).catch(function () { showPlay(video); });
    }
  }

  function pauseTitle(video) {
    video.pause();
  }

  let observer;

  function observeTitle(video) {
    if (!observer) {
      observer = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          const video = entry.target;
          const ratio = entry.intersectionRatio;
          if (ratio > 0.05) video.preload = "auto";
          video._inView = ratio >= 0.6;
          if (video._inView) tryPlay(video);
          else pauseTitle(video);
        });
      }, { threshold: [0, 0.05, 0.6, 1] });
    }
    observer.observe(video);
    titleVideos.push(video);
  }

  document.addEventListener("visibilitychange", function () {
    titleVideos.forEach(function (video) {
      if (document.hidden) pauseTitle(video);
      else tryPlay(video);
    });
  });

  function mountTitleVideo(host, film, label) {
    const video = el("video", {
      class: "title-video",
      poster: film.poster || null,
      preload: "none",
      muted: true,
      loop: true,
      playsinline: true,
      "webkit-playsinline": true,
      width: "1280",
      height: "720",
      "aria-label": label
    });
    video.muted = true;
    video.defaultMuted = true;
    video.loop = true;
    video.playsInline = true;
    video.src = film.video;
    video.append(document.createTextNode("Your browser cannot play this film."));

    const play = el("button", {
      class: "play-fallback",
      type: "button",
      text: "Play",
      hidden: true,
      "aria-label": "Play " + label
    });
    const sound = el("button", {
      class: "sound",
      type: "button",
      text: "Unmute"
    });
    video._playButton = play;
    video._soundButton = sound;
    video._wantPlay = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    video._inView = false;
    if (!video._wantPlay) showPlay(video);
    syncSound(video);

    play.addEventListener("click", function () {
      video._wantPlay = true;
      tryPlay(video);
    });
    sound.addEventListener("click", function () {
      const unmute = video.muted;
      if (unmute) {
        titleVideos.forEach(function (other) {
          if (other !== video) {
            other.muted = true;
            syncSound(other);
          }
        });
      }
      video.muted = !unmute;
      video._wantPlay = true;
      syncSound(video);
      tryPlay(video);
    });
    video.addEventListener("ended", function () {
      if (video._wantPlay) tryPlay(video);
    });

    const controls = el("div", { class: "media-controls" }, [play, sound]);
    host.append(video, controls);
    observeTitle(video);
    return video;
  }

  function mountCover(host, volume) {
    if (volume.cover) {
      host.append(el("img", {
        class: "cover-img",
        src: volume.cover,
        alt: "Front cover of " + volume.title,
        width: "1024",
        height: "1536"
      }));
    } else {
      host.append(el("div", { class: "title-card" }, [
        el("p", { class: "title-card-kicker", text: "Don't Believe Me, Just Watch" }),
        el("p", { class: "title-card-name", text: volume.title })
      ]));
    }
    host.append(el("p", { class: "caption", text: "Title film coming soon" }));
  }

  function mountVolumeMedia(host, volume, films) {
    const film = volumeFilm(films, volume.id);
    if (film) {
      mountTitleVideo(host, film, volume.title + " title film");
      const video = host.querySelector("video");
      if (video) {
        video.addEventListener("error", function () {
          const card = host.closest(".volume");
          if (card) {
            card.classList.remove("has-video");
            card.classList.add("has-cover");
          }
          host.replaceChildren();
          mountCover(host, volume);
          const caption = host.querySelector(".caption");
          if (caption) caption.textContent = "This title film could not be loaded";
        });
      }
      return;
    }
    mountCover(host, volume);
  }

  function renderHome(bible, films) {
    const root = document.getElementById("volumes");
    if (!root) return;
    const cards = bible.volumes.map(function (volume) {
      const film = volumeFilm(films, volume.id);
      const media = el("div", { class: "volume-media" });
      const card = el("article", {
        class: "volume " + (film ? "has-video" : "has-cover"),
        id: volume.id
      }, [
        media,
        el("h2", {}, [
          el("a", { href: volumeHref(volume.id) }, [
            document.createTextNode(volume.title),
            el("span", { class: "visually-hidden", text: ". Open this volume." })
          ])
        ]),
        el("p", { class: "range", text: rangeLabel(volume) }),
        el("p", { class: "count", text: countLabel(volume) }),
        el("span", { class: "open-label", "aria-hidden": "true", text: "Open this volume" })
      ]);
      mountVolumeMedia(media, volume, films);
      return card;
    });
    root.replaceChildren.apply(root, cards);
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
    if (media) mountVolumeMedia(media, volume, films);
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
