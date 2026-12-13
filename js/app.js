/* ==========================================================================
   Academic Portfolio Controller — Vanilla JS (Zero Dependencies)
   ========================================================================== */

(function () {
  "use strict";

  var TYPE_KEYS = ["All", "Journal Article", "Conference Paper", "Book Chapter"];
  var AXIS_KEYS = ["All", "ITS & ADAS", "Embedded & FPGA", "RF & Electronics"];

  var state = {
    lang: document.documentElement.lang || "en",
    theme: document.documentElement.getAttribute("data-theme") || "light",
    publications: [],
    filters: {
      query: "",
      type: "All",
      axis: "All",
      year: "All"
    },
    openBibtexKeys: new Set(),
    toastTimer: null
  };

  /* ------------------------------------------------------------------------
     Utility Helpers
     ------------------------------------------------------------------------ */

  function escapeHtml(str) {
    if (str === null || str === undefined) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function getNestedValue(obj, path) {
    if (!obj || !path) return undefined;
    return path.split(".").reduce(function (acc, part) {
      return acc && acc[part] !== undefined ? acc[part] : undefined;
    }, obj);
  }

  function getDict() {
    var all = window.I18N_DATA || {};
    return all[state.lang] || all.en || {};
  }

  function copyToClipboard(text, onSuccess) {
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(onSuccess).catch(function () {
        fallbackCopy(text, onSuccess);
      });
    } else {
      fallbackCopy(text, onSuccess);
    }
  }

  function fallbackCopy(text, onSuccess) {
    var ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    ta.style.left = "-9999px";
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand("copy");
      if (typeof onSuccess === "function") onSuccess();
    } catch (e) {}
    document.body.removeChild(ta);
  }

  function showToast(message) {
    var toastEl = document.getElementById("toast");
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.hidden = false;

    if (state.toastTimer) {
      clearTimeout(state.toastTimer);
    }
    state.toastTimer = setTimeout(function () {
      toastEl.hidden = true;
    }, 3200);
  }

  /* ------------------------------------------------------------------------
     Bibliographic Formatting (Strictly LTR Content)
     ------------------------------------------------------------------------ */

  function formatAuthorsHtml(authors) {
    if (!Array.isArray(authors)) return "";
    return authors
      .map(function (name) {
        if (name === "Abdelmoghit Zaarane") {
          return '<strong class="author-self">' + escapeHtml(name) + "</strong>";
        }
        return escapeHtml(name);
      })
      .join(", ");
  }

  function formatVenueHtml(pub) {
    var parts = [];
    if (pub.venue) {
      parts.push("<em>" + escapeHtml(pub.venue) + "</em>");
    }
    if (pub.volume) {
      var volStr = "Vol. " + escapeHtml(pub.volume);
      if (pub.number) {
        volStr += ", No. " + escapeHtml(pub.number);
      }
      parts.push(volStr);
    }
    if (pub.pages) {
      var p = String(pub.pages);
      if (p.indexOf("–") !== -1 || p.indexOf("-") !== -1) {
        parts.push("pp. " + escapeHtml(p));
      } else if (p.length >= 5) {
        parts.push("Art. " + escapeHtml(p));
      } else {
        parts.push("p. " + escapeHtml(p));
      }
    }
    if (pub.publisher) {
      parts.push(escapeHtml(pub.publisher));
    }
    if (pub.year) {
      parts.push(escapeHtml(pub.year));
    }
    return parts.join(" · ");
  }

  function getTypeBadgeClass(type) {
    if (type === "Journal Article") return "type-journal";
    if (type === "Conference Paper") return "type-conference";
    if (type === "Book Chapter") return "type-book";
    return "type-journal";
  }

  /* ------------------------------------------------------------------------
     Dynamic Section Renderers
     ------------------------------------------------------------------------ */

  function renderAboutHighlights(dict) {
    var listEl = document.getElementById("about-highlights");
    if (!listEl || !dict.about || !Array.isArray(dict.about.highlights)) return;
    listEl.innerHTML = dict.about.highlights
      .map(function (item) {
        return "<li>" + escapeHtml(item) + "</li>";
      })
      .join("");
  }

  function renderResearchAxes(dict) {
    var gridEl = document.getElementById("research-axes-grid");
    if (!gridEl || !dict.research || !Array.isArray(dict.research.axes)) return;

    var btnLabel = dict.research.exploreAxisBtn || "Filter publications";
    var arrow = state.lang === "ar" ? "←" : "→";

    gridEl.innerHTML = dict.research.axes
      .map(function (axis) {
        var kwHtml = (axis.keywords || [])
          .map(function (kw) {
            return "<li>" + escapeHtml(kw) + "</li>";
          })
          .join("");

        return (
          '<article class="axis-card">' +
            "<div>" +
              '<span class="axis-code">' + escapeHtml(axis.code) + "</span>" +
              '<h3 class="axis-title">' + escapeHtml(axis.title) + "</h3>" +
              '<p class="axis-desc">' + escapeHtml(axis.description) + "</p>" +
            "</div>" +
            "<div>" +
              '<ul class="axis-keywords">' + kwHtml + "</ul>" +
              '<button type="button" class="axis-filter-link" data-jump-axis="' + escapeHtml(axis.filterKey) + '">' +
                "<span>" + escapeHtml(btnLabel) + "</span>" +
                '<span aria-hidden="true">' + arrow + "</span>" +
              "</button>" +
            "</div>" +
          "</article>"
        );
      })
      .join("");
  }

  function renderTeaching(dict) {
    var gridEl = document.getElementById("teaching-grid");
    if (!gridEl || !dict.teaching || !Array.isArray(dict.teaching.cards)) return;

    var badgeDirAttr = state.lang === "ar" ? "" : ' dir="ltr"';

    gridEl.innerHTML = dict.teaching.cards
      .map(function (card) {
        var badgesHtml = (card.badges || [])
          .map(function (b) {
            return '<span class="program-badge"' + badgeDirAttr + ">" + escapeHtml(b) + "</span>";
          })
          .join("");

        var coursesHtml = (card.courses || [])
          .map(function (c) {
            if (typeof c === "string") {
              return "<li>" + escapeHtml(c) + "</li>";
            }
            var inlineBadgesHtml = (c.badges || [])
              .map(function (ib) {
                return '<span class="course-inline-badge"' + badgeDirAttr + ">" + escapeHtml(ib) + "</span>";
              })
              .join("");
            return (
              "<li>" +
                "<span>" + escapeHtml(c.name) + "</span>" +
                (inlineBadgesHtml ? '<span class="course-item-badges">' + inlineBadgesHtml + "</span>" : "") +
              "</li>"
            );
          })
          .join("");

        return (
          '<article class="teaching-card">' +
            '<div class="program-badges">' + badgesHtml + "</div>" +
            '<h3 class="teaching-title">' + escapeHtml(card.title) + "</h3>" +
            '<ul class="course-list">' + coursesHtml + "</ul>" +
          "</article>"
        );
      })
      .join("");
  }

  function renderSupervision(dict) {
    var gridEl = document.getElementById("supervision-grid");
    if (!gridEl || !dict.supervision || !Array.isArray(dict.supervision.cards)) return;

    gridEl.innerHTML = dict.supervision.cards
      .map(function (card) {
        var pointsHtml = (card.points || [])
          .map(function (pt) {
            return "<li>" + escapeHtml(pt) + "</li>";
          })
          .join("");

        return (
          '<article class="supervision-card">' +
            '<span class="supervision-eyebrow">' + escapeHtml(card.eyebrow) + "</span>" +
            '<h3 class="supervision-title">' + escapeHtml(card.title) + "</h3>" +
            '<p class="supervision-body">' + escapeHtml(card.body) + "</p>" +
            '<ul class="supervision-points">' + pointsHtml + "</ul>" +
          "</article>"
        );
      })
      .join("");
  }

  function renderService(dict) {
    var journalsEl = document.getElementById("service-journals-list");
    var confsEl = document.getElementById("service-conferences-list");
    if (!dict.service) return;

    if (journalsEl && Array.isArray(dict.service.journals)) {
      journalsEl.innerHTML = dict.service.journals
        .map(function (j) {
          return (
            '<li class="service-item">' +
              '<div class="service-item-top">' +
                '<span class="service-name" dir="ltr">' + escapeHtml(j.name) + "</span>" +
                '<span class="service-org" dir="ltr">' + escapeHtml(j.org) + "</span>" +
              "</div>" +
              '<span class="service-role">' + escapeHtml(j.role) + "</span>" +
            "</li>"
          );
        })
        .join("");
    }

    if (confsEl && Array.isArray(dict.service.conferences)) {
      confsEl.innerHTML = dict.service.conferences
        .map(function (c) {
          return (
            '<li class="service-item">' +
              '<div class="service-item-top">' +
                '<span class="service-name" dir="ltr">' + escapeHtml(c.name) + "</span>" +
              "</div>" +
              '<span class="service-role">' + escapeHtml(c.role) + "</span>" +
              '<span class="service-detail">' + escapeHtml(c.detail) + "</span>" +
            "</li>"
          );
        })
        .join("");
    }
  }

  /* ------------------------------------------------------------------------
     Publications: Featured Banner, Filter Controls & Filtered List
     ------------------------------------------------------------------------ */

  function renderFeaturedPublications(dict) {
    var container = document.getElementById("featured-publications-grid");
    if (!container || !dict.publications) return;

    var featuredPubs = state.publications.filter(function (p) {
      return Boolean(p.featured);
    });

    var pDict = dict.publications;

    container.innerHTML = featuredPubs
      .map(function (pub) {
        var drawerKey = "featured-" + pub.id;
        var isBibOpen = state.openBibtexKeys.has(drawerKey);
        var badgeLabel =
          (pub.impactKey && pDict.badges && pDict.badges[pub.impactKey]) ||
          pub.impactBadge ||
          "Featured";
        var toggleLabel = isBibOpen ? pDict.actions.hideBibtex : pDict.actions.toggleBibtex;
        var doiBtnHtml = "";
        if (pub.doi) {
          var doiHref = "https://doi.org/" + encodeURIComponent(pub.doi).replace(/%2F/gi, "/");
          doiBtnHtml =
            '<a class="pub-btn pub-btn-featured" href="' + escapeHtml(doiHref) + '" target="_blank" rel="noopener noreferrer" dir="ltr">' +
              '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path><polyline points="15 3 21 3 21 9"></polyline><line x1="10" y1="14" x2="21" y2="3"></line></svg>' +
              "<span>" + escapeHtml(pDict.actions.doiLink) + "</span>" +
            "</a>";
        }

        return (
          '<article class="featured-card">' +
            "<div>" +
              '<div class="featured-card-top">' +
                '<span class="year-badge" dir="ltr">' + escapeHtml(pub.year) + " · Elsevier Array</span>" +
                '<span class="impact-badge">' +
                  '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"></path></svg>' +
                  "<span>" + escapeHtml(badgeLabel) + "</span>" +
                "</span>" +
              "</div>" +
              '<div class="pub-citation" dir="ltr">' +
                '<h4 class="pub-title">' + escapeHtml(pub.title) + "</h4>" +
                '<p class="pub-authors">' + formatAuthorsHtml(pub.authors) + "</p>" +
                '<p class="pub-venue">' + formatVenueHtml(pub) + "</p>" +
              "</div>" +
            "</div>" +
            "<div>" +
              '<div class="pub-actions">' +
                '<button type="button" class="pub-btn pub-btn-featured" data-copy-bibtex="' + escapeHtml(pub.id) + '">' +
                  '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>' +
                  "<span>" + escapeHtml(pDict.actions.copyBibtex) + "</span>" +
                "</button>" +
                '<button type="button" class="pub-btn pub-btn-featured" data-toggle-bibtex="' + escapeHtml(drawerKey) + '" aria-expanded="' + (isBibOpen ? "true" : "false") + '">' +
                  "<span>" + escapeHtml(toggleLabel) + "</span>" +
                "</button>" +
                doiBtnHtml +
              "</div>" +
              '<div class="bibtex-drawer" id="drawer-' + escapeHtml(drawerKey) + '"' + (isBibOpen ? "" : " hidden") + ">" +
                '<pre class="bibtex-block" dir="ltr"><code>' + escapeHtml(pub.bibtex) + "</code></pre>" +
              "</div>" +
            "</div>" +
          "</article>"
        );
      })
      .join("");
  }

  function renderFilterControls(dict) {
    if (!dict.publications) return;
    var pDict = dict.publications;

    // 1. Type Filter Pills
    var typeContainer = document.getElementById("type-filter-pills");
    if (typeContainer) {
      typeContainer.innerHTML = TYPE_KEYS.map(function (typeKey) {
        var label = typeKey === "All" ? pDict.allTypes : (pDict.types[typeKey] || typeKey);
        var isActive = state.filters.type === typeKey;
        return (
          '<button type="button" class="filter-pill' + (isActive ? " active" : "") + '" data-filter-type="' + escapeHtml(typeKey) + '" aria-pressed="' + (isActive ? "true" : "false") + '">' +
            escapeHtml(label) +
          "</button>"
        );
      }).join("");
    }

    // 2. Axis Filter Pills
    var axisContainer = document.getElementById("axis-filter-pills");
    if (axisContainer) {
      axisContainer.innerHTML = AXIS_KEYS.map(function (axisKey) {
        var label = axisKey === "All" ? pDict.allAxes : (pDict.axes[axisKey] || axisKey);
        var isActive = state.filters.axis === axisKey;
        return (
          '<button type="button" class="filter-pill' + (isActive ? " active" : "") + '" data-filter-axis="' + escapeHtml(axisKey) + '" aria-pressed="' + (isActive ? "true" : "false") + '">' +
            escapeHtml(label) +
          "</button>"
        );
      }).join("");
    }

    // 3. Year Dropdown
    var yearSelect = document.getElementById("pub-year-select");
    if (yearSelect) {
      var yearsSet = new Set();
      state.publications.forEach(function (p) {
        if (p.year) yearsSet.add(String(p.year));
      });
      var sortedYears = Array.from(yearsSet).sort(function (a, b) {
        return Number(b) - Number(a);
      });

      var optionsHtml =
        '<option value="All">' + escapeHtml(pDict.allYears) + "</option>" +
        sortedYears
          .map(function (yr) {
            var sel = state.filters.year === yr ? " selected" : "";
            return '<option value="' + escapeHtml(yr) + '"' + sel + ">" + escapeHtml(yr) + "</option>";
          })
          .join("");

      yearSelect.innerHTML = optionsHtml;
      yearSelect.value = state.filters.year;
      yearSelect.setAttribute("aria-label", pDict.yearLabel || "Year");
    }
  }

  function getFilteredPublications() {
    var q = state.filters.query.trim().toLowerCase();
    var fType = state.filters.type;
    var fAxis = state.filters.axis;
    var fYear = state.filters.year;

    return state.publications.filter(function (pub) {
      if (fType !== "All" && pub.type !== fType) return false;

      if (fAxis !== "All") {
        var pubAxes = Array.isArray(pub.axes) ? pub.axes : (pub.axis ? [pub.axis] : []);
        if (pubAxes.indexOf(fAxis) === -1) return false;
      }

      if (fYear !== "All" && String(pub.year) !== fYear) return false;

      if (q) {
        var haystack = [
          pub.title,
          (pub.authors || []).join(" "),
          pub.venue,
          pub.publisher,
          pub.year,
          pub.type,
          (pub.axes || []).join(" "),
          pub.doi || ""
        ]
          .join(" ")
          .toLowerCase();

        if (haystack.indexOf(q) === -1) return false;
      }

      return true;
    });
  }

  function renderPublicationsList(dict) {
    var listEl = document.getElementById("publications-list");
    var countEl = document.getElementById("pub-count");
    var resetBtn = document.getElementById("pub-reset-btn");
    if (!listEl || !dict.publications) return;

    var pDict = dict.publications;
    var filtered = getFilteredPublications();
    var total = state.publications.length;

    if (countEl) {
      countEl.textContent = (pDict.countTemplate || "Showing {shown} of {total} publications")
        .replace("{shown}", String(filtered.length))
        .replace("{total}", String(total));
    }

    var hasActiveFilter =
      state.filters.query.trim() !== "" ||
      state.filters.type !== "All" ||
      state.filters.axis !== "All" ||
      state.filters.year !== "All";

    if (resetBtn) {
      resetBtn.hidden = !hasActiveFilter;
    }

    if (filtered.length === 0) {
      listEl.innerHTML = '<div class="empty-state">' + escapeHtml(pDict.emptyState) + "</div>";
      return;
    }

    listEl.innerHTML = filtered
      .map(function (pub) {
        var drawerKey = "list-" + pub.id;
        var isBibOpen = state.openBibtexKeys.has(drawerKey);
        var typeLabel = (pDict.types && pDict.types[pub.type]) || pub.type;
        var typeClass = getTypeBadgeClass(pub.type);

        var pubAxes = Array.isArray(pub.axes) ? pub.axes : (pub.axis ? [pub.axis] : []);
        var axesBadgesHtml = pubAxes
          .map(function (ax) {
            var axLabel = (pDict.axes && pDict.axes[ax]) || ax;
            return '<span class="axis-badge">' + escapeHtml(axLabel) + "</span>";
          })
          .join("");

        var featuredBadgeHtml = "";
        if (pub.featured) {
          var impactText =
            (pub.impactKey && pDict.badges && pDict.badges[pub.impactKey]) ||
            pub.impactBadge ||
            "";
          if (impactText) {
            featuredBadgeHtml = '<span class="impact-badge">' + escapeHtml(impactText) + "</span>";
          }
        }

        var doiBtnHtml = "";
        if (pub.doi) {
          var doiHref = "https://doi.org/" + encodeURIComponent(pub.doi).replace(/%2F/gi, "/");
          doiBtnHtml =
            '<a class="pub-btn" href="' + escapeHtml(doiHref) + '" target="_blank" rel="noopener noreferrer" dir="ltr">' +
              '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path><polyline points="15 3 21 3 21 9"></polyline><line x1="10" y1="14" x2="21" y2="3"></line></svg>' +
              "<span>" + escapeHtml(pDict.actions.doiLink) + "</span>" +
            "</a>";
        }

        var toggleLabel = isBibOpen ? pDict.actions.hideBibtex : pDict.actions.toggleBibtex;

        return (
          '<article class="pub-card' + (pub.featured ? " pub-card-featured" : "") + '">' +
            '<div class="pub-meta-top">' +
              '<span class="year-badge" dir="ltr">' + escapeHtml(pub.year) + "</span>" +
              '<span class="type-badge ' + typeClass + '">' + escapeHtml(typeLabel) + "</span>" +
              axesBadgesHtml +
              featuredBadgeHtml +
            "</div>" +

            '<div class="pub-citation" dir="ltr">' +
              '<h3 class="pub-title">' + escapeHtml(pub.title) + "</h3>" +
              '<p class="pub-authors">' + formatAuthorsHtml(pub.authors) + "</p>" +
              '<p class="pub-venue">' + formatVenueHtml(pub) + "</p>" +
            "</div>" +

            '<div class="pub-actions">' +
              '<button type="button" class="pub-btn" data-copy-bibtex="' + escapeHtml(pub.id) + '">' +
                '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>' +
                "<span>" + escapeHtml(pDict.actions.copyBibtex) + "</span>" +
              "</button>" +
              '<button type="button" class="pub-btn" data-toggle-bibtex="' + escapeHtml(drawerKey) + '" aria-expanded="' + (isBibOpen ? "true" : "false") + '">' +
                "<span>" + escapeHtml(toggleLabel) + "</span>" +
              "</button>" +
              doiBtnHtml +
            "</div>" +

            '<div class="bibtex-drawer" id="drawer-' + escapeHtml(drawerKey) + '"' + (isBibOpen ? "" : " hidden") + ">" +
              '<pre class="bibtex-block" dir="ltr"><code>' + escapeHtml(pub.bibtex) + "</code></pre>" +
            "</div>" +
          "</article>"
        );
      })
      .join("");
  }

  /* ------------------------------------------------------------------------
     Language & Theme Management
     ------------------------------------------------------------------------ */

  function normalizeLangCode(code) {
    if (!code) return null;
    var primary = String(code).trim().toLowerCase().split(/[-_]/)[0];
    if (primary === "en" || primary === "fr" || primary === "ar") {
      return primary;
    }
    return null;
  }

  function getUrlLangOverride() {
    var found = null;
    try {
      var params = new URLSearchParams(window.location.search);
      params.forEach(function (val, key) {
        if (!found && key.toLowerCase() === "lang") {
          found = normalizeLangCode(val);
        }
      });
    } catch (e) {}
    return found;
  }

  function getSavedLanguage() {
    try {
      return normalizeLangCode(localStorage.getItem("az_lang"));
    } catch (e) {}
    return null;
  }

  function detectBrowserLanguage() {
    try {
      var langs =
        Array.isArray(navigator.languages) && navigator.languages.length
          ? navigator.languages
          : navigator.language
            ? [navigator.language]
            : [];
      for (var i = 0; i < langs.length; i++) {
        var match = normalizeLangCode(langs[i]);
        if (match) return match;
      }
    } catch (e) {}
    return null;
  }

  function resolveInitialLanguage() {
    return (
      getUrlLangOverride() ||
      getSavedLanguage() ||
      detectBrowserLanguage() ||
      normalizeLangCode(window.__AZ_INITIAL_LANG) ||
      "en"
    );
  }

  function clearUrlLangParam() {
    try {
      var url = new URL(window.location.href);
      var removed = false;
      Array.from(url.searchParams.keys()).forEach(function (key) {
        if (key.toLowerCase() === "lang") {
          url.searchParams.delete(key);
          removed = true;
        }
      });
      if (removed && window.history && typeof window.history.replaceState === "function") {
        window.history.replaceState(null, "", url.pathname + url.search + url.hash);
      }
    } catch (e) {}
  }

  function applyLanguage(lang, persist) {
    lang = normalizeLangCode(lang) || "en";
    state.lang = lang;

    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";

    if (persist) {
      try {
        localStorage.setItem("az_lang", lang);
      } catch (e) {}
    }

    var dict = getDict();

    if (dict.meta) {
      if (dict.meta.title) document.title = dict.meta.title;
      var descMeta = document.querySelector('meta[name="description"]');
      if (descMeta && dict.meta.description) {
        descMeta.setAttribute("content", dict.meta.description);
      }
    }

    // Static text elements
    document.querySelectorAll("[data-i18n]").forEach(function (el) {
      var val = getNestedValue(dict, el.getAttribute("data-i18n"));
      if (val !== undefined) {
        el.textContent = val;
      }
    });

    // Placeholders
    document.querySelectorAll("[data-i18n-placeholder]").forEach(function (el) {
      var val = getNestedValue(dict, el.getAttribute("data-i18n-placeholder"));
      if (val !== undefined) {
        el.setAttribute("placeholder", val);
      }
    });

    // ARIA labels
    document.querySelectorAll("[data-i18n-aria]").forEach(function (el) {
      var val = getNestedValue(dict, el.getAttribute("data-i18n-aria"));
      if (val !== undefined) {
        el.setAttribute("aria-label", val);
      }
    });

    // Language Switcher Buttons
    document.querySelectorAll(".lang-btn").forEach(function (btn) {
      var isCurrent = btn.getAttribute("data-lang") === lang;
      btn.classList.toggle("active", isCurrent);
      btn.setAttribute("aria-pressed", isCurrent ? "true" : "false");
    });

    // Dynamic Structured Sections
    renderAboutHighlights(dict);
    renderResearchAxes(dict);
    renderTeaching(dict);
    renderSupervision(dict);
    renderService(dict);

    if (state.publications.length > 0) {
      renderFeaturedPublications(dict);
      renderFilterControls(dict);
      renderPublicationsList(dict);
    }

    document.documentElement.classList.remove("i18n-loading");
  }

  function getSavedTheme() {
    try {
      var saved = localStorage.getItem("az_theme");
      if (saved === "dark" || saved === "light") return saved;
    } catch (e) {}
    return null;
  }

  function getSystemTheme() {
    if (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches) {
      return "dark";
    }
    return "light";
  }

  function applyTheme(theme, persist) {
    var resolved = theme === "dark" ? "dark" : "light";
    state.theme = resolved;
    document.documentElement.setAttribute("data-theme", resolved);
    if (persist) {
      try {
        localStorage.setItem("az_theme", resolved);
      } catch (e) {}
    }
  }

  function toggleTheme() {
    var next = state.theme === "dark" ? "light" : "dark";
    applyTheme(next, true);
  }

  function initThemeSync() {
    applyTheme(getSavedTheme() || getSystemTheme(), false);

    if (!window.matchMedia) return;
    var mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
    var handleSystemChange = function (ev) {
      if (!getSavedTheme()) {
        applyTheme(ev.matches ? "dark" : "light", false);
      }
    };
    if (typeof mediaQuery.addEventListener === "function") {
      mediaQuery.addEventListener("change", handleSystemChange);
    } else if (typeof mediaQuery.addListener === "function") {
      mediaQuery.addListener(handleSystemChange);
    }
  }

  /* ------------------------------------------------------------------------
     Event Delegation & Observers
     ------------------------------------------------------------------------ */

  function bindEvents() {
    // Language Buttons (manual selection persists to localStorage & clears ?lang= override)
    document.querySelectorAll(".lang-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var targetLang = normalizeLangCode(btn.getAttribute("data-lang"));
        if (targetLang) {
          clearUrlLangParam();
          applyLanguage(targetLang, true);
        }
      });
    });

    // Theme Toggle
    var themeBtn = document.getElementById("theme-toggle");
    if (themeBtn) {
      themeBtn.addEventListener("click", toggleTheme);
    }

    // Mobile Menu Toggle
    var menuToggle = document.getElementById("menu-toggle");
    var primaryNav = document.getElementById("primary-nav");
    if (menuToggle && primaryNav) {
      menuToggle.addEventListener("click", function () {
        var isOpen = primaryNav.classList.toggle("open");
        menuToggle.setAttribute("aria-expanded", isOpen ? "true" : "false");
      });

      primaryNav.querySelectorAll(".nav-link").forEach(function (link) {
        link.addEventListener("click", function () {
          primaryNav.classList.remove("open");
          menuToggle.setAttribute("aria-expanded", "false");
        });
      });

      document.addEventListener("keydown", function (ev) {
        if (ev.key === "Escape" && primaryNav.classList.contains("open")) {
          primaryNav.classList.remove("open");
          menuToggle.setAttribute("aria-expanded", "false");
        }
      });
    }

    // Search Input
    var searchInput = document.getElementById("pub-search");
    if (searchInput) {
      searchInput.addEventListener("input", function () {
        state.filters.query = searchInput.value;
        renderPublicationsList(getDict());
      });
    }

    // Year Dropdown
    var yearSelect = document.getElementById("pub-year-select");
    if (yearSelect) {
      yearSelect.addEventListener("change", function () {
        state.filters.year = yearSelect.value;
        renderPublicationsList(getDict());
      });
    }

    // Reset Filters Button
    var resetBtn = document.getElementById("pub-reset-btn");
    if (resetBtn) {
      resetBtn.addEventListener("click", function () {
        state.filters.query = "";
        state.filters.type = "All";
        state.filters.axis = "All";
        state.filters.year = "All";
        if (searchInput) searchInput.value = "";
        var dict = getDict();
        renderFilterControls(dict);
        renderPublicationsList(dict);
      });
    }

    // Delegated Clicks (Filter Pills, Axis Jump, Copy BibTeX, Toggle BibTeX, Copy Email)
    document.addEventListener("click", function (ev) {
      var typeBtn = ev.target.closest("[data-filter-type]");
      if (typeBtn) {
        state.filters.type = typeBtn.getAttribute("data-filter-type") || "All";
        var dictT = getDict();
        renderFilterControls(dictT);
        renderPublicationsList(dictT);
        return;
      }

      var axisBtn = ev.target.closest("[data-filter-axis]");
      if (axisBtn) {
        state.filters.axis = axisBtn.getAttribute("data-filter-axis") || "All";
        var dictA = getDict();
        renderFilterControls(dictA);
        renderPublicationsList(dictA);
        return;
      }

      var jumpAxisBtn = ev.target.closest("[data-jump-axis]");
      if (jumpAxisBtn) {
        var targetAxis = jumpAxisBtn.getAttribute("data-jump-axis") || "All";
        state.filters.axis = targetAxis;
        state.filters.type = "All";
        state.filters.year = "All";
        state.filters.query = "";
        if (searchInput) searchInput.value = "";
        var dictJ = getDict();
        renderFilterControls(dictJ);
        renderPublicationsList(dictJ);
        var controlsEl = document.querySelector(".pub-controls");
        if (controlsEl) {
          controlsEl.scrollIntoView({ behavior: "smooth", block: "start" });
        }
        return;
      }

      var copyBibBtn = ev.target.closest("[data-copy-bibtex]");
      if (copyBibBtn) {
        var pubId = copyBibBtn.getAttribute("data-copy-bibtex");
        var pub = state.publications.find(function (p) {
          return p.id === pubId;
        });
        if (pub && pub.bibtex) {
          copyToClipboard(pub.bibtex, function () {
            var dictC = getDict();
            showToast((dictC.toast && dictC.toast.bibtexCopied) || "BibTeX copied.");
          });
        }
        return;
      }

      var toggleBibBtn = ev.target.closest("[data-toggle-bibtex]");
      if (toggleBibBtn) {
        var drawerKey = toggleBibBtn.getAttribute("data-toggle-bibtex");
        var drawerEl = document.getElementById("drawer-" + drawerKey);
        var pDict = getDict().publications;
        if (drawerEl) {
          var willOpen = drawerEl.hidden;
          drawerEl.hidden = !willOpen;
          toggleBibBtn.setAttribute("aria-expanded", willOpen ? "true" : "false");
          if (willOpen) {
            state.openBibtexKeys.add(drawerKey);
          } else {
            state.openBibtexKeys.delete(drawerKey);
          }
          var spanEl = toggleBibBtn.querySelector("span");
          if (spanEl && pDict && pDict.actions) {
            spanEl.textContent = willOpen ? pDict.actions.hideBibtex : pDict.actions.toggleBibtex;
          }
        }
        return;
      }

      var copyEmailBtn = ev.target.closest(".copy-email-trigger");
      if (copyEmailBtn) {
        var email = copyEmailBtn.getAttribute("data-email") || "abdelmoghit.zaarane@univh2c.ma";
        copyToClipboard(email, function () {
          var dictE = getDict();
          showToast((dictE.toast && dictE.toast.emailCopied) || "Email copied.");
        });
      }
    });
  }

  function initScrollSpy() {
    if (!("IntersectionObserver" in window)) return;
    var sections = document.querySelectorAll("main section[id]");
    var navLinks = document.querySelectorAll(".primary-nav .nav-link");

    var observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            var id = entry.target.getAttribute("id");
            navLinks.forEach(function (link) {
              link.classList.toggle("active", link.getAttribute("href") === "#" + id);
            });
          }
        });
      },
      {
        rootMargin: "-25% 0px -62% 0px",
        threshold: 0
      }
    );

    sections.forEach(function (sec) {
      observer.observe(sec);
    });
  }

  /* ------------------------------------------------------------------------
     Bootstrap & Data Load
     ------------------------------------------------------------------------ */

  function applyPublicationsData(data) {
    if (!Array.isArray(data)) return;
    state.publications = data.slice().sort(function (a, b) {
      return Number(b.year || 0) - Number(a.year || 0);
    });
    var dict = getDict();
    renderFeaturedPublications(dict);
    renderFilterControls(dict);
    renderPublicationsList(dict);
  }

  function loadPublications() {
    var offlineFallback = Array.isArray(window.PUBLICATIONS_DATA) ? window.PUBLICATIONS_DATA : null;

    // Avoid Chrome file:// CORS console errors when opened directly from disk
    if (window.location.protocol === "file:" && offlineFallback) {
      applyPublicationsData(offlineFallback);
      return;
    }

    fetch("data/publications.json")
      .then(function (res) {
        if (!res.ok) throw new Error("Failed to load publications.json: " + res.status);
        return res.json();
      })
      .then(function (data) {
        applyPublicationsData(data);
      })
      .catch(function (err) {
        if (offlineFallback) {
          applyPublicationsData(offlineFallback);
        } else {
          console.error(err);
        }
      });
  }

  document.addEventListener("DOMContentLoaded", function () {
    initThemeSync();
    bindEvents();
    applyLanguage(resolveInitialLanguage(), false);
    initScrollSpy();
    loadPublications();
  });
})();
