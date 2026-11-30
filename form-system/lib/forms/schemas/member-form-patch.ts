import { type Field, type FormSchema } from "../engine";

const MEMBERSHIP_BLOCK: Field[] = [
  {
    key: "province",
    label: "نام استان",
    type: "searchSelect",
    required: true,
    optionsSource: "provinces",
    placeholder: "جستجوی استان…",
  },
  {
    key: "city",
    label: "نام شهرستان",
    type: "searchSelect",
    required: true,
    optionsSource: "cities",
    placeholder: "جستجوی شهرستان…",
  },
  {
    key: "membershipYear",
    label: "سال عضویت",
    type: "select",
    required: true,
    optionsSource: "membershipYears",
  },
  {
    key: "fileNumber",
    label: "شماره پرونده",
    type: "text",
    required: true,
    pattern: "digits",
    minLength: 1,
    maxLength: 12,
    placeholder: "فقط شماره پرونده",
  },
  {
    key: "membershipCodeHint",
    label:
      "کد عضویت خودکار ساخته می‌شود و قابل ویرایش نیست. ترتیب اجزا را مدیر سیستم تعیین می‌کند. دو رقم آخر سال استفاده می‌شود (۱۴۰۵ می‌شود ۰۵) و کد استان سه‌رقمی است (تهران ۰۰۷).",
    type: "description",
  },
];
const NEW_SACRIFICE_KINDS = ["سابقه بسیج", "سابقه جبهه"];
const EDUCATION_FIELDS: Field[] = [
  { key: "major", label: "رشته تحصیلی", type: "text" },
  { key: "specialization", label: "گرایش تحصیلی", type: "text" },
];

/**
 * افزودن فیلدهای جدید به یک نسخه موجود فرم عضویت، بدون دست زدن به سایر بخش‌ها.
 * خروجی: طرح جدید و فهرست تغییرات (خالی یعنی فرم از قبل به‌روز است).
 */
export function patchMemberFormSchema(input: FormSchema): {
  schema: FormSchema;
  changes: string[];
} {
  const schema = JSON.parse(JSON.stringify(input)) as FormSchema;
  const changes: string[] = [];

  const education = schema.fields.find((f) => f.key === "educationHistory");
  if (education?.type === "repeater") {
    const children = (education.children ??= []);
    const degreeIdx = children.findIndex((c) => c.key === "degree");
    let insertAt = degreeIdx >= 0 ? degreeIdx + 1 : 0;
    for (const field of EDUCATION_FIELDS) {
      const existing = children.findIndex((c) => c.key === field.key);
      if (existing >= 0) {
        insertAt = existing + 1;
        continue;
      }
      children.splice(insertAt, 0, { ...field });
      insertAt++;
      changes.push(`سوابق تحصیلی: افزودن «${field.label}»`);
    }
  }

  const sacrifice = schema.fields.find((f) => f.key === "sacrificeRecords");
  const kind = sacrifice?.children?.find((c) => c.key === "kind");
  if (kind?.options) {
    for (const option of NEW_SACRIFICE_KINDS)
      if (!kind.options.includes(option)) {
        kind.options.push(option);
        changes.push(`سوابق ایثارگری: افزودن گزینه «${option}»`);
      }
  }

  const note = schema.fields.find((f) => f.key === "sacrificeNote");
  if (note && note.label.includes("برای جانباز و آزاده")) {
    note.label = note.label.replace(
      "برای جانباز و آزاده",
      "برای جانباز، آزاده، سابقه بسیج و سابقه جبهه",
    );
    changes.push("به‌روزرسانی متن راهنمای سوابق ایثارگری");
  }

  patchMembershipCode(schema, changes);

  return { schema, changes };
}

function patchMembershipCode(schema: FormSchema, changes: string[]) {
  if (!schema.fields.some((f) => f.key === "membershipNumber")) return;
  const before = JSON.stringify(schema.fields);
  const blockKeys = new Set(MEMBERSHIP_BLOCK.map((f) => f.key));
  const rest = schema.fields.filter(
    (f) => !blockKeys.has(f.key) && f.key !== "acceptorNumber",
  );
  const at = rest.findIndex((f) => f.key === "membershipNumber");
  rest.splice(
    at,
    0,
    ...MEMBERSHIP_BLOCK.map((field) => ({ ...field })),
  );
  const number = rest.find((f) => f.key === "membershipNumber");
  if (number) {
    number.label = "کد عضویت";
    number.type = "text";
    number.required = true;
    number.readOnly = true;
    number.placeholder = "پس از انتخاب استان، شهرستان و سال ساخته می‌شود";
  }
  schema.fields = rest;
  if (JSON.stringify(schema.fields) !== before)
    changes.push(
      "کد عضویت از استان، شهرستان، سال عضویت و شماره پرونده ساخته می‌شود",
    );
}
