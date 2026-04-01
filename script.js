const paneIds = ["left", "right"];

const panes = Object.fromEntries(
  paneIds.map((id) => [id, document.querySelector(`[data-pane="${id}"]`)])
);
const stages = Object.fromEntries(
  paneIds.map((id) => [id, document.querySelector(`[data-stage="${id}"]`)])
);
const images = Object.fromEntries(
  paneIds.map((id) => [id, document.querySelector(`[data-image="${id}"]`)])
);
const empties = Object.fromEntries(
  paneIds.map((id) => [id, document.querySelector(`[data-empty="${id}"]`)])
);
const metas = {
  left: document.getElementById("left-meta"),
  right: document.getElementById("right-meta"),
};
const uploads = {
  left: document.getElementById("left-upload"),
  right: document.getElementById("right-upload"),
};

const zoomRange = document.getElementById("zoom-range");
const zoomValue = document.getElementById("zoom-value");
const zoomOutButton = document.getElementById("zoom-out");
const zoomInButton = document.getElementById("zoom-in");
const resetButton = document.getElementById("reset-button");
const swapButton = document.getElementById("swap-button");

const state = {
  view: {
    zoom: 1,
    centerX: 0.5,
    centerY: 0.5,
    minZoom: 1,
    maxZoom: 8,
  },
  images: {
    left: null,
    right: null,
  },
  interaction: {
    paneId: null,
    pointers: new Map(),
    pinchStartDistance: 0,
    pinchStartZoom: 1,
    lastMidpoint: null,
  },
  activePane: "left",
};

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function distanceBetween(pointA, pointB) {
  return Math.hypot(pointA.x - pointB.x, pointA.y - pointB.y);
}

function midpointBetween(pointA, pointB) {
  return {
    x: (pointA.x + pointB.x) / 2,
    y: (pointA.y + pointB.y) / 2,
  };
}

function getLoadedPaneIds() {
  return paneIds.filter((id) => Boolean(state.images[id]));
}

function getPrimaryPaneId() {
  if (state.images[state.activePane]) {
    return state.activePane;
  }

  return getLoadedPaneIds()[0] || "left";
}

function getMetrics(paneId, zoom = state.view.zoom) {
  const imageRecord = state.images[paneId];
  if (!imageRecord) {
    return null;
  }

  const stage = stages[paneId];
  const paneWidth = stage.clientWidth;
  const paneHeight = stage.clientHeight;

  if (!paneWidth || !paneHeight) {
    return null;
  }

  const baseScale = Math.min(paneWidth / imageRecord.width, paneHeight / imageRecord.height);
  const displayWidth = imageRecord.width * baseScale * zoom;
  const displayHeight = imageRecord.height * baseScale * zoom;
  const left = paneWidth / 2 - state.view.centerX * displayWidth;
  const top = paneHeight / 2 - state.view.centerY * displayHeight;

  return {
    paneWidth,
    paneHeight,
    displayWidth,
    displayHeight,
    left,
    top,
  };
}

function getCenterRange(paneId, zoom = state.view.zoom) {
  const metrics = getMetrics(paneId, zoom);
  if (!metrics) {
    return null;
  }

  const minX = metrics.displayWidth <= metrics.paneWidth
    ? 0.5
    : metrics.paneWidth / (2 * metrics.displayWidth);
  const maxX = metrics.displayWidth <= metrics.paneWidth ? 0.5 : 1 - minX;
  const minY = metrics.displayHeight <= metrics.paneHeight
    ? 0.5
    : metrics.paneHeight / (2 * metrics.displayHeight);
  const maxY = metrics.displayHeight <= metrics.paneHeight ? 0.5 : 1 - minY;

  return { minX, maxX, minY, maxY };
}

function clampSharedView() {
  const loaded = getLoadedPaneIds();
  state.view.zoom = clamp(state.view.zoom, state.view.minZoom, state.view.maxZoom);

  if (!loaded.length) {
    state.view.centerX = 0.5;
    state.view.centerY = 0.5;
    return;
  }

  let minX = 0;
  let maxX = 1;
  let minY = 0;
  let maxY = 1;

  for (const paneId of loaded) {
    const range = getCenterRange(paneId);
    if (!range) {
      continue;
    }

    minX = Math.max(minX, range.minX);
    maxX = Math.min(maxX, range.maxX);
    minY = Math.max(minY, range.minY);
    maxY = Math.min(maxY, range.maxY);
  }

  if (minX > maxX) {
    minX = 0.5;
    maxX = 0.5;
  }

  if (minY > maxY) {
    minY = 0.5;
    maxY = 0.5;
  }

  state.view.centerX = clamp(state.view.centerX, minX, maxX);
  state.view.centerY = clamp(state.view.centerY, minY, maxY);
}

