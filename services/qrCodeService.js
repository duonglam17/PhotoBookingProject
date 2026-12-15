/**
 * services/qrCodeService.js
 * Bộ sinh mã QR Code chuẩn SVG & Data URL không phụ thuộc thư viện ngoài (Zero Dependency).
 * Hỗ trợ tạo mã QR chất lượng cao cho Album Showcase và thanh toán.
 */

// Bảng lũy thừa và logarit trường hữu hạn GF(256) với đa thức nguyên thủy 0x11d (x^8 + x^4 + x^3 + x^2 + 1)
const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(function initGaloisField() {
  let val = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = val;
    GF_EXP[i + 255] = val;
    GF_LOG[val] = i;
    val = (val << 1) ^ (val >= 128 ? 0x11d : 0);
  }
})();

function gfMul(x, y) {
  if (x === 0 || y === 0) return 0;
  return GF_EXP[GF_LOG[x] + GF_LOG[y]];
}

// Sinh đa thức tạo mã sửa sai Reed-Solomon với n số dư
function rsGeneratorPoly(n) {
  let poly = new Uint8Array([1]);
  for (let i = 0; i < n; i++) {
    const next = new Uint8Array(poly.length + 1);
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= gfMul(poly[j], GF_EXP[i]);
      next[j + 1] ^= poly[j];
    }
    poly = next;
  }
  return poly;
}

// Tính các byte kiểm tra lỗi Reed-Solomon
function rsCalculateEc(data, ecCount) {
  const gen = rsGeneratorPoly(ecCount);
  const remainder = new Uint8Array(ecCount);
  for (let i = 0; i < data.length; i++) {
    const factor = data[i] ^ remainder[0];
    for (let j = 0; j < ecCount - 1; j++) {
      remainder[j] = remainder[j + 1] ^ gfMul(gen[j + 1], factor);
    }
    remainder[ecCount - 1] = gfMul(gen[ecCount], factor);
  }
  return remainder;
}

// Cấu hình QR Code phiên bản 1 đến 6 mức sửa sai M (Medium ~15%)
const QR_VERSIONS = [
  null,
  { version: 1, size: 21, dataBytes: 16, ecBytes: 10, ecBlocks: 1, alignPos: [] },
  { version: 2, size: 25, dataBytes: 28, ecBytes: 16, ecBlocks: 1, alignPos: [6, 18] },
  { version: 3, size: 29, dataBytes: 44, ecBytes: 26, ecBlocks: 1, alignPos: [6, 22] },
  { version: 4, size: 33, dataBytes: 64, ecBytes: 18, ecBlocks: 2, alignPos: [6, 26] },
  { version: 5, size: 37, dataBytes: 86, ecBytes: 24, ecBlocks: 2, alignPos: [6, 30] },
  { version: 6, size: 41, dataBytes: 108, ecBytes: 16, ecBlocks: 4, alignPos: [6, 34] },
];

