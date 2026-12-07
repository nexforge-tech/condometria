import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';

export interface PdfExportOptions {
  filename: string;
  orientation?: 'portrait' | 'landscape';
  headerTitle?: string;
  headerSubtitle?: string;
  footerLabel?: string;
  scale?: number;
}

const COLOR_STYLE_PROPS: readonly string[] = [
  'color',
  'backgroundColor',
  'backgroundImage',
  'borderTopColor',
  'borderRightColor',
  'borderBottomColor',
  'borderLeftColor',
  'outlineColor',
  'textDecorationColor',
  'columnRuleColor',
  'caretColor',
  'fill',
  'stroke',
  'stopColor',
  'floodColor',
  'lightingColor',
  'boxShadow',
  'textShadow',
];

const UNSUPPORTED_COLOR_REGEX = /\b(oklch|oklab|lab|lch|color-mix|color)\s*\(/i;
const UNSUPPORTED_COLOR_START_REGEX = /\b(oklch|oklab|lab|lch|color-mix|color)\s*\(/gi;

function camelToKebab(prop: string): string {
  return prop.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`);
}

function createColorResolver() {
  const cache = new Map<string, string>();
  const canvas = document.createElement('canvas');
  canvas.width = 1;
  canvas.height = 1;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });

  const resolveSingleColor = (expr: string): string => {
    const cached = cache.get(expr);
    if (cached) return cached;
    if (!ctx) return expr;

    try {
      ctx.fillStyle = '#010203';
      ctx.fillStyle = expr;
      const test1 = ctx.fillStyle;

      ctx.fillStyle = '#040506';
      ctx.fillStyle = expr;
      const test2 = ctx.fillStyle;

      if (test1 !== test2) {
        // Browser could not parse expression directly; fallback safely
        return expr;
      }

      ctx.clearRect(0, 0, 1, 1);
      ctx.fillStyle = expr;
      ctx.fillRect(0, 0, 1, 1);
      const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
      const resolved =
        a === 255
          ? `rgb(${r}, ${g}, ${b})`
          : a === 0
          ? 'rgba(0, 0, 0, 0)'
          : `rgba(${r}, ${g}, ${b}, ${Number((a / 255).toFixed(3))})`;

      cache.set(expr, resolved);
      return resolved;
    } catch {
      return expr;
    }
  };

  return (cssText: string): string => {
    if (!cssText || !UNSUPPORTED_COLOR_REGEX.test(cssText)) {
      return cssText;
    }

    let result = '';
    let lastIndex = 0;
    UNSUPPORTED_COLOR_START_REGEX.lastIndex = 0;
    let match: RegExpExecArray | null;

    while ((match = UNSUPPORTED_COLOR_START_REGEX.exec(cssText)) !== null) {
      const start = match.index;
      if (start < lastIndex) continue;

      const openParenIdx = cssText.indexOf('(', start);
      if (openParenIdx === -1) break;

      let depth = 1;
      let cursor = openParenIdx + 1;
      while (cursor < cssText.length && depth > 0) {
        const ch = cssText[cursor];
        if (ch === '(') depth++;
        else if (ch === ')') depth--;
        cursor++;
      }

      if (depth !== 0) break;

      const fullExpr = cssText.slice(start, cursor);
      const resolved = resolveSingleColor(fullExpr);

      result += cssText.slice(lastIndex, start) + resolved;
      lastIndex = cursor;
      UNSUPPORTED_COLOR_START_REGEX.lastIndex = cursor;
    }

    result += cssText.slice(lastIndex);
    return result;
  };
}

function collectLiveComputedColors(root: HTMLElement): Map<string, Record<string, string>> {
  const resolveColors = createColorResolver();
  const styleMap = new Map<string, Record<string, string>>();
  const allElements: Element[] = [root, ...Array.from(root.querySelectorAll('*'))];

  allElements.forEach((el, idx) => {
    const cid = String(idx);
    el.setAttribute('data-pdf-cid', cid);

    const computed = window.getComputedStyle(el);
    const overrides: Record<string, string> = {};

    for (const prop of COLOR_STYLE_PROPS) {
      const value = computed.getPropertyValue(camelToKebab(prop));
      if (value && UNSUPPORTED_COLOR_REGEX.test(value)) {
        overrides[camelToKebab(prop)] = resolveColors(value);
      }
    }

    if (Object.keys(overrides).length > 0) {
      styleMap.set(cid, overrides);
    }
  });

  return styleMap;
}

function clearLiveCidAttributes(root: HTMLElement): void {
  root.removeAttribute('data-pdf-cid');
  root.querySelectorAll('[data-pdf-cid]').forEach((el) => {
    el.removeAttribute('data-pdf-cid');
  });
}

function sanitizeClonedDocument(
  clonedDoc: Document,
  clonedRoot: HTMLElement,
  styleMap: Map<string, Record<string, string>>
): void {
  const resolveColors = createColorResolver();

  // Resolve Tailwind v4 :root CSS variables that use oklch/oklab/lch/lab
  const rootComputed = window.getComputedStyle(document.documentElement);
  for (let i = 0; i < rootComputed.length; i++) {
    const propName = rootComputed[i];
    if (propName.startsWith('--')) {
      const val = rootComputed.getPropertyValue(propName);
      if (val && UNSUPPORTED_COLOR_REGEX.test(val)) {
        clonedDoc.documentElement.style.setProperty(propName, resolveColors(val));
      }
    }
  }

  // Sanitize inline <style> blocks against unsupported color functions without var()
  clonedDoc.querySelectorAll('style').forEach((styleTag) => {
    const text = styleTag.textContent;
    if (text && UNSUPPORTED_COLOR_REGEX.test(text)) {
      styleTag.textContent = resolveColors(text);
    }
  });

  // Apply pre-computed sRGB color overrides element by element
  const clonedElements: Element[] = [
    clonedRoot,
    ...Array.from(clonedRoot.querySelectorAll('[data-pdf-cid]')),
  ];

  clonedElements.forEach((el) => {
    const cid = el.getAttribute('data-pdf-cid');
    if (!cid) return;

    const overrides = styleMap.get(cid);
    if (overrides && 'style' in el) {
      const htmlEl = el as HTMLElement;
      Object.entries(overrides).forEach(([cssProp, cssVal]) => {
        htmlEl.style.setProperty(cssProp, cssVal, 'important');
      });
    }
  });

  // Ensure scrollable table wrappers expand cleanly without clipping columns
  clonedRoot.querySelectorAll('.overflow-x-auto').forEach((wrapper) => {
    if (wrapper instanceof HTMLElement) {
      wrapper.style.overflowX = 'visible';
    }
  });

  // Neutralize hover/transition artifacts and keep crisp sheet border
  clonedRoot.style.boxShadow = 'none';
}

export async function exportElementToPdf(
  element: HTMLElement,
  options: PdfExportOptions
): Promise<void> {
  const {
    filename,
    orientation = 'portrait',
    headerTitle,
    headerSubtitle,
    footerLabel = 'CondoMetria · Gestão de Medição Individualizada',
    scale = 2,
  } = options;

  const styleMap = collectLiveComputedColors(element);

  let canvas: HTMLCanvasElement;
  try {
    canvas = await html2canvas(element, {
      scale,
      useCORS: true,
      allowTaint: false,
      backgroundColor: '#ffffff',
      logging: false,
      ignoreElements: (el) =>
        el.classList?.contains('no-print') || el.getAttribute?.('data-pdf-ignore') === 'true',
      onclone: (clonedDoc, clonedElement) => {
        if (clonedElement instanceof HTMLElement) {
          sanitizeClonedDocument(clonedDoc, clonedElement, styleMap);
        }
      },
    });
  } finally {
    clearLiveCidAttributes(element);
  }

  const pdf = new jsPDF({
    orientation,
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const marginX = 10;
  const marginBottom = 11;
  const headerBlockHeight = headerTitle ? (headerSubtitle ? 15 : 10) : 0;
  const marginTop = 10 + headerBlockHeight;

  const usableWidth = pageWidth - marginX * 2;
  const usableHeight = pageHeight - marginTop - marginBottom;

  const totalScaledHeightMm = (canvas.height * usableWidth) / canvas.width;
  const pxPerMm = canvas.width / usableWidth;
  const pageSliceHeightPx = Math.max(1, Math.floor(usableHeight * pxPerMm));

  const totalPages =
    totalScaledHeightMm <= usableHeight
      ? 1
      : Math.ceil(canvas.height / pageSliceHeightPx);

  const generatedAt = new Date().toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  const drawChrome = (pageNumber: number) => {
    if (headerTitle) {
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(11);
      pdf.setTextColor(15, 23, 42);
      pdf.text(headerTitle, marginX, 11);

      if (headerSubtitle) {
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(8.5);
        pdf.setTextColor(100, 116, 139);
        pdf.text(headerSubtitle, marginX, 16);
      }

      pdf.setDrawColor(226, 232, 240);
      pdf.setLineWidth(0.3);
      pdf.line(marginX, marginTop - 3, pageWidth - marginX, marginTop - 3);
    }

    pdf.setDrawColor(226, 232, 240);
    pdf.setLineWidth(0.25);
    pdf.line(marginX, pageHeight - 8, pageWidth - marginX, pageHeight - 8);

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(7.5);
    pdf.setTextColor(100, 116, 139);
    pdf.text(`${footerLabel} · Emitido em ${generatedAt}`, marginX, pageHeight - 4.2);
    pdf.text(
      `Página ${pageNumber} de ${totalPages}`,
      pageWidth - marginX,
      pageHeight - 4.2,
      { align: 'right' }
    );
  };

  if (totalPages === 1) {
    const imgData = canvas.toDataURL('image/png');
    drawChrome(1);
    pdf.addImage(imgData, 'PNG', marginX, marginTop, usableWidth, totalScaledHeightMm, undefined, 'FAST');
  } else {
    const sliceCanvas = document.createElement('canvas');
    sliceCanvas.width = canvas.width;
    const sliceCtx = sliceCanvas.getContext('2d');

    for (let pageIdx = 0; pageIdx < totalPages; pageIdx++) {
      if (pageIdx > 0) {
        pdf.addPage();
      }
      drawChrome(pageIdx + 1);

      const srcY = pageIdx * pageSliceHeightPx;
      const srcHeight = Math.min(pageSliceHeightPx, canvas.height - srcY);
      sliceCanvas.height = srcHeight;

      if (sliceCtx) {
        sliceCtx.fillStyle = '#ffffff';
        sliceCtx.fillRect(0, 0, sliceCanvas.width, srcHeight);
        sliceCtx.drawImage(
          canvas,
          0,
          srcY,
          canvas.width,
          srcHeight,
          0,
          0,
          canvas.width,
          srcHeight
        );
      }

      const sliceImg = sliceCanvas.toDataURL('image/png');
      const sliceHeightMm = (srcHeight * usableWidth) / canvas.width;
      pdf.addImage(sliceImg, 'PNG', marginX, marginTop, usableWidth, sliceHeightMm, undefined, 'FAST');
    }
  }

  const safeFilename = filename.endsWith('.pdf') ? filename : `${filename}.pdf`;
  pdf.save(safeFilename);
}
