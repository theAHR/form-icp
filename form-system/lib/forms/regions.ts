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

export function defaultRegions(): Province[] {
  return provinces.map((province) => ({
    code: province.code,
    name: province.name,
    cities: province.cities.map((city) => ({ ...city })),
  }));
}

function cleanCode(raw: unknown, max: number, pad: number) {
  const digits = latinDigits(String(raw ?? "")).replace(/\D/g, "");
  if (!digits || digits.length > max) return "";
  return digits.padStart(pad, "0");
}

/** فهرست استان و شهر را برای ذخیره می‌سنجد. کد شهر سه‌رقمی و وابسته به استان انتخاب‌شده است. */
export function parseRegions(
  value: unknown,
): { regions: Province[] } | { error: string } {
  if (!Array.isArray(value) || value.length === 0)
    return { error: "حداقل یک استان لازم است." };
  if (value.length > 50) return { error: "تعداد استان‌ها بیش از حد است." };
  const regions: Province[] = [];
  const provinceCodes = new Set<string>();
  const provinceNames = new Set<string>();
  for (const item of value) {
    if (!item || typeof item !== "object")
      return { error: "ساختار استان نامعتبر است." };
    const row = item as { code?: unknown; name?: unknown; cities?: unknown };
    const code = cleanCode(row.code, 3, 2);
    const name = String(row.name ?? "").trim();
    if (!code) return { error: "کد استان باید یک تا سه رقم باشد." };
    if (!name || name.length > 80)
      return { error: "نام استان خالی یا بیش از حد بلند است." };
    if (provinceCodes.has(code))
      return { error: `کد استان ${persianDigits(code)} تکراری است.` };
    if (provinceNames.has(name))
      return { error: `نام استان ${name} تکراری است.` };
    if (!Array.isArray(row.cities))
      return { error: `شهرهای استان ${name} مشخص نشده است.` };
    if (row.cities.length > 400)
      return { error: `تعداد شهرهای ${name} بیش از حد است.` };
    const cities: City[] = [];
    const cityCodes = new Set<string>();
    const cityNames = new Set<string>();
    for (const city of row.cities) {
      if (!city || typeof city !== "object")
        return { error: `ساختار شهر در استان ${name} نامعتبر است.` };
      const cityRow = city as { code?: unknown; name?: unknown };
      const cityCode = cleanCode(cityRow.code, 3, 3);
      const cityName = String(cityRow.name ?? "").trim();
      if (!cityCode)
        return { error: `کد شهر در استان ${name} باید یک تا سه رقم باشد.` };
      if (!cityName || cityName.length > 80)
        return { error: `نام شهر در استان ${name} خالی یا بیش از حد بلند است.` };
      if (cityCodes.has(cityCode))
        return {
          error: `کد شهر ${persianDigits(cityCode)} در استان ${name} تکراری است.`,
        };
      if (cityNames.has(cityName))
        return { error: `شهر ${cityName} در استان ${name} تکراری است.` };
      cityCodes.add(cityCode);
      cityNames.add(cityName);
      cities.push({ code: cityCode, name: cityName });
    }
    provinceCodes.add(code);
    provinceNames.add(name);
    regions.push({ code, name, cities });
  }
  return { regions };
}

export function regionsOrDefault(value: unknown) {
  if (value == null) return defaultRegions();
  const parsed = parseRegions(value);
  return "regions" in parsed ? parsed.regions : defaultRegions();
}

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

export function provinceChoices(catalog: Province[] = provinces) {
  return catalog.map(provinceLabel);
}

function bareName(raw: string) {
  return latinDigits(raw).replace(/^\d+\s*/, "").trim();
}

export function resolveProvince(raw: unknown, catalog: Province[] = provinces) {
  const text = String(raw ?? "").trim();
  if (!text) return;
  const exact = catalog.find((p) => p.name === text);
  if (exact) return exact;
  const name = bareName(text);
  return catalog.find((p) => p.name === name);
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

export function cityOptions(
  provinceRaw: unknown,
  catalog: Province[] = provinces,
) {
  const province = resolveProvince(provinceRaw, catalog);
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
  catalog: Province[] = provinces,
) {
  const province = resolveProvince(input.province, catalog);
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