function render() {
  clampSharedView();

  paneIds.forEach((paneId) => {
    const imageRecord = state.images[paneId];
    const pane = panes[paneId];
    const image = images[paneId];
    const empty = empties[paneId];

    if (!imageRecord) {
      pane.classList.remove("has-image");
      empty.hidden = false;
      image.removeAttribute("src");
      image.style.width = "0px";
      image.style.height = "0px";
      image.style.transform = "translate(0px, 0px)";
      metas[paneId].textContent = "尚未上传图片";
      return;
    }

    pane.classList.add("has-image");
    empty.hidden = false;
    metas[paneId].textContent = `${imageRecord.name} · ${imageRecord.width} × ${imageRecord.height}`;

    if (image.src !== imageRecord.url) {
      image.src = imageRecord.url;
    }

    const metrics = getMetrics(paneId);
    if (!metrics) {
      return;
    }

    image.style.width = `${metrics.displayWidth}px`;
    image.style.height = `${metrics.displayHeight}px`;
    image.style.transform = `translate(${metrics.left}px, ${metrics.top}px)`;
  });

  zoomRange.value = String(state.view.zoom);
  zoomValue.textContent = `${Math.round(state.view.zoom * 100)}%`;
}

function resetView() {
  state.view.zoom = 1;
  state.view.centerX = 0.5;
  state.view.centerY = 0.5;
  render();
}

function panBy(paneId, dx, dy) {
  const metrics = getMetrics(paneId);
  if (!metrics) {
    return;
  }

  state.view.centerX -= dx / metrics.displayWidth;
  state.view.centerY -= dy / metrics.displayHeight;
  render();
}

function zoomAtPoint(paneId, clientX, clientY, nextZoom) {
  const clampedZoom = clamp(nextZoom, state.view.minZoom, state.view.maxZoom);
  const currentMetrics = getMetrics(paneId, state.view.zoom);
  if (!currentMetrics) {
    return;
  }

  const rect = stages[paneId].getBoundingClientRect();
  const localX = clientX - rect.left;
  const localY = clientY - rect.top;
  const anchorX = (localX - currentMetrics.left) / currentMetrics.displayWidth;
  const anchorY = (localY - currentMetrics.top) / currentMetrics.displayHeight;

  state.view.zoom = clampedZoom;

  const nextMetrics = getMetrics(paneId, clampedZoom);
  if (!nextMetrics) {
    render();
    return;
  }

  state.view.centerX = (nextMetrics.paneWidth / 2 - localX) / nextMetrics.displayWidth + anchorX;
  state.view.centerY = (nextMetrics.paneHeight / 2 - localY) / nextMetrics.displayHeight + anchorY;
  render();
}

async function readImageFile(file) {
  const objectUrl = URL.createObjectURL(file);

  try {
    const dimensions = await new Promise((resolve, reject) => {
      const probe = new Image();
      probe.onload = () => resolve({ width: probe.naturalWidth, height: probe.naturalHeight });
      probe.onerror = reject;
      probe.src = objectUrl;
    });

    return {
      url: objectUrl,
      width: dimensions.width,
      height: dimensions.height,
    };
  } catch (error) {
    URL.revokeObjectURL(objectUrl);
    throw error;
  }
}

async function loadImageIntoPane(paneId, file) {
  if (!file || !file.type.startsWith("image/")) {
    return;
  }

  const next = await readImageFile(file);
  const previous = state.images[paneId];
  if (previous?.url) {
    URL.revokeObjectURL(previous.url);
  }

  state.images[paneId] = {
    name: file.name,
    url: next.url,
    width: next.width,
    height: next.height,
  };
  state.activePane = paneId;
  render();
}

function swapPanes() {
  const left = state.images.left;
  state.images.left = state.images.right;
  state.images.right = left;
  state.activePane = getPrimaryPaneId();
  render();
}

function handleFileSelection(paneId, fileList) {
  const file = Array.from(fileList || []).find((item) => item.type.startsWith("image/"));
  if (!file) {
    return;
  }

  loadImageIntoPane(paneId, file).catch(() => {
    window.alert("图片读取失败，请换一张图再试。");
  });
}

function resetInteraction() {
  state.interaction.paneId = null;
  state.interaction.pointers.clear();
  state.interaction.pinchStartDistance = 0;
  state.interaction.pinchStartZoom = state.view.zoom;
  state.interaction.lastMidpoint = null;
}

function syncSinglePointerSeed() {
  const [point] = state.interaction.pointers.values();
  if (!point) {
    return;
  }

  point.lastX = point.x;
  point.lastY = point.y;
}

function handlePointerDown(paneId, event) {
  if (!state.images[paneId]) {
    return;
  }

  state.activePane = paneId;
  const interaction = state.interaction;

  if (interaction.paneId && interaction.paneId !== paneId) {
    resetInteraction();
  }

  interaction.paneId = paneId;
  interaction.pointers.set(event.pointerId, {
    x: event.clientX,
    y: event.clientY,
    lastX: event.clientX,
    lastY: event.clientY,
  });

  if (interaction.pointers.size === 2) {
    const points = [...interaction.pointers.values()];
    interaction.pinchStartDistance = distanceBetween(points[0], points[1]);
    interaction.pinchStartZoom = state.view.zoom;
    interaction.lastMidpoint = midpointBetween(points[0], points[1]);
  }

  stages[paneId].setPointerCapture(event.pointerId);
}

