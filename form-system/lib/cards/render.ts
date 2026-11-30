import { readFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import sharp from "sharp";
import { normalizeDigits } from "../forms/engine";
import { toPersianDigits } from "../utils";
import { code128Modules } from "./code128";
import {
  CARD_FIELDS,
  CARD_MM,
  VALUE_BLACK,
  VALUE_RED,
  type CardBox,
  type CardPayload,
} from "./layout";

const arabicFont = pathToFileURL(
  path.join(process.cwd(), "assets/cards/Vazirmatn-Arabic-700.ttf"),
).href;
const latinFont = pathToFileURL(
  path.join(process.cwd(), "assets/cards/Vazirmatn-Latin-700.ttf"),
).href;

const fontCss = `
@font-face {
  font-family: "Vazirmatn";
  src: url("${arabicFont}");
  unicode-range: U+0600-06FF, U+0750-077F, U+08A0-08FF, U+FB50-FDFF, U+FE70-FEFF, U+200C-200D;
}
@font-face {
  font-family: "Vazirmatn";
  src: url("${latinFont}");
  unicode-range: U+0000-00FF;
}`;

function pxBox(box: CardBox, width: number, height: number) {
  const sx = width / CARD_MM.width;
  const sy = height / CARD_MM.height;
  return {
    left: box.x * sx,
    top: box.y * sy,
    width: box.w * sx,
    height: box.h * sy,
  };
}

function escapeXml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function textSvg(text: string, size: number) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${Math.ceil(size * text.length * 1.4 + 8)}" height="${Math.ceil(size * 2)}">
  <style>${fontCss}</style>
  <text x="2" y="50%" dominant-baseline="central" font-family="Vazirmatn" font-size="${size}" font-weight="700" fill="#000">${escapeXml(text)}</text>
</svg>`;
}

async function fitSize(text: string, maxW: number, maxH: number) {
  let size = Math.max(10, Math.floor(maxH * 0.86));
  for (let i = 0; i < 5; i++) {
    const png = await sharp(Buffer.from(textSvg(text, size))).png().toBuffer();
    const trimmed = await sharp(png).trim().toBuffer({ resolveWithObject: true });
    if (trimmed.info.width <= maxW && trimmed.info.height <= maxH * 0.92)
      return size;
    const scale = Math.min(maxW / trimmed.info.width, (maxH * 0.92) / trimmed.info.height);
    size = Math.max(8, Math.floor(size * scale * 0.98));
  }
  return size;
}

function barcodeRects(data: string, box: { left: number; top: number; width: number; height: number }) {
  const digits = normalizeDigits(data).replace(/\D/g, "");
  if (!digits) return "";
  const modules = code128Modules(digits);
  const mw = box.width / modules.length;
  let rects = "";
  let i = 0;
  while (i < modules.length) {
    if (modules[i] !== "1") {
      i++;
      continue;
    }
    const start = i;
    while (i < modules.length && modules[i] === "1") i++;
    const x = box.left + start * mw;
    const w = (i - start) * mw;
    rects += `<rect x="${x.toFixed(2)}" y="${box.top.toFixed(2)}" width="${Math.max(w, 0.4).toFixed(2)}" height="${box.height.toFixed(2)}" fill="#111"/>`;
  }
  return rects;
}

async function roundedPhoto(bytes: Buffer, width: number, height: number) {
  const radius = Math.round(Math.min(width, height) * 0.1);
  const image = await sharp(bytes)
    .rotate()
    .resize(Math.round(width), Math.round(height), { fit: "cover", position: "centre" })
    .png()
    .toBuffer();
  const mask = Buffer.from(
    `<svg width="${Math.round(width)}" height="${Math.round(height)}"><rect width="100%" height="100%" rx="${radius}" ry="${radius}" fill="#fff"/></svg>`,
  );
  return sharp(image)
    .composite([{ input: mask, blend: "dest-in" }])
    .png()
    .toBuffer();
}

export async function renderCard(payload: CardPayload) {
  const [frontFile, backFile] = await Promise.all([
    readFile(path.join(process.cwd(), "card-front.png")),
    readFile(path.join(process.cwd(), "card-back.png")),
  ]);
  const base = sharp(frontFile);
  const meta = await base.metadata();
  const width = meta.width ?? 1550;
  const height = meta.height ?? 1014;
  const fields = [
    {
      text: toPersianDigits(normalizeDigits(payload.membershipNumber)),
      box: CARD_FIELDS.membershipNumber,
      color: VALUE_RED,
    },
    { text: payload.firstName.trim(), box: CARD_FIELDS.firstName, color: VALUE_BLACK },
    { text: payload.lastName.trim(), box: CARD_FIELDS.lastName, color: VALUE_BLACK },
    { text: payload.issueDate.trim(), box: CARD_FIELDS.issueDate, color: VALUE_BLACK },
    { text: payload.expiryDate.trim(), box: CARD_FIELDS.expiryDate, color: VALUE_RED },
  ].filter((f) => f.text);
  const placed = await Promise.all(
    fields.map(async (field) => {
      const box = pxBox(field.box, width, height);
      const pad = Math.max(2, box.width * 0.02);
      const size = await fitSize(field.text, box.width - pad, box.height);
      return { ...field, box, size };
    }),
  );
  const barcode = pxBox(CARD_FIELDS.barcode, width, height);
  const texts = placed
    .map((field) => {
      const x = field.box.left + field.box.width - Math.max(1, field.box.width * 0.015);
      const y = field.box.top + field.box.height / 2;
      return `<text x="${x.toFixed(2)}" y="${y.toFixed(2)}" text-anchor="end" dominant-baseline="central" font-family="Vazirmatn" font-size="${field.size}" font-weight="700" fill="${field.color}">${escapeXml(field.text)}</text>`;
    })
    .join("");
  const overlay = Buffer.from(`<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
  <style>${fontCss}</style>
  ${barcodeRects(payload.membershipNumber, barcode)}
  ${texts}
</svg>`);
  const layers: { input: Buffer; left: number; top: number }[] = [];
  if (payload.photo?.length) {
    const photo = pxBox(CARD_FIELDS.photo, width, height);
    try {
      layers.push({
        input: await roundedPhoto(payload.photo, photo.width, photo.height),
        left: Math.round(photo.left),
        top: Math.round(photo.top),
      });
    } catch {
      /* عکس خراب کارت را بدون تصویر می‌گذارد */
    }
  }
  layers.push({ input: overlay, left: 0, top: 0 });
  const front = await sharp(frontFile).composite(layers).png().toBuffer();
  const back = await sharp(backFile)
    .resize(width, height, { fit: "fill" })
    .png()
    .toBuffer();
  return { front, back, width, height };
}
