import regionsJson from "./data/regions.json";

export interface City {
  code: string;
  name: string;
}
export interface Province {
  code: string;
  name: string;
  cities: City[];
}

export const provinces = regionsJson as Province[];

/** سال‌های عضویت قابل انتخاب؛ دو رقم آخر در کد عضویت می‌آید (۱۴۰۵ → ۰۵). */
export const MEMBERSHIP_YEAR_MIN = 1340;
export const MEMBERSHIP_YEAR_MAX = 1410;

const FA = "۰۱۲۳۴۵۶۷۸۹";

export function persianDigits(value: string | number) {
  return String(value).replace(/\d/g, (d) => FA[Number(d)] ?? d);
}

function latinDigits(value: string) {
  return value.replace(/[۰-۹٠-٩]/g, (c) => {
    const fa = FA.indexOf(c);
    if (fa >= 0) return String(fa);
    return String("٠١٢٣٤٥٦٧٨٩".indexOf(c));
  });
}

export function membershipYears() {
  const years: string[] = [];
  for (let year = MEMBERSHIP_YEAR_MAX; year >= MEMBERSHIP_YEAR_MIN; year--)
    years.push(String(year));
  return years;
}

export function provinceLabel(province: Province) {
  return `${persianDigits(province.code)} ${province.name}`;
}

export function cityLabel(city: City) {
  return `${persianDigits(city.code)} ${city.name}`;
}

export const provinceOptions = provinces.map(provinceLabel);

function bareName(raw: string) {
  return latinDigits(raw).replace(/^\d+\s*/, "").trim();
}

export function resolveProvince(raw: unknown) {
  const text = String(raw ?? "").trim();
  if (!text) return;
  const exact = provinces.find((p) => p.name === text);
  if (exact) return exact;
  const name = bareName(text);
  return provinces.find((p) => p.name === name);
}

export function resolveCity(province: Province, raw: unknown) {
  const text = String(raw ?? "").trim();
  if (!text) return;
  const exact = province.cities.find((c) => c.name === text);
  if (exact) return exact;
  const name = bareName(text);
  const byName = province.cities.find((c) => c.name === name);
  if (byName) return byName;
  const code = latinDigits(text).match(/^(\d{3})/)?.[1];
  if (!code) return;
  return province.cities.find((c) => c.code === code);
}

export function cityOptions(provinceRaw: unknown) {
  const province = resolveProvince(provinceRaw);
  return province ? province.cities.map(cityLabel) : [];
}

export function membershipYearDigits(raw: unknown) {
  const digits = latinDigits(String(raw ?? "")).replace(/\D/g, "");
  if (!/^\d{4}$/.test(digits)) return "";
  const year = Number(digits);
  if (year < MEMBERSHIP_YEAR_MIN || year > MEMBERSHIP_YEAR_MAX) return "";
  return digits;
}

/** دو رقم آخر سال شمسی، با حفظ صفر (۱۴۰۵ → ۰۵). */
export function membershipYearCode(raw: unknown) {
  const year = membershipYearDigits(raw);
  return year ? year.slice(2) : "";
}

export function fileDigits(raw: unknown) {
  const digits = latinDigits(String(raw ?? "")).replace(/\D/g, "");
  return /^\d{1,12}$/.test(digits) ? digits : "";
}

export const MEMBERSHIP_CODE_PARTS = ["city", "file", "year", "province"] as const;
export type MembershipCodePart = (typeof MEMBERSHIP_CODE_PARTS)[number];

/** ترتیب پیش‌فرض: کد شهرستان + شماره پرونده + کد شهرستان + سال + کد استان */
export const DEFAULT_MEMBERSHIP_CODE_ORDER: MembershipCodePart[] = [
  "city",
  "file",
  "city",
  "year",
  "province",
];

export const MEMBERSHIP_CODE_PART_LABELS: Record<MembershipCodePart, string> = {
  city: "کد شهرستان",
  file: "شماره پرونده",
  year: "سال عضویت",
  province: "کد استان",
};

export function parseMembershipCodeOrder(
  value: unknown,
): MembershipCodePart[] | null {
  if (!Array.isArray(value) || value.length !== DEFAULT_MEMBERSHIP_CODE_ORDER.length)
    return null;
  const parts = value.filter(
    (part): part is MembershipCodePart =>
      part === "city" || part === "file" || part === "year" || part === "province",
  );
  if (parts.length !== value.length) return null;
  const count = (part: MembershipCodePart) =>
    parts.filter((item) => item === part).length;
  if (
    count("city") !== 2 ||
    count("file") !== 1 ||
    count("year") !== 1 ||
    count("province") !== 1
  )
    return null;
  return parts;
}

export function membershipCodeOrderOrDefault(value: unknown) {
  return parseMembershipCodeOrder(value) ?? [...DEFAULT_MEMBERSHIP_CODE_ORDER];
}

/**
 * کد عضویت از ترتیب ذخیره‌شده ساخته می‌شود.
 * کد استانِ دورقمی سند با یک صفر به سه رقم می‌رسد تا با شماره‌های موجود
 * (مثل ۰۰۷ برای تهران) یکسان بماند.
 */
export function composeMembershipCode(
  input: {
    province?: unknown;
    city?: unknown;
    membershipYear?: unknown;
    fileNumber?: unknown;
    acceptorNumber?: unknown;
  },
  order: unknown = DEFAULT_MEMBERSHIP_CODE_ORDER,
) {
  const province = resolveProvince(input.province);
  const city = province ? resolveCity(province, input.city) : undefined;
  const year = membershipYearCode(input.membershipYear);
  const file = fileDigits(input.fileNumber ?? input.acceptorNumber);
  if (!province || !city || !year || !file) return "";
  const tokens: Record<MembershipCodePart, string> = {
    city: city.code,
    file,
    year,
    province: province.code.padStart(3, "0"),
  };
  return membershipCodeOrderOrDefault(order)
    .map((part) => tokens[part])
    .join("");
}
