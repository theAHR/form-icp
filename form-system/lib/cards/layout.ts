/** کارت ۸۵ × ۵۵ میلی‌متر. مبدأ مختصات: گوشه بالا-چپ. */
export const CARD_MM = { width: 85, height: 55 };

export const VALUE_RED = "#c4161c";
export const VALUE_BLACK = "#141414";

export interface CardBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

export const CARD_FIELDS = {
  membershipNumber: { x: 35.1, y: 17.63, w: 27.42, h: 4.07 },
  firstName: { x: 48.26, y: 23.32, w: 14.26, h: 3.53 },
  lastName: { x: 45.52, y: 28.21, w: 17.0, h: 3.8 },
  issueDate: { x: 48.26, y: 33.9, w: 14.26, h: 3.8 },
  expiryDate: { x: 48.26, y: 39.32, w: 14.26, h: 3.8 },
  barcode: { x: 7.95, y: 43.23, w: 18.92, h: 5.7 },
  photo: { x: 8.03, y: 8.03, w: 17.16, h: 23.87 },
} as const satisfies Record<string, CardBox>;

export interface CardPayload {
  membershipNumber: string;
  firstName: string;
  lastName: string;
  issueDate: string;
  expiryDate: string;
  photo?: Buffer | null;
}
