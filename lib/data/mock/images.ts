// Ảnh minh họa tự vẽ bằng SVG (data URL), dùng cho dữ liệu giả. Không tải ảnh từ mạng.

const PALETTES: [string, string][] = [
  ["#f4d9bd", "#d98b5f"],
  ["#f6e3c8", "#c9774f"],
  ["#efd0b5", "#b9654a"],
  ["#f2dcc0", "#a8895f"],
  ["#e8d5bf", "#9c7a5c"],
  ["#f5d5c4", "#c96a50"],
];

function escapeXml(text: string) {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/** Vẽ một ảnh SVG: nền gradient ấm, biểu tượng emoji lớn và dòng chú thích "Ảnh minh họa". */
export function svgImage(emoji: string, paletteIndex: number, caption = "Ảnh minh họa"): string {
  const [c1, c2] = PALETTES[Math.abs(paletteIndex) % PALETTES.length];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 450" width="600" height="450">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient></defs>
<rect width="600" height="450" fill="url(#g)"/>
<circle cx="500" cy="80" r="90" fill="#ffffff" fill-opacity="0.18"/>
<circle cx="90" cy="390" r="120" fill="#ffffff" fill-opacity="0.12"/>
<text x="300" y="255" font-size="170" text-anchor="middle" dominant-baseline="middle">${emoji}</text>
<text x="300" y="415" font-size="22" text-anchor="middle" fill="#5b3a29" fill-opacity="0.75" font-family="sans-serif">${escapeXml(caption)}</text>
</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
