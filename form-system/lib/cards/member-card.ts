import { db } from "../db";
import { check } from "../errors";
import { storage } from "../storage";
import { toPersianDigits } from "../utils";
import { renderCard } from "./render";

/** تاریخ کارت با صفر پیش‌رو: ۱۴۰۵/۰۷/۲۰ */
export function cardDate(value: string | Date) {
  const date =
    typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)
      ? new Date(
          Number(value.slice(0, 4)),
          Number(value.slice(5, 7)) - 1,
          Number(value.slice(8, 10)),
        )
      : new Date(value);
  const parts = new Intl.DateTimeFormat("en-US-u-ca-persian", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const pick = (type: Intl.DateTimeFormatPartTypes) =>
    (parts.find((p) => p.type === type)?.value ?? "").replace(/\D/g, "");
  const year = pick("year");
  const month = pick("month").padStart(2, "0");
  const day = pick("day").padStart(2, "0");
  return toPersianDigits(`${year}/${month}/${day}`);
}

export async function renderMemberCard(id: string) {
  const member = await db.member.findUnique({
    where: { id },
    include: { person: { include: { photo: true } } },
  });
  check(member, 404, "عضو یافت نشد.");
  let photo: Buffer | null = null;
  if (member.person.photo)
    photo = await storage.get(member.person.photo.storageKey).catch(() => null);
  return renderCard({
    membershipNumber: member.membershipNumber,
    firstName: member.person.firstName,
    lastName: member.person.lastName,
    issueDate: cardDate(member.startDate),
    expiryDate: cardDate(member.expirationDate),
    photo,
  });
}
