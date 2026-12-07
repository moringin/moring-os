(function () {
  const rootStyle = document.documentElement.style;

  function clearAccent() {
    ["--inv-bg", "--inv-fg", "--border-strong", "--surface-hover", "--border"].forEach((k) => rootStyle.removeProperty(k));
  }

  function rgbToHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    let h = 0, s = 0, l = (max + min) / 2;
    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
      else if (max === g) h = ((b - r) / d + 2) / 6;
      else h = ((r - g) / d + 4) / 6;
    }
    return [h, s, l];
  }

  function hslToRgb(h, s, l) {
    const hue2rgb = (p, q, t) => {
      if (t < 0) t += 1; if (t > 1) t -= 1;
      if (t < 1 / 6) return p + (q - p) * 6 * t;
      if (t < 1 / 2) return q;
      if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
      return p;
    };
    let r, g, b;
    if (s === 0) { r = g = b = l; }
    else {
      const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
      const p = 2 * l - q;
      r = hue2rgb(p, q, h + 1 / 3);
      g = hue2rgb(p, q, h);
      b = hue2rgb(p, q, h - 1 / 3);
    }
    return [Math.round(r * 255), Math.round(g * 255), Math.round(b * 255)];
  }

  function applyColor(r, g, b) {
    const isLight = document.body.dataset.theme === "light";
    let [h, s, l] = rgbToHsl(r, g, b);
    // Keep neutral monochrome if wallpaper itself is B&W
    if (s < 0.08) { clearAccent(); return; }
    s = Math.min(0.88, Math.max(0.42, s));
    l = isLight ? Math.min(0.46, Math.max(0.32, l)) : Math.min(0.68, Math.max(0.54, l));
    const [ar, ag, ab] = hslToRgb(h, s, l);
    const yiq = (ar * 299 + ag * 587 + ab * 114) / 1000;
    const fg = yiq >= 150 ? "#000000" : "#ffffff";

    rootStyle.setProperty("--inv-bg", `rgb(${ar}, ${ag}, ${ab})`);
    rootStyle.setProperty("--inv-fg", fg);
    rootStyle.setProperty("--border-strong", `rgba(${ar}, ${ag}, ${ab}, 0.62)`);
    rootStyle.setProperty("--border", `rgba(${ar}, ${ag}, ${ab}, 0.24)`);
    rootStyle.setProperty("--surface-hover", `rgba(${ar}, ${ag}, ${ab}, 0.16)`);
  }

  let cachedRgb = null;
  let lastSrc = "";

  function syncFromWallpaper() {
    const wall = document.getElementById("wall-layer");
    if (!wall) return;
    const bg = wall.style.backgroundImage || "";
    const m = bg.match(/url\(["']?([^"')]+)["']?\)/);
    if (!m) {
      lastSrc = "";
      cachedRgb = null;
      clearAccent();
      return;
    }
    const src = m[1];
    if (src === lastSrc && cachedRgb) {
      applyColor(cachedRgb[0], cachedRgb[1], cachedRgb[2]);
      return;
    }
    lastSrc = src;
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        const c = document.createElement("canvas");
        c.width = 48; c.height = 48;
        const ctx = c.getContext("2d");
        ctx.drawImage(img, 0, 0, 48, 48);
        const data = ctx.getImageData(0, 0, 48, 48).data;
        let bestR = 0, bestG = 0, bestB = 0, bestW = 0;
        for (let i = 0; i < data.length; i += 4) {
          const r = data[i], g = data[i + 1], b = data[i + 2];
          const [_, s, l] = rgbToHsl(r, g, b);
          if (l < 0.12 || l > 0.9) continue;
          const weight = 0.2 + s * s * 3.2;
          bestR += r * weight;
          bestG += g * weight;
          bestB += b * weight;
          bestW += weight;
        }
        if (bestW > 0) {
          cachedRgb = [Math.round(bestR / bestW), Math.round(bestG / bestW), Math.round(bestB / bestW)];
          applyColor(cachedRgb[0], cachedRgb[1], cachedRgb[2]);
        } else {
          clearAccent();
        }
      } catch (_) {
        clearAccent();
      }
    };
    img.src = src;
  }

  window.addEventListener("DOMContentLoaded", () => {
    const wall = document.getElementById("wall-layer");
    if (wall) {
      new MutationObserver(syncFromWallpaper).observe(wall, { attributes: true, attributeFilter: ["style"] });
    }
    new MutationObserver(syncFromWallpaper).observe(document.body, { attributes: true, attributeFilter: ["data-theme"] });
    setTimeout(syncFromWallpaper, 120);
  });
})();