import { getDocument, GlobalWorkerOptions } from '../vendor/pdfjs/pdf.mjs';

GlobalWorkerOptions.workerSrc = new URL('../vendor/pdfjs/pdf.worker.mjs', import.meta.url).href;

// Apenas cópias dos cinco PDFs já vinculados publicamente no aplicativo.
// Não aceita URLs arbitrárias nem acessa o repositório privado do acervo.
const files = {
  'LrqcyXUUhyWbWslV.pdf': { lang: 'pt', path: 'pdfs/LrqcyXUUhyWbWslV.pdf' },
  'ElRVhLncfDSLYHCB.pdf': { lang: 'en', path: 'pdfs/ElRVhLncfDSLYHCB.pdf' },
  'WvkVKaMkDUMoxSZZ.pdf': { lang: 'fr', path: 'pdfs/WvkVKaMkDUMoxSZZ.pdf' },
  'vZYlEGscuzlBLpZO.pdf': { lang: 'es', path: 'pdfs/vZYlEGscuzlBLpZO.pdf' },
  'ryMSWFswjdXSOuzL.pdf': { lang: 'it', path: 'pdfs/ryMSWFswjdXSOuzL.pdf' },
};
const texts = {
  pt: { loading: 'Carregando PDF…', ready: 'PDF pronto para leitura', error: 'Não foi possível carregar o PDF. Use o botão Download do site.', previous: 'Página anterior', next: 'Próxima página', fit: 'Ajustar à largura', preview: 'Pré-visualização PDF' },
  en: { loading: 'Loading PDF…', ready: 'PDF ready to read', error: 'Unable to load PDF. Use the Download button on the website.', previous: 'Previous page', next: 'Next page', fit: 'Fit to width', preview: 'PDF preview' },
  fr: { loading: 'Chargement du PDF…', ready: 'PDF prêt à lire', error: 'Impossible de charger le PDF. Utilisez le bouton de téléchargement du site.', previous: 'Page précédente', next: 'Page suivante', fit: 'Ajuster à la largeur', preview: 'Aperçu du PDF' },
  es: { loading: 'Cargando PDF…', ready: 'PDF listo para leer', error: 'No se pudo cargar el PDF. Utilice el botón de descarga del sitio.', previous: 'Página anterior', next: 'Página siguiente', fit: 'Ajustar al ancho', preview: 'Vista previa del PDF' },
  it: { loading: 'Caricamento PDF…', ready: 'PDF pronto per la lettura', error: 'Impossibile caricare il PDF. Utilizza il pulsante di download del sito.', previous: 'Pagina precedente', next: 'Pagina successiva', fit: 'Adatta alla larghezza', preview: 'Anteprima PDF' },
};
const canvas = document.getElementById('pdf-page');
const viewportElement = document.getElementById('viewport');
const status = document.getElementById('status');
const previous = document.getElementById('previous');
const next = document.getElementById('next');
const zoom = document.getElementById('zoom');
let pdf;
let pageNumber = 1;
let rendering = false;
let pendingResize = false;
let copy = texts.pt;

function controls() {
  previous.disabled = rendering || !pdf || pageNumber <= 1;
  next.disabled = rendering || !pdf || pageNumber >= pdf.numPages;
  zoom.disabled = rendering || !pdf;
}

async function render(number) {
  if (!pdf || rendering) return;
  rendering = true;
  controls();
  status.textContent = copy.loading;
  try {
    const page = await pdf.getPage(number);
    const base = page.getViewport({ scale: 1 });
    const availableWidth = Math.max(100, viewportElement.clientWidth - 18);
    const scale = zoom.value === 'auto' ? availableWidth / base.width : Number(zoom.value);
    const view = page.getViewport({ scale });
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.ceil(view.width * ratio);
    canvas.height = Math.ceil(view.height * ratio);
    canvas.style.width = `${view.width}px`;
    canvas.style.height = `${view.height}px`;
    await page.render({ canvasContext: canvas.getContext('2d'), viewport: view, transform: ratio === 1 ? null : [ratio, 0, 0, ratio, 0, 0], background: '#ffffff' }).promise;
    pageNumber = number;
    document.getElementById('page-number').textContent = String(number);
    canvas.hidden = false;
    canvas.dataset.page = String(number);
    canvas.dataset.ready = 'true';
    status.textContent = copy.ready;
    viewportElement.scrollTo(0, 0);
  } catch (error) {
    console.error('PDF preview:', error);
    status.textContent = copy.error;
  } finally {
    rendering = false;
    controls();
    if (pendingResize) {
      pendingResize = false;
      void render(pageNumber);
    }
  }
}

previous.addEventListener('click', () => void render(pageNumber - 1));
next.addEventListener('click', () => void render(pageNumber + 1));
zoom.addEventListener('change', () => void render(pageNumber));
let resizeTimeout;
new ResizeObserver(() => {
  clearTimeout(resizeTimeout);
  resizeTimeout = setTimeout(() => {
    if (!pdf || zoom.value !== 'auto') return;
    if (rendering) pendingResize = true;
    else void render(pageNumber);
  }, 120);
}).observe(viewportElement);

try {
  const raw = new URLSearchParams(location.search).get('file');
  const original = new URL(raw);
  const filename = original.pathname.split('/').pop();
  const file = files[filename];
  if (original.origin !== 'https://files.manuscdn.com' || original.pathname !== `/user_upload_by_module/session_file/310419663028456038/${filename}` || !file) throw new Error('PDF não autorizado');
  copy = texts[file.lang];
  document.documentElement.lang = file.lang === 'pt' ? 'pt-BR' : file.lang;
  document.title = `${copy.preview} — FinOps e SRE`;
  status.textContent = copy.loading;
  canvas.setAttribute('aria-label', copy.preview);
  previous.setAttribute('aria-label', copy.previous);
  previous.title = copy.previous;
  next.setAttribute('aria-label', copy.next);
  next.title = copy.next;
  zoom.options[0].textContent = copy.fit;
  pdf = await getDocument({
    url: new URL(file.path, location.href).href,
    cMapUrl: new URL('../vendor/pdfjs/cmaps/', import.meta.url).href,
    cMapPacked: true,
    standardFontDataUrl: new URL('../vendor/pdfjs/standard_fonts/', import.meta.url).href,
    wasmUrl: new URL('../vendor/pdfjs/wasm/', import.meta.url).href,
    isEvalSupported: false,
  }).promise;
  document.getElementById('page-count').textContent = String(pdf.numPages);
  await render(1);
} catch (error) {
  console.error('PDF preview:', error);
  status.textContent = copy.error;
  controls();
}
