// ============================================================
//  fileText.js — Trích xuất text thô từ file người dùng tải lên
//  Hỗ trợ: .txt .md .csv .json  (đọc trực tiếp)
//          .docx                (giải nén ZIP bằng DecompressionStream)
//          .pdf                 (lazy-load pdf.js từ CDN)
//  Không thêm dependency vào package.json.
// ============================================================

export const ACCEPTED_EXTENSIONS = ['.txt', '.md', '.csv', '.json', '.docx', '.pdf'];

export function extOf(name = '') {
  const i = name.lastIndexOf('.');
  return i === -1 ? '' : name.slice(i).toLowerCase();
}

export function isAcceptedFile(file) {
  return ACCEPTED_EXTENSIONS.includes(extOf(file?.name || ''));
}

// ── Plain text ──────────────────────────────────────────────
async function readPlainText(file) {
  return await file.text();
}

// ── DOCX ────────────────────────────────────────────────────
// DOCX là file ZIP; ta chỉ cần word/document.xml.
// Đọc central directory rồi inflate entry bằng DecompressionStream('deflate-raw').

function findEntryInZip(buf, targetName) {
  const view = new DataView(buf);
  const bytes = new Uint8Array(buf);

  // Tìm End Of Central Directory (signature 0x06054b50) từ cuối file
  let eocd = -1;
  for (let i = bytes.length - 22; i >= 0 && i >= bytes.length - 66000; i--) {
    if (view.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd === -1) throw new Error('File .docx không hợp lệ (không tìm thấy EOCD).');

  const entryCount = view.getUint16(eocd + 10, true);
  let ptr = view.getUint32(eocd + 16, true); // offset central directory

  for (let n = 0; n < entryCount; n++) {
    if (view.getUint32(ptr, true) !== 0x02014b50) break;
    const method     = view.getUint16(ptr + 10, true);
    const compSize   = view.getUint32(ptr + 20, true);
    const nameLen    = view.getUint16(ptr + 28, true);
    const extraLen   = view.getUint16(ptr + 30, true);
    const commentLen = view.getUint16(ptr + 32, true);
    const localOff   = view.getUint32(ptr + 42, true);
    const name = new TextDecoder().decode(bytes.subarray(ptr + 46, ptr + 46 + nameLen));

    if (name === targetName) {
      // Đọc local file header để biết độ dài name/extra thực tế
      if (view.getUint32(localOff, true) !== 0x04034b50) {
        throw new Error('File .docx hỏng (local header sai).');
      }
      const lNameLen  = view.getUint16(localOff + 26, true);
      const lExtraLen = view.getUint16(localOff + 28, true);
      const dataStart = localOff + 30 + lNameLen + lExtraLen;
      return { method, data: bytes.subarray(dataStart, dataStart + compSize) };
    }
    ptr += 46 + nameLen + extraLen + commentLen;
  }
  throw new Error(`Không tìm thấy ${targetName} trong file .docx.`);
}

async function inflateRaw(data) {
  if (typeof DecompressionStream === 'undefined') {
    throw new Error('Trình duyệt không hỗ trợ giải nén .docx. Hãy lưu file dạng .txt rồi thử lại.');
  }
  const ds = new DecompressionStream('deflate-raw');
  const stream = new Blob([data]).stream().pipeThrough(ds);
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

function docXmlToText(xml) {
  return xml
    // xuống dòng cho mỗi paragraph / break / tab
    .replace(/<\/w:p>/g, '\n')
    .replace(/<w:br\s*\/?>/g, '\n')
    .replace(/<w:tab\s*\/?>/g, '\t')
    .replace(/<[^>]+>/g, '')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/\r/g, '');
}

async function readDocx(file) {
  const buf = await file.arrayBuffer();
  const entry = findEntryInZip(buf, 'word/document.xml');
  const raw = entry.method === 0 ? entry.data : await inflateRaw(entry.data);
  return docXmlToText(new TextDecoder().decode(raw));
}

// ── PDF (pdf.js từ CDN, chỉ tải khi cần) ────────────────────
const PDFJS_URL    = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.6.82/build/pdf.min.mjs';
const PDFJS_WORKER = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.6.82/build/pdf.worker.min.mjs';

let pdfjsPromise = null;
function loadPdfjs() {
  if (!pdfjsPromise) {
    pdfjsPromise = import(/* @vite-ignore */ PDFJS_URL).then((mod) => {
      mod.GlobalWorkerOptions.workerSrc = PDFJS_WORKER;
      return mod;
    });
  }
  return pdfjsPromise;
}

async function readPdf(file, onProgress) {
  let pdfjs;
  try {
    pdfjs = await loadPdfjs();
  } catch {
    throw new Error('Không tải được thư viện đọc PDF (cần mạng). Hãy thử file .docx hoặc .txt.');
  }
  const data = new Uint8Array(await file.arrayBuffer());
  const pdf = await pdfjs.getDocument({ data }).promise;
  const parts = [];
  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p);
    const content = await page.getTextContent();

    // Gom item theo dòng dựa trên toạ độ Y để giữ cấu trúc câu hỏi
    const lines = new Map();
    for (const item of content.items) {
      if (typeof item.str !== 'string') continue;
      const y = Math.round(item.transform[5]);
      const key = Math.round(y / 3); // gộp sai lệch nhỏ
      if (!lines.has(key)) lines.set(key, []);
      lines.get(key).push({ x: item.transform[4], s: item.str });
    }
    const ordered = [...lines.entries()]
      .sort((a, b) => b[0] - a[0])
      .map(([, items]) => items.sort((a, b) => a.x - b.x).map(i => i.s).join(' ').replace(/\s+/g, ' ').trim())
      .filter(Boolean);

    parts.push(ordered.join('\n'));
    onProgress?.(p, pdf.numPages);
  }
  return parts.join('\n');
}

// ── API chính ───────────────────────────────────────────────
export async function extractText(file, onProgress) {
  const ext = extOf(file.name);
  switch (ext) {
    case '.txt':
    case '.md':
    case '.csv':
    case '.json':
      return await readPlainText(file);
    case '.docx':
      return await readDocx(file);
    case '.pdf':
      return await readPdf(file, onProgress);
    default:
      throw new Error(`Định dạng ${ext || 'này'} chưa được hỗ trợ. Dùng: ${ACCEPTED_EXTENSIONS.join(', ')}`);
  }
}