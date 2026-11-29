import test from "node:test";
import assert from "node:assert/strict";
import { createGlassSelect } from "../web/js/glass-select.js";

function createFakeDom() {
  class FakeClassList {
    constructor() {
      this._set = new Set();
    }
    add(...cls) {
      cls.forEach((c) => this._set.add(c));
    }
    remove(...cls) {
      cls.forEach((c) => this._set.delete(c));
    }
    toggle(c, force) {
      if (force === undefined) {
        if (this._set.has(c)) this._set.delete(c);
        else this._set.add(c);
      } else if (force) {
        this._set.add(c);
      } else {
        this._set.delete(c);
      }
    }
    contains(c) {
      return this._set.has(c);
    }
  }

  class FakeElement {
    constructor(tagName) {
      this.tagName = tagName.toUpperCase();
      this.children = [];
      this.parentNode = null;
      this.attributes = new Map();
      this.dataset = {};
      this.style = {};
      this.classList = new FakeClassList();
      this.listeners = new Map();
      this.hidden = false;
      this.textContent = "";
      this.focused = false;
    }
    set className(val) {
      this.classList = new FakeClassList();
      String(val).split(/\s+/).filter(Boolean).forEach((c) => this.classList.add(c));
    }
    set innerHTML(_val) {
      this.children = [];
    }
    appendChild(child) {
      child.parentNode = this;
      this.children.push(child);
      return child;
    }
    remove() {
      if (this.parentNode) {
        this.parentNode.children = this.parentNode.children.filter((c) => c !== this);
        this.parentNode = null;
      }
    }
    insertAdjacentHTML() {}
    setAttribute(k, v) {
      this.attributes.set(k, String(v));
    }
    getAttribute(k) {
      return this.attributes.get(k) ?? null;
    }
    addEventListener(type, fn) {
      if (!this.listeners.has(type)) this.listeners.set(type, new Set());
      this.listeners.get(type).add(fn);
    }
    removeEventListener(type, fn) {
      this.listeners.get(type)?.delete(fn);
    }
    dispatch(type, ev = {}) {
      const event = {
        target: this,
        stopPropagation() {},
        preventDefault() {},
        ...ev,
      };
      for (const fn of [...(this.listeners.get(type) || [])]) {
        fn(event);
      }
    }
    contains(node) {
      if (node === this) return true;
      return this.children.some((c) => c.contains(node));
    }
    querySelectorAll(sel) {
      const cls = sel.startsWith(".") ? sel.slice(1) : null;
      const out = [];
      const walk = (el) => {
        for (const c of el.children) {
          if (cls && c.classList.contains(cls)) out.push(c);
          walk(c);
        }
      };
      walk(this);
      return out;
    }
    getBoundingClientRect() {
      return { left: 40, top: 100, right: 240, bottom: 136, width: 200, height: 36 };
    }
    focus() {
      this.focused = true;
    }
  }

  const body = new FakeElement("body");
  const docListeners = new Map();
  const winListeners = new Map();

  globalThis.document = {
    body,
    createElement(tag) {
      return new FakeElement(tag);
    },
    addEventListener(type, fn) {
      if (!docListeners.has(type)) docListeners.set(type, new Set());
      docListeners.get(type).add(fn);
    },
    removeEventListener(type, fn) {
      docListeners.get(type)?.delete(fn);
    },
    dispatch(type, ev = {}) {
      const event = { preventDefault() {}, stopPropagation() {}, ...ev };
      for (const fn of [...(docListeners.get(type) || [])]) {
        fn(event);
      }
    },
  };

  globalThis.window = {
    innerWidth: 1280,
    innerHeight: 800,
    addEventListener(type, fn) {
      if (!winListeners.has(type)) winListeners.set(type, new Set());
      winListeners.get(type).add(fn);
    },
    removeEventListener(type, fn) {
      winListeners.get(type)?.delete(fn);
    },
  };

  return { body, FakeElement };
}

test("GlassSelect opens portal menu, selects option, closes on Escape, and syncs setValue", () => {
  const { body, FakeElement } = createFakeDom();
  const host = new FakeElement("div");
  body.appendChild(host);

  const changes = [];
  const select = createGlassSelect(host, {
    id: "test-rev",
    options: [
      { value: "all", label: "Semua" },
      { value: "M", label: "Makkiyah" },
      { value: "D", label: "Madaniyah" },
    ],
    value: "all",
    onChange: (v) => changes.push(v),
  });

  const trigger = host.children[0];
  assert.equal(trigger.getAttribute("role"), "combobox");
  assert.equal(trigger.getAttribute("aria-expanded"), "false");
  assert.equal(select.getValue(), "all");

  // Open via click
  trigger.dispatch("click");
  assert.equal(trigger.getAttribute("aria-expanded"), "true");
  const menu = body.children.find((c) => c.getAttribute("role") === "listbox");
  assert.ok(menu, "portal menu should be appended to document.body");
  assert.equal(menu.hidden, false);

  // Select second option ("M")
  const opts = menu.querySelectorAll(".glass-select-option");
  assert.equal(opts.length, 3);
  opts[1].dispatch("click");
  assert.equal(select.getValue(), "M");
  assert.deepEqual(changes, ["M"]);
  assert.equal(menu.hidden, true);
  assert.equal(trigger.getAttribute("aria-expanded"), "false");

  // Re-open and close with Escape
  trigger.dispatch("click");
  assert.equal(menu.hidden, false);
  globalThis.document.dispatch("keydown", { key: "Escape" });
  assert.equal(menu.hidden, true);
  assert.equal(trigger.getAttribute("aria-expanded"), "false");

  // Programmatic setValue
  select.setValue("D");
  assert.equal(select.getValue(), "D");

  select.destroy();
});
