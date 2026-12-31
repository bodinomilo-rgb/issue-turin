// Opens a PDF and draws its pages on demand. Only the parts of the file
// that are needed get downloaded, when the host supports it.
import * as pdfjs from '../lib/pdf.min.js';
const here = p => new URL(p, import.meta.url).href;
pdfjs.GlobalWorkerOptions.workerSrc = here('../lib/pdf.worker.min.js');

export async function openPdf(url) {
  const doc = await pdfjs.getDocument({
    url, disableAutoFetch: true, disableStream: true,
    standardFontDataUrl: here('../lib/standard_fonts/'), isEvalSupported: false
  }).promise;
  const first = (await doc.getPage(1)).getViewport({ scale: 1 });
  return {
    url, count: doc.numPages, ratio: first.width / first.height,
    async draw(n, width) {
      const page = await doc.getPage(n);
      const v = page.getViewport({ scale: 1 });
      const c = document.createElement('canvas');
      c.width = Math.round(width);
      c.height = Math.round(width / this.ratio);
      const g = c.getContext('2d');
      g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
      // A page with another shape is centred, not stretched
      const s = Math.min(c.width / v.width, c.height / v.height);
      const viewport = page.getViewport({ scale: s,
        offsetX: (c.width - v.width * s) / 2, offsetY: (c.height - v.height * s) / 2 });
      await page.render({ canvasContext: g, viewport }).promise;
      page.cleanup();
      return c;
    },
    close() { doc.destroy(); }
  };
}

// Used when no PDF is there yet: a cover and blank pages.
export function blankMagazine(title) {
  return {
    url: '', count: 8, ratio: .75,
    async draw(n, w) {
      const c = document.createElement('canvas'), h = Math.round(w / .75);
      c.width = w; c.height = h;
      const g = c.getContext('2d');
      g.fillStyle = '#f2e6c9'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#000';
      if (n === 1 || n === 8) {
        g.beginPath(); g.arc(w / 2, h * .8, w * .4, Math.PI, 0); g.fill();
        g.font = `900 ${w * .13}px "Fraunces Display", serif`;
        if (n === 1) { g.fillText('Pantofola', w * .06, w * .19, w * .88);
          g.font = `700 ${w * .055}px "Fraunces Text", serif`; g.fillText(title + '. Cover to come.', w * .06, h * .94, w * .88); }
      }
      return c;
    },
    close() {}
  };
}