// Mã hóa dữ liệu dạng Byte (8-bit)
function encodeQrData(text, versionInfo) {
  const bytes = Buffer.from(text, "utf8");
  const bits = [];

  // Mode: Byte (0100)
  bits.push(0, 1, 0, 0);

  // Character Count Indicator (8 bits cho version 1-9)
  const len = bytes.length;
  for (let i = 7; i >= 0; i--) {
    bits.push((len >> i) & 1);
  }

  // Data bytes
  for (const b of bytes) {
    for (let i = 7; i >= 0; i--) {
      bits.push((b >> i) & 1);
    }
  }

  // Terminator (lên tới 4 bit 0)
  const maxBits = versionInfo.dataBytes * 8;
  for (let i = 0; i < 4 && bits.length < maxBits; i++) {
    bits.push(0);
  }

  // Pad to byte boundary
  while (bits.length % 8 !== 0) {
    bits.push(0);
  }

  // Pad bytes (0xEC, 0x11)
  const padPatterns = [0xec, 0x11];
  let padIdx = 0;
  while (bits.length < maxBits) {
    const pad = padPatterns[padIdx % 2];
    for (let i = 7; i >= 0; i--) {
      bits.push((pad >> i) & 1);
    }
    padIdx++;
  }

  // Chuyển bit thành mảng byte
  const dataBytes = new Uint8Array(versionInfo.dataBytes);
  for (let i = 0; i < versionInfo.dataBytes; i++) {
    let byteVal = 0;
    for (let j = 0; j < 8; j++) {
      byteVal = (byteVal << 1) | bits[i * 8 + j];
    }
    dataBytes[i] = byteVal;
  }

  // Phân bổ block và tính mã sửa sai Reed-Solomon
  const blocks = versionInfo.ecBlocks;
  const dataPerBlock = Math.floor(versionInfo.dataBytes / blocks);
  const ecPerBlock = versionInfo.ecBytes;

  const dataBlocks = [];
  const ecBlocks = [];

  for (let b = 0; b < blocks; b++) {
    const bData = dataBytes.slice(b * dataPerBlock, (b + 1) * dataPerBlock);
    dataBlocks.push(bData);
    ecBlocks.push(rsCalculateEc(bData, ecPerBlock));
  }

  // Interleave data and EC bytes
  const finalCodewords = [];
  for (let i = 0; i < dataPerBlock; i++) {
    for (let b = 0; b < blocks; b++) {
      finalCodewords.push(dataBlocks[b][i]);
    }
  }
  for (let i = 0; i < ecPerBlock; i++) {
    for (let b = 0; b < blocks; b++) {
      finalCodewords.push(ecBlocks[b][i]);
    }
  }

  return finalCodewords;
}

// Xây dựng ma trận QR Code
function buildQrMatrix(text) {
  const bytes = Buffer.from(text, "utf8");
  // Tìm phiên bản nhỏ nhất vừa vặn độ dài dữ liệu
  let versionInfo = null;
  for (let v = 1; v < QR_VERSIONS.length; v++) {
    // 3 byte overhead (mode + len + terminator)
    if (bytes.length <= QR_VERSIONS[v].dataBytes - 3) {
      versionInfo = QR_VERSIONS[v];
      break;
    }
  }
  if (!versionInfo) {
    versionInfo = QR_VERSIONS[QR_VERSIONS.length - 1];
  }

  const size = versionInfo.size;
  // matrix: true = đen, false = trắng, null = chưa vẽ
  const matrix = Array.from({ length: size }, () => Array(size).fill(null));
  const isReserved = Array.from({ length: size }, () => Array(size).fill(false));

  function setModule(r, c, val) {
    if (r >= 0 && r < size && c >= 0 && c < size) {
      matrix[r][c] = Boolean(val);
      isReserved[r][c] = true;
    }
  }

  // 1. Finder patterns (3 góc 7x7)
  const finderOrigins = [
    [0, 0],
    [0, size - 7],
    [size - 7, 0],
  ];

  for (const [or, oc] of finderOrigins) {
    for (let r = -1; r <= 7; r++) {
      for (let c = -1; c <= 7; c++) {
        const row = or + r;
        const col = oc + c;
        if (row >= 0 && row < size && col >= 0 && col < size) {
          const isBlack =
            (r >= 0 && r <= 6 && (c === 0 || c === 6)) ||
            (c >= 0 && c <= 6 && (r === 0 || r === 6)) ||
            (r >= 2 && r <= 4 && c >= 2 && c <= 4);
          setModule(row, col, isBlack);
        }
      }
    }
  }

  // 2. Timing patterns
  for (let i = 8; i < size - 8; i++) {
    if (matrix[6][i] === null) setModule(6, i, i % 2 === 0);
    if (matrix[i][6] === null) setModule(i, 6, i % 2 === 0);
  }

  // 3. Alignment patterns (nếu có)
  const pos = versionInfo.alignPos;
  if (pos && pos.length > 0) {
    for (const r of pos) {
      for (const c of pos) {
        if (isReserved[r][c]) continue;
        for (let dr = -2; dr <= 2; dr++) {
          for (let dc = -2; dc <= 2; dc++) {
            const isBlack = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
            setModule(r + dr, c + dc, isBlack);
          }
        }
      }
    }
  }

  // 4. Dark module
  setModule(size - 8, 8, true);

  // 5. Reserved format information areas
  for (let i = 0; i < 9; i++) {
    if (!isReserved[8][i]) isReserved[8][i] = true;
    if (!isReserved[i][8]) isReserved[i][8] = true;
  }
  for (let i = size - 8; i < size; i++) {
    if (!isReserved[8][i]) isReserved[8][i] = true;
    if (!isReserved[i][8]) isReserved[i][8] = true;
  }

  // 6. Điền Codewords theo đường zigzag 2 cột từ phải sang trái
  const codewords = encodeQrData(text, versionInfo);
  let bitIdx = 0;
  const totalBits = codewords.length * 8;

  let right = size - 1;
  let goingUp = true;

  while (right > 0) {
    if (right === 6) right--; // Bỏ qua cột timing pattern 6
    const colList = [right, right - 1];

    const rowStart = goingUp ? size - 1 : 0;
    const rowEnd = goingUp ? -1 : size;
    const rowStep = goingUp ? -1 : 1;

    for (let r = rowStart; r !== rowEnd; r += rowStep) {
      for (const c of colList) {
        if (!isReserved[r][c]) {
          let bit = 0;
          if (bitIdx < totalBits) {
            const cw = codewords[Math.floor(bitIdx / 8)];
            bit = (cw >> (7 - (bitIdx % 8))) & 1;
            bitIdx++;
          }
          // Áp dụng mask 0: (row + col) % 2 === 0
          const maskInvert = (r + c) % 2 === 0;
          matrix[r][c] = Boolean(bit ^ (maskInvert ? 1 : 0));
        }
      }
    }
    goingUp = !goingUp;
    right -= 2;
  }

  // 7. Format information cho EC Level M (00) và Mask 0 (000)
  // Format string BCH(15, 5) cho pattern '00000' ^ '101010000010010' = 101010000010010 (0x5412)
  const formatBits = [1, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0];

  // Vẽ format info góc trên trái
  const fCols = [0, 1, 2, 3, 4, 5, 7, 8];
  for (let i = 0; i < 6; i++) matrix[8][fCols[i]] = Boolean(formatBits[i]);
  matrix[8][7] = Boolean(formatBits[6]);
  matrix[8][8] = Boolean(formatBits[7]);
  matrix[7][8] = Boolean(formatBits[8]);
  for (let i = 9; i < 15; i++) matrix[14 - i][8] = Boolean(formatBits[i]);

  // Vẽ format info góc dưới và phải
  for (let i = 0; i < 7; i++) matrix[size - 1 - i][8] = Boolean(formatBits[i]);
  for (let i = 7; i < 15; i++) matrix[8][size - 15 + i] = Boolean(formatBits[i]);

  return matrix;
}