function handlePointerMove(paneId, event) {
  const interaction = state.interaction;
  if (interaction.paneId !== paneId || !interaction.pointers.has(event.pointerId)) {
    return;
  }

  const point = interaction.pointers.get(event.pointerId);
  point.x = event.clientX;
  point.y = event.clientY;

  if (interaction.pointers.size === 1) {
    const dx = point.x - point.lastX;
    const dy = point.y - point.lastY;
    point.lastX = point.x;
    point.lastY = point.y;
    panBy(paneId, dx, dy);
    return;
  }

  if (interaction.pointers.size >= 2) {
    const points = [...interaction.pointers.values()];
    const midpoint = midpointBetween(points[0], points[1]);
    const distance = distanceBetween(points[0], points[1]);

    if (!interaction.pinchStartDistance) {
      interaction.pinchStartDistance = distance;
      interaction.pinchStartZoom = state.view.zoom;
      interaction.lastMidpoint = midpoint;
      return;
    }

    const targetZoom = interaction.pinchStartZoom * (distance / interaction.pinchStartDistance);
    zoomAtPoint(paneId, midpoint.x, midpoint.y, targetZoom);

    if (interaction.lastMidpoint) {
      panBy(paneId, midpoint.x - interaction.lastMidpoint.x, midpoint.y - interaction.lastMidpoint.y);
    }

    interaction.lastMidpoint = midpoint;
  }
}

function handlePointerEnd(paneId, event) {
  const interaction = state.interaction;
  if (interaction.paneId !== paneId) {
    return;
  }

  interaction.pointers.delete(event.pointerId);

  if (!interaction.pointers.size) {
    resetInteraction();
    return;
  }

  if (interaction.pointers.size === 1) {
    interaction.pinchStartDistance = 0;
    interaction.pinchStartZoom = state.view.zoom;
    interaction.lastMidpoint = null;
    syncSinglePointerSeed();
  }
}

paneIds.forEach((paneId) => {
  uploads[paneId].addEventListener("change", (event) => {
    handleFileSelection(paneId, event.target.files);
    event.target.value = "";
  });

  panes[paneId].addEventListener("dragover", (event) => {
    event.preventDefault();
    panes[paneId].classList.add("dragging");
  });

  panes[paneId].addEventListener("dragleave", (event) => {
    if (event.currentTarget.contains(event.relatedTarget)) {
      return;
    }
    panes[paneId].classList.remove("dragging");
  });

  panes[paneId].addEventListener("drop", (event) => {
    event.preventDefault();
    panes[paneId].classList.remove("dragging");
    handleFileSelection(paneId, event.dataTransfer.files);
  });

  stages[paneId].addEventListener(
    "wheel",
    (event) => {
      if (!state.images[paneId]) {
        return;
      }

      event.preventDefault();
      state.activePane = paneId;
      const scaleFactor = event.deltaY > 0 ? 1 / 1.08 : 1.08;
      zoomAtPoint(paneId, event.clientX, event.clientY, state.view.zoom * scaleFactor);
    },
    { passive: false }
  );

  stages[paneId].addEventListener("pointerdown", (event) => {
    handlePointerDown(paneId, event);
  });
  stages[paneId].addEventListener("pointermove", (event) => {
    handlePointerMove(paneId, event);
  });
  stages[paneId].addEventListener("pointerup", (event) => {
    handlePointerEnd(paneId, event);
  });
  stages[paneId].addEventListener("pointercancel", (event) => {
    handlePointerEnd(paneId, event);
  });
  stages[paneId].addEventListener("pointerleave", (event) => {
    if (event.buttons === 0) {
      handlePointerEnd(paneId, event);
    }
  });
});

zoomRange.addEventListener("input", () => {
  const paneId = getPrimaryPaneId();
  const rect = stages[paneId].getBoundingClientRect();
  zoomAtPoint(paneId, rect.left + rect.width / 2, rect.top + rect.height / 2, Number(zoomRange.value));
});

zoomOutButton.addEventListener("click", () => {
  const paneId = getPrimaryPaneId();
  const rect = stages[paneId].getBoundingClientRect();
  zoomAtPoint(paneId, rect.left + rect.width / 2, rect.top + rect.height / 2, state.view.zoom / 1.15);
});

zoomInButton.addEventListener("click", () => {
  const paneId = getPrimaryPaneId();
  const rect = stages[paneId].getBoundingClientRect();
  zoomAtPoint(paneId, rect.left + rect.width / 2, rect.top + rect.height / 2, state.view.zoom * 1.15);
});

resetButton.addEventListener("click", resetView);
swapButton.addEventListener("click", swapPanes);
window.addEventListener("resize", render);
window.addEventListener("beforeunload", () => {
  paneIds.forEach((paneId) => {
    const imageRecord = state.images[paneId];
    if (imageRecord?.url) {
      URL.revokeObjectURL(imageRecord.url);
    }
  });
});

render();
