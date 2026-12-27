(function (app) {
  "use strict";

  const SVG_NS = "http://www.w3.org/2000/svg";

  function appendChildren(node, children) {
    for (const child of children) {
      if (child === null || child === undefined || child === false) continue;
      if (Array.isArray(child)) {
        appendChildren(node, child);
      } else if (typeof child === "string" || typeof child === "number") {
        node.append(document.createTextNode(String(child)));
      } else {
        node.append(child);
      }
    }
  }

  function applyAttrs(node, attrs) {
    for (const [key, value] of Object.entries(attrs)) {
      if (value === undefined || value === null || value === false) continue;
      node.setAttribute(key, value === true ? "" : String(value));
    }
  }

  function el(tag, props, ...children) {
    const node = document.createElement(tag);
    if (props) {
      if (props.className) node.className = props.className;
      if (props.text !== undefined) node.textContent = String(props.text);
      if (props.title !== undefined) node.title = String(props.title);
      if (props.dataset) {
        for (const [key, value] of Object.entries(props.dataset)) {
          if (value !== undefined && value !== null) node.dataset[key] = String(value);
        }
      }
      if (props.attrs) applyAttrs(node, props.attrs);
      if (props.style) {
        for (const [key, value] of Object.entries(props.style)) {
          if (value === undefined || value === null) continue;
          if (key.startsWith("--")) node.style.setProperty(key, String(value));
          else node.style[key] = String(value);
        }
      }
    }
    appendChildren(node, children);
    return node;
  }

  function svg(tag, attrs, ...children) {
    const node = document.createElementNS(SVG_NS, tag);
    if (attrs) applyAttrs(node, attrs);
    appendChildren(node, children);
    return node;
  }

  const blocks = new WeakMap();

  // Garde les blocs déjà affichés et n’ajoute ou ne retire que ceux qui changent (une année cochée).
  // sources : si l’une d’elles change (données, langue…), tout est refait. create(key) rend une liste d’éléments.
  function updateBlocks(container, sources, keys, create) {
    let state = blocks.get(container);
    const reusable = state?.sources.every((source, i) => source === sources[i])
      && [...state.nodes.values()].every(([first]) => first.parentNode === container);
    if (!reusable) {
      container.replaceChildren();
      state = { sources, nodes: new Map() };
      blocks.set(container, state);
    }
    for (const [key, nodes] of state.nodes) {
      if (keys.includes(key)) continue;
      nodes.forEach(node => node.remove());
      state.nodes.delete(key);
    }
    let next = null;
    for (const key of [...keys].reverse()) {
      let nodes = state.nodes.get(key);
      if (!nodes) {
        nodes = create(key);
        const fragment = document.createDocumentFragment();
        fragment.append(...nodes);
        container.insertBefore(fragment, next);
        state.nodes.set(key, nodes);
      }
      next = nodes[0];
    }
  }

  // Marque la date choisie dans le tableau ou la carte.
  function selectDate(container, selector, date) {
    for (const node of container.querySelectorAll(`${selector}.selected`)) {
      if (node.dataset.date === date) continue;
      node.classList.remove("selected");
      node.setAttribute("aria-current", "false");
    }
    const next = container.querySelector(`${selector}[data-date="${date}"]`);
    next?.classList.add("selected");
    next?.setAttribute("aria-current", "date");
  }

  app.dom = { el, svg, updateBlocks, selectDate };
})(globalThis.MyYear ??= {});
