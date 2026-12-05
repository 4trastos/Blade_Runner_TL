'use strict';
// ═══════════════════════════════════════════════════════════════
// MEDIA — carga de fotos y vídeos.
// En la app (Electron) se copian a la carpeta de datos del usuario y
// se recuerdan. En un navegador normal se usan URLs temporales.
// ═══════════════════════════════════════════════════════════════
const Media = {
  isApp: !!(window.br42 && window.br42.isApp),
  KEY: 'br42-media',

  _temp: [], // archivos de esta sesión en modo navegador (no se guardan)
  saved() {
    try { return JSON.parse(localStorage.getItem(this.KEY)) || []; } catch (e) { return []; }
  },
  all() { return this.saved().concat(this._temp); },
  saveAll(list) {
    this._temp = list.filter((m) => m.temp);
    try { localStorage.setItem(this.KEY, JSON.stringify(list.filter((m) => !m.temp))); } catch (e) { /* sin almacenamiento */ }
  },
  list(module) { return this.all().filter((m) => m.module === module); },
  add(item) {
    const list = this.all();
    list.push(item);
    this.saveAll(list);
    if (typeof archiveRender === 'function') archiveRender();
    return item;
  },
  async remove(url) {
    const list = this.all();
    const item = list.find((m) => m.url === url);
    if (item && this.isApp && !item.temp) await window.br42.removeMedia(url);
    if (item && item.temp) URL.revokeObjectURL(url);
    this.saveAll(list.filter((m) => m.url !== url));
    if (typeof archiveRender === 'function') archiveRender();
  },

  // Abre el selector de archivos. kind: 'image' | 'video' | 'any'
  async pick(module, kind = 'any') {
    let res;
    if (this.isApp) {
      res = await window.br42.pickMedia(module, kind);
    } else {
      res = await new Promise((resolve) => {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = kind === 'image' ? 'image/*' : kind === 'video' ? 'video/*' : 'image/*,video/*';
        input.onchange = () => resolve(input.files[0] ? this.fromFileTemp(input.files[0]) : null);
        input.click();
      });
    }
    if (!res || res.error) { if (res && res.error) toast(res.error); return null; }
    return this.add({ ...res, module, added: Date.now() });
  },

  fromFileTemp(file) {
    const type = file.type.startsWith('video') ? 'video' : file.type.startsWith('image') ? 'image' : null;
    if (!type) return { error: 'FORMATO NO SOPORTADO' };
    return { url: URL.createObjectURL(file), name: file.name, type, temp: true };
  },

  // Archivo arrastrado y soltado
  async importDropped(file, module) {
    let res = this.isApp ? await window.br42.importFile(file, module) : this.fromFileTemp(file);
    if (!res || res.error) { toast(res ? res.error : 'ERROR'); return null; }
    return this.add({ ...res, module, added: Date.now() });
  },

  loadImage(url) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('No se pudo cargar la imagen'));
      img.src = url;
    });
  }
};

// Aviso breve en pantalla
let _toastTimer = null;
function toast(msg) {
  const t = document.getElementById('toast');
  if (!t) return;
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(_toastTimer);
  _toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
}

// ─── Arrastrar y soltar sobre cualquier elemento con data-drop ───
const DropHandlers = {}; // module -> async fn(item)
(function setupDrop() {
  let depth = 0;
  const overlay = () => document.getElementById('drop-overlay');
  const targetFromEvent = (e) => {
    const el = e.target.closest && e.target.closest('[data-drop]');
    if (el && el.offsetParent !== null) return el;
    return document.querySelector('.module.active [data-drop]');
  };
  window.addEventListener('dragenter', (e) => {
    if (!e.dataTransfer || !Array.from(e.dataTransfer.types).includes('Files')) return;
    depth++;
    const t = targetFromEvent(e);
    if (!t) return;
    document.getElementById('drop-label').textContent = t.dataset.dropLabel || 'SUELTA EL ARCHIVO';
    overlay().classList.add('show');
  });
  window.addEventListener('dragleave', () => { depth = Math.max(0, depth - 1); if (!depth) overlay().classList.remove('show'); });
  window.addEventListener('dragover', (e) => e.preventDefault());
  window.addEventListener('drop', async (e) => {
    e.preventDefault();
    depth = 0; overlay().classList.remove('show');
    const t = targetFromEvent(e);
    const file = e.dataTransfer.files && e.dataTransfer.files[0];
    if (!t || !file) { toast('ESTE MÓDULO NO ACEPTA ARCHIVOS'); return; }
    const module = t.dataset.drop;
    const item = await Media.importDropped(file, module);
    if (item && DropHandlers[module]) DropHandlers[module](item);
    else if (item) toast('ARCHIVO GUARDADO EN EL ARCHIVO');
  });
})();
