/**
 * Zero-dependency, portal-based Liquid Glass select component.
 * Renders a combobox trigger and a document.body portal listbox that auto-flips near viewport bottom.
 */

const CHEVRON_SVG = `<svg class="glass-select-chevron" width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M4 6l4 4 4-4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const CHECK_SVG = `<svg class="glass-select-check" width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M3.5 8.5l3 3 6-6.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

let openInstance = null;

export function createGlassSelect(hostEl, config = {}) {
  const {
    id = "",
    ariaLabel = "",
    ariaLabelledBy = "",
    options = [],
    value = "",
    onChange = () => {},
  } = config;

  let currentOptions = options.map((o) => ({ value: String(o.value), label: String(o.label) }));
  let currentValue = String(value);
  let isOpen = false;
  let activeIndex = -1;

  const trigger = document.createElement("button");
  trigger.type = "button";
  if (id) trigger.id = id;
  trigger.className = "glass-select-trigger";
  trigger.setAttribute("role", "combobox");
  trigger.setAttribute("aria-haspopup", "listbox");
  trigger.setAttribute("aria-expanded", "false");
  if (ariaLabel) trigger.setAttribute("aria-label", ariaLabel);
  if (ariaLabelledBy) trigger.setAttribute("aria-labelledby", ariaLabelledBy);

  const labelSpan = document.createElement("span");
  labelSpan.className = "glass-select-value";
  trigger.appendChild(labelSpan);
  trigger.insertAdjacentHTML("beforeend", CHEVRON_SVG);

  hostEl.innerHTML = "";
  hostEl.appendChild(trigger);

  const menu = document.createElement("div");
  menu.className = "glass-select-menu";
  menu.setAttribute("role", "listbox");
  if (id) {
    const menuId = `${id}-listbox`;
    menu.id = menuId;
    trigger.setAttribute("aria-controls", menuId);
  }
  menu.hidden = true;

  function getSelectedOption() {
    return currentOptions.find((o) => o.value === currentValue) || currentOptions[0] || { value: "", label: "" };
  }

  function syncTriggerLabel() {
    const sel = getSelectedOption();
    labelSpan.textContent = sel.label;
  }

  function renderOptions() {
    menu.innerHTML = "";
    currentOptions.forEach((opt, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "glass-select-option";
      btn.setAttribute("role", "option");
      const selected = opt.value === currentValue;
      btn.setAttribute("aria-selected", String(selected));
      if (selected) btn.classList.add("is-selected");
      if (idx === activeIndex) btn.classList.add("is-highlighted");
      btn.dataset.index = String(idx);

      const textSpan = document.createElement("span");
      textSpan.className = "glass-select-opt-label";
      textSpan.textContent = opt.label;
      btn.appendChild(textSpan);
      if (selected) {
        btn.insertAdjacentHTML("beforeend", CHECK_SVG);
      }

      btn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        selectIndex(idx);
      });
      btn.addEventListener("mouseenter", () => {
        setActiveIndex(idx, false);
      });

      menu.appendChild(btn);
    });
  }

  function setActiveIndex(idx, shouldScroll = true) {
    if (currentOptions.length === 0) return;
    activeIndex = (idx + currentOptions.length) % currentOptions.length;
    const btns = menu.querySelectorAll(".glass-select-option");
    btns.forEach((b, i) => {
      b.classList.toggle("is-highlighted", i === activeIndex);
    });
    if (shouldScroll) {
      const activeEl = btns[activeIndex];
      activeEl?.scrollIntoView?.({ block: "nearest" });
    }
  }

  function positionMenu() {
    const rect = trigger.getBoundingClientRect();
    const vw = window.innerWidth || 1024;
    const vh = window.innerHeight || 768;
    const desiredWidth = Math.max(rect.width, 180);
    const maxWidth = Math.min(desiredWidth, vw - 16);
    const left = Math.max(8, Math.min(rect.left, vw - maxWidth - 8));

    const spaceBelow = vh - rect.bottom - 12;
    const spaceAbove = rect.top - 12;
    const openUpward = spaceBelow < 220 && spaceAbove > spaceBelow;
    const maxHeight = Math.max(120, Math.min(280, openUpward ? spaceAbove : spaceBelow));

    menu.style.left = `${Math.round(left)}px`;
    menu.style.minWidth = `${Math.round(maxWidth)}px`;
    menu.style.maxHeight = `${Math.round(maxHeight)}px`;

    if (openUpward) {
      menu.style.top = "auto";
      menu.style.bottom = `${Math.round(vh - rect.top + 6)}px`;
      menu.classList.add("is-flipped");
    } else {
      menu.style.bottom = "auto";
      menu.style.top = `${Math.round(rect.bottom + 6)}px`;
      menu.classList.remove("is-flipped");
    }
  }

  function handleOutsideClick(ev) {
    if (!trigger.contains(ev.target) && !menu.contains(ev.target)) {
      close();
    }
  }

  function handleWindowReposition() {
    if (isOpen) positionMenu();
  }

  function handleKeyDown(ev) {
    if (!isOpen) {
      if (ev.key === "ArrowDown" || ev.key === "ArrowUp" || ev.key === "Enter" || ev.key === " ") {
        ev.preventDefault();
        open();
      }
      return;
    }

    if (ev.key === "Escape") {
      ev.preventDefault();
      close();
      trigger.focus();
    } else if (ev.key === "ArrowDown") {
      ev.preventDefault();
      setActiveIndex(activeIndex + 1);
    } else if (ev.key === "ArrowUp") {
      ev.preventDefault();
      setActiveIndex(activeIndex - 1);
    } else if (ev.key === "Enter" || ev.key === " ") {
      ev.preventDefault();
      if (activeIndex >= 0) selectIndex(activeIndex);
    } else if (ev.key === "Tab") {
      close();
    }
  }

  function open() {
    if (isOpen) return;
    if (openInstance && openInstance !== api) {
      openInstance.close();
    }
    isOpen = true;
    openInstance = api;
    activeIndex = Math.max(0, currentOptions.findIndex((o) => o.value === currentValue));
    renderOptions();
    if (!menu.parentNode) {
      document.body.appendChild(menu);
    }
    menu.hidden = false;
    positionMenu();
    trigger.setAttribute("aria-expanded", "true");
    trigger.classList.add("is-open");

    const activeEl = menu.querySelectorAll(".glass-select-option")[activeIndex];
    activeEl?.scrollIntoView?.({ block: "nearest" });

    document.addEventListener("pointerdown", handleOutsideClick);
    document.addEventListener("keydown", handleKeyDown);
    window.addEventListener("resize", handleWindowReposition);
    window.addEventListener("scroll", handleWindowReposition, true);
  }

  function close() {
    if (!isOpen) return;
    isOpen = false;
    if (openInstance === api) openInstance = null;
    menu.hidden = true;
    trigger.setAttribute("aria-expanded", "false");
    trigger.classList.remove("is-open");
    document.removeEventListener("pointerdown", handleOutsideClick);
    document.removeEventListener("keydown", handleKeyDown);
    window.removeEventListener("resize", handleWindowReposition);
    window.removeEventListener("scroll", handleWindowReposition, true);
  }

  function selectIndex(idx) {
    const opt = currentOptions[idx];
    if (!opt) return;
    const changed = opt.value !== currentValue;
    currentValue = opt.value;
    syncTriggerLabel();
    close();
    trigger.focus();
    if (changed) onChange(currentValue);
  }

  trigger.addEventListener("click", (ev) => {
    ev.stopPropagation();
    if (isOpen) close();
    else open();
  });

  trigger.addEventListener("keydown", (ev) => {
    if (!isOpen) handleKeyDown(ev);
  });

  syncTriggerLabel();

  const api = {
    getValue() {
      return currentValue;
    },
    setValue(nextVal) {
      currentValue = String(nextVal ?? "");
      syncTriggerLabel();
      if (isOpen) renderOptions();
    },
    setOptions(nextOptions, nextVal) {
      currentOptions = nextOptions.map((o) => ({ value: String(o.value), label: String(o.label) }));
      if (nextVal !== undefined) currentValue = String(nextVal);
      syncTriggerLabel();
      if (isOpen) renderOptions();
    },
    open,
    close,
    destroy() {
      close();
      menu.remove();
      trigger.remove();
    },
  };

  return api;
}