/**
 * Sinh mã QR dạng SVG
 * @param {string} text - Chuỗi URL hoặc văn bản cần sinh QR
 * @param {object} options - Tùy chọn kích thước, màu sắc, tiêu đề
 */
function generateQrSvg(text, options = {}) {
  const matrix = buildQrMatrix(text);
  const size = matrix.length;
  const quietZone = options.quietZone ?? 3;
  const cellSize = options.cellSize ?? 8;
  const totalSize = (size + quietZone * 2) * cellSize;
  const darkColor = options.darkColor || "#0f172a";
  const lightColor = options.lightColor || "#ffffff";
  const label = options.label || "PDUN.FOTO - Quét để xem Album";

  let rects = "";
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (matrix[r][c]) {
        const x = (c + quietZone) * cellSize;
        const y = (r + quietZone) * cellSize;
        rects += `<rect x="${x}" y="${y}" width="${cellSize}" height="${cellSize}" fill="${darkColor}"/>`;
      }
    }
  }

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalSize} ${totalSize}" width="100%" height="100%">
  <rect width="100%" height="100%" fill="${lightColor}" rx="16"/>
  ${rects}
</svg>`;
}

/**
 * Sinh mã QR dạng Data URL (base64 SVG) để nhúng trực tiếp vào thẻ <img src="...">
 */
function generateQrDataUrl(text, options = {}) {
  const svg = generateQrSvg(text, options);
  const base64 = Buffer.from(svg).toString("base64");
  return `data:image/svg+xml;base64,${base64}`;
}

module.exports = {
  buildQrMatrix,
  generateQrSvg,
  generateQrDataUrl,
};
