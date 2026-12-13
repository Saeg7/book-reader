"use strict";

(() => {
  const chapters = window.BOOK_CHAPTERS;
  const chapterSelect = document.getElementById("chapter-select");
  const chapterTitle = document.getElementById("chapter-title");
  const pageText = document.getElementById("page-text");
  const pageCount = document.getElementById("page-count");
  const progressValue = document.getElementById("progress-value");
  const previousButton = document.getElementById("previous-page");
  const nextButton = document.getElementById("next-page");
  const themeToggle = document.getElementById("theme-toggle");
  const pageSheet = document.querySelector(".page-sheet");

  let chapterIndex = 0;
  let pageIndex = 0;
  let fontScale = 1;
  let pages = [];
  let turnDirection = 1;
  let resizeTimer;

  chapters.forEach((chapter, index) => {
    const option = document.createElement("option");
    option.value = String(index);
    option.textContent = chapter.title;
    chapterSelect.append(option);
  });

  function parseBlocks(markdown) {
    return markdown
      .trim()
      .split(/\r?\n\s*\r?\n/)
      .map((part) => part.trim().replace(/\s*\r?\n\s*/g, " "))
      .filter(Boolean)
      .map((text) => {
        const heading = text.match(/^(#{1,3})\s+(.+)$/);
        return heading
          ? { tag: heading[1].length === 1 ? "h2" : "h3", text: heading[2] }
          : { tag: "p", text };
      });
  }

  function makeBlock(block, text) {
    const element = document.createElement(block.tag);
    element.textContent = text === undefined ? block.text : text;
    return element;
  }

  function paginate() {
    const blocks = parseBlocks(chapters[chapterIndex].content);
    const result = [];
    let current = [];
    pageText.replaceChildren();

    function finishPage() {
      if (current.length) result.push(current);
      current = [];
      pageText.replaceChildren();
    }

    blocks.forEach((block) => {
      const element = makeBlock(block);
      pageText.append(element);
      if (pageText.scrollHeight <= pageText.clientHeight + 1) {
        current.push(block);
        return;
      }

      element.remove();
      if (current.length) finishPage();

      pageText.append(makeBlock(block));
      if (pageText.scrollHeight <= pageText.clientHeight + 1) {
        current.push(block);
        return;
      }

      pageText.replaceChildren();
      const words = block.text.split(/\s+/);
      let chunk = "";
      let measureNode = null;
      words.forEach((word) => {
        const candidate = chunk ? `${chunk} ${word}` : word;
        if (measureNode) measureNode.textContent = candidate;
        else {
          measureNode = makeBlock(block, candidate);
          pageText.append(measureNode);
        }
        if (pageText.scrollHeight > pageText.clientHeight + 1 && chunk) {
          current.push({ tag: block.tag, text: chunk });
          finishPage();
          chunk = word;
          measureNode = makeBlock(block, chunk);
          pageText.append(measureNode);
        } else {
          chunk = candidate;
        }
      });
      if (chunk) current.push({ tag: block.tag, text: chunk });
    });

    finishPage();
    return result.length ? result : [[]];
  }

  function showPage(direction) {
    const blocks = pages[pageIndex];
    pageText.replaceChildren(...blocks.map((block) => makeBlock(block)));
    pageText.style.setProperty("--turn-offset", `${direction * 12}px`);
    pageText.classList.remove("is-turning");
    void pageText.offsetWidth;
    pageText.classList.add("is-turning");

    pageCount.textContent = `Страница ${pageIndex + 1} из ${pages.length}`;
    progressValue.style.width = `${((pageIndex + 1) / pages.length) * 100}%`;
    previousButton.disabled = chapterIndex === 0 && pageIndex === 0;
    nextButton.disabled = chapterIndex === chapters.length - 1 && pageIndex === pages.length - 1;
  }

  function renderChapter(direction) {
    chapterTitle.textContent = chapters[chapterIndex].title;
    chapterSelect.value = String(chapterIndex);
    pages = paginate();
    pageIndex = Math.min(pageIndex, pages.length - 1);
    showPage(direction);
  }

  function goNext() {
    if (pageIndex < pages.length - 1) {
      pageIndex += 1;
      showPage(1);
    } else if (chapterIndex < chapters.length - 1) {
      chapterIndex += 1;
      pageIndex = 0;
      renderChapter(1);
    }
  }

  function goPrevious() {
    if (pageIndex > 0) {
      pageIndex -= 1;
      showPage(-1);
    } else if (chapterIndex > 0) {
      chapterIndex -= 1;
      chapterTitle.textContent = chapters[chapterIndex].title;
      chapterSelect.value = String(chapterIndex);
      pages = paginate();
      pageIndex = pages.length - 1;
      showPage(-1);
    }
  }

  previousButton.addEventListener("click", goPrevious);
  nextButton.addEventListener("click", goNext);

  chapterSelect.addEventListener("change", () => {
    chapterIndex = Number(chapterSelect.value);
    pageIndex = 0;
    renderChapter(1);
  });

  document.getElementById("font-smaller").addEventListener("click", () => {
    fontScale = Math.max(0.85, fontScale - 0.1);
    document.documentElement.style.setProperty("--font-scale", fontScale);
    renderChapter(1);
  });

  document.getElementById("font-larger").addEventListener("click", () => {
    fontScale = Math.min(1.4, fontScale + 0.1);
    document.documentElement.style.setProperty("--font-scale", fontScale);
    renderChapter(1);
  });

  themeToggle.addEventListener("click", () => {
    const isDark = document.documentElement.dataset.theme !== "dark";
    document.documentElement.dataset.theme = isDark ? "dark" : "light";
    themeToggle.setAttribute("aria-label", isDark ? "Включить светлую тему" : "Включить тёмную тему");
    themeToggle.title = isDark ? "Светлая тема" : "Тёмная тема";
  });

  document.addEventListener("keydown", (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.target instanceof HTMLSelectElement || event.target instanceof HTMLButtonElement) return;
    if (event.key === "ArrowRight") {
      event.preventDefault();
      goNext();
    }
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      goPrevious();
    }
  });

  let touchStartX = 0;
  pageSheet.addEventListener("touchstart", (event) => {
    touchStartX = event.changedTouches[0].clientX;
  }, { passive: true });

  pageSheet.addEventListener("touchend", (event) => {
    const delta = event.changedTouches[0].clientX - touchStartX;
    if (Math.abs(delta) > 55) {
      if (delta < 0) goNext();
      else goPrevious();
    }
  }, { passive: true });

  window.addEventListener("resize", () => {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => renderChapter(1), 120);
  });

  renderChapter(1);
})();
