import { ANNIVERSARY_CONFIG, DEFAULT_MEMORIES } from '../memories.js';

const META_STORAGE_KEY = 'anni_2y_memories_meta_v6';
const CONFIG_STORAGE_KEY = 'anni_2y_anniv_config_v3';
const DB_NAME = 'anni_2y_photos_db';
const STORE_NAME = 'photos';

function openPhotoDB() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      resolve(null);
      return;
    }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbGetAllPhotos() {
  const db = await openPhotoDB();
  if (!db) return {};
  return new Promise((resolve) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const out = {};
    const req = store.openCursor();
    req.onsuccess = (e) => {
      const cursor = e.target.result;
      if (cursor) {
        out[cursor.key] = cursor.value;
        cursor.continue();
      } else {
        resolve(out);
      }
    };
    req.onerror = () => resolve({});
  });
}

async function idbSetPhoto(index, dataUrl) {
  const db = await openPhotoDB();
  if (!db) return;
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(dataUrl, String(index));
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function idbDeletePhoto(index) {
  const db = await openPhotoDB();
  if (!db) return;
  return new Promise((resolve) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(String(index));
    tx.oncomplete = () => resolve();
    tx.onerror = () => resolve();
  });
}

function loadImageElement(url) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

export function generatePixelPlaceholder(index, color = '#FF6B8B') {
  const canvas = document.createElement('canvas');
  canvas.width = 96;
  canvas.height = 72;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  const skies = ['#2D1B4E', '#48286B', '#7A3E7C', '#C86B85', '#F3A683'];
  skies.forEach((c, i) => {
    ctx.fillStyle = c;
    ctx.fillRect(0, i * 10, 96, 11);
  });

  ctx.fillStyle = '#3B2336';
  ctx.fillRect(0, 50, 96, 22);
  ctx.fillStyle = '#5C3A47';
  ctx.fillRect(0, 50, 96, 3);

  ctx.fillStyle = '#FFF3C4';
  for (const [sx, sy] of [[12, 8], [28, 15], [46, 6], [68, 12], [82, 7]]) {
    ctx.fillRect(sx, sy, 2, 2);
  }

  ctx.fillStyle = color;
  ctx.fillRect(45, 24, 2, 2);
  ctx.fillRect(49, 24, 2, 2);
  ctx.fillRect(44, 26, 8, 2);
  ctx.fillRect(45, 28, 6, 2);
  ctx.fillRect(47, 30, 2, 2);

  ctx.fillStyle = 'rgba(45, 27, 46, 0.8)';
  ctx.fillRect(4, 55, 88, 13);
  ctx.fillStyle = '#FFD166';
  ctx.font = 'bold 8px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`KY NIEM #${index}`, 48, 62);

  return canvas.toDataURL('image/png');
}

export class MemoryStore {
  constructor() {
    this.config = { ...ANNIVERSARY_CONFIG };
    this.memories = DEFAULT_MEMORIES.map((m) => ({
      ...m,
      photoUrl: null,
      placeholderUrl: null,
      imageElement: null,
      photoSource: 'placeholder'
    }));
  }

  async init() {
    this.loadSavedMetadata();

    // 1. Discover real uploaded photos from /api/photos
    let apiData = null;
    try {
      const resp = await fetch('/api/photos');
      if (resp.ok) {
        apiData = await resp.json();
      }
    } catch {
      apiData = null;
    }

    if (apiData && (apiData.byFilename || apiData.items)) {
      const byFilename = apiData.byFilename || {};
      const items = apiData.items || [];

      for (const mem of this.memories) {
        if (mem.filename && byFilename[mem.filename]) {
          mem.photoUrl = byFilename[mem.filename];
          mem.photoSource = 'folder';
        } else if (items[mem.index - 1]) {
          mem.photoUrl = items[mem.index - 1].url;
          mem.photoSource = 'folder';
        }
      }
    }

    // Fallback: if any memory still lacks photoUrl (e.g. static host or stale server), probe filename directly
    await Promise.all(
      this.memories.map(async (mem) => {
        if (!mem.photoUrl && mem.filename) {
          const url = `assets/photos/${encodeURIComponent(mem.filename)}`;
          const img = await loadImageElement(url);
          if (img) {
            mem.photoUrl = url;
            mem.imageElement = img;
            mem.photoSource = 'folder';
          }
        }
      })
    );

    // 2. Apply any custom IndexedDB overrides
    const uploaded = await idbGetAllPhotos();
    for (const mem of this.memories) {
      if (uploaded[String(mem.index)]) {
        mem.photoUrl = uploaded[String(mem.index)];
        mem.photoSource = 'uploaded';
      }
      mem.placeholderUrl = generatePixelPlaceholder(mem.index, mem.color);
    }

    // 3. Preload all display images so the Pixel Clip plays smoothly without pop-in
    await Promise.all(
      this.memories.map(async (mem) => {
        const src = mem.photoUrl || mem.placeholderUrl;
        if (!mem.imageElement || mem.imageElement.src !== src) {
          const loaded = await loadImageElement(src);
          mem.imageElement = loaded || (await loadImageElement(mem.placeholderUrl));
        }
      })
    );
  }

  loadSavedMetadata() {
    try {
      const rawCfg = localStorage.getItem(CONFIG_STORAGE_KEY);
      if (rawCfg) {
        Object.assign(this.config, JSON.parse(rawCfg));
      }
      const rawMeta = localStorage.getItem(META_STORAGE_KEY);
      if (rawMeta) {
        const parsed = JSON.parse(rawMeta);
        for (const mem of this.memories) {
          const saved = parsed[mem.index];
          if (saved) {
            if (saved.title) mem.title = saved.title;
            if (saved.date) mem.date = saved.date;
            if (saved.caption) mem.caption = saved.caption;
          }
        }
      }
    } catch {
      // Ignore malformed storage
    }
  }

  saveMetadata() {
    const metaMap = {};
    for (const mem of this.memories) {
      metaMap[mem.index] = {
        title: mem.title,
        date: mem.date,
        caption: mem.caption
      };
    }
    localStorage.setItem(META_STORAGE_KEY, JSON.stringify(metaMap));
    localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(this.config));
  }

  getMemory(index) {
    return this.memories.find((m) => m.index === index) || this.memories[0];
  }

  getDisplayPhoto(index) {
    const mem = this.getMemory(index);
    return mem.photoUrl || mem.placeholderUrl;
  }

  async setCustomPhoto(index, file) {
    const dataUrl = await compressImageFile(file, 1280);
    await idbSetPhoto(index, dataUrl);
    const mem = this.getMemory(index);
    mem.photoUrl = dataUrl;
    mem.photoSource = 'uploaded';
    mem.imageElement = await loadImageElement(dataUrl);
    return mem;
  }

  async clearCustomPhoto(index) {
    await idbDeletePhoto(index);
    const mem = this.getMemory(index);
    mem.photoUrl = null;
    mem.photoSource = 'placeholder';
    try {
      const resp = await fetch('/api/photos');
      if (resp.ok) {
        const data = await resp.json();
        const url =
          (mem.filename && data.byFilename?.[mem.filename]) ||
          data.items?.[mem.index - 1]?.url;
        if (url) {
          mem.photoUrl = url;
          mem.photoSource = 'folder';
        }
      }
    } catch {
      // ignore
    }
    mem.imageElement = await loadImageElement(mem.photoUrl || mem.placeholderUrl);
  }
}

function compressImageFile(file, maxDim = 1280) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.9));
      };
      img.onerror = reject;
      img.src = reader.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}
