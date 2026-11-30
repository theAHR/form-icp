import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { db } from "./db";
import { check } from "./errors";
import { normalizeDigits } from "./forms/engine";
import { storage } from "./storage";
import { date, toPersianDigits } from "./utils";

const FONT = pathToFileURL(
  path.join(process.cwd(), "assets/cards/Vazirmatn-Arabic-700.ttf"),
).href;

const BROWSERS = [
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
];

export interface SummaryModel {
  id: string;
  membershipNumber: string;
  photo?: string;
  firstName: string;
  lastName: string;
  fatherName: string;
  nationalId: string;
  idBookNumber: string;
  placeOfIssue: string;
  religion: string;
  children: string;
  marital: string;
  gender: string;
  degrees: string[];
  major: string;
  job: string;
  phone: string;
  workPhone: string;
  mobile: string;
  emergency: string;
  birth: { y: string; m: string; d: string };
  referrer: string;
  skills: string;
  membership: { y: string; m: string; d: string };
  province: string;
  city: string;
  district: string;
  homeAddress: string;
  workAddress: string;
  workHistory: string;
  posts: { role: string; when: string }[];
}

function esc(value: unknown) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function text(value: unknown) {
  if (typeof value === "string") return value.trim();
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return "";
}

function rows(value: unknown) {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (row): row is Record<string, unknown> =>
      !!row && typeof row === "object" && !Array.isArray(row),
  );
}

function clip(value: string, max: number) {
  const clean = value.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  return clean.slice(0, max - 1) + "…";
}

function show(value: string) {
  return toPersianDigits(value);
}

function jalali(value: unknown) {
  const raw = text(value);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(normalizeDigits(raw)))
    return { y: "", m: "", d: "" };
  const parts = date(normalizeDigits(raw))
    .split(/[^\d۰-۹]+/)
    .filter(Boolean);
  return { y: parts[0] ?? "", m: parts[1] ?? "", d: parts[2] ?? "" };
}

function placeName(value: unknown) {
  return text(value).replace(/^[\d۰-۹]+\s*/, "");
}

function box(on: boolean, label: string) {
  return `<label class="opt"><input type="checkbox" ${on ? "checked" : ""} disabled> ${esc(label)}</label>`;
}

function field(label: string, value: string, extra = "") {
  return `<div class="cell ${extra}"><label class="t">${esc(label)}</label><span class="val">${esc(show(value))}</span></div>`;
}

const DEGREE_OPTIONS = [
  ["زیر دیپلم و دیپلم", ["زیر دیپلم", "دیپلم"]],
  ["کاردانی", ["کاردانی"]],
  ["کارشناسی", ["کارشناسی"]],
  ["ارشد", ["کارشناسی ارشد"]],
  ["دکتری", ["دکترا"]],
  ["حوزوی", ["حوزوی"]],
] as const;

export function summaryHtml(model: SummaryModel, pdfHref: string) {
  const degreeSet = new Set(model.degrees);
  const posts = Array.from({ length: 6 }, (_, i) => model.posts[i] ?? { role: "", when: "" });
  const photo = model.photo
    ? `<img src="${esc(model.photo)}" alt="عکس">`
    : "عکس";
  return `<!DOCTYPE html>
<html lang="fa" dir="rtl">
<head>
<meta charset="utf-8">
<title>فرم اطلاعات کلی اعضا</title>
<style>
  @font-face { font-family: "Vazirmatn"; src: url("${FONT}"); font-weight: 700; }
  :root { --ink:#1b1f2a; --line:#2b3040; --soft:#f1f3f7; --accent:#1f4e6b; }
  * { box-sizing:border-box; }
  body { margin:0; background:#e6e9ef; font-family:"Vazirmatn",Tahoma,"Segoe UI",sans-serif; color:var(--ink); font-size:12px; }
  .page { width:210mm; min-height:390mm; max-width:100%; margin:12px auto; background:#fff; padding:7mm; box-shadow:0 2px 14px rgba(0,0,0,.15); display:flex; flex-direction:column; }
  h1 { margin:0; text-align:center; font-size:18px; font-weight:800; color:var(--accent); }
  .box { border:1.5px solid var(--line); flex:1; display:flex; flex-direction:column; }
  .row { display:flex; border-bottom:1.5px solid var(--line); min-height:34px; flex:1; }
  .row:last-child { border-bottom:0; }
  .cell { flex:1; padding:4px 6px; border-left:1.5px solid var(--line); display:flex; align-items:center; gap:6px; flex-wrap:wrap; min-width:0; }
  .cell:last-child { border-left:0; }
  .cell.w3 { flex:3; }
  .cell.title { flex:3 1 0; justify-content:center; }
  .cell.code { flex:2 1 0; flex-wrap:nowrap; }
  label.t { font-weight:700; white-space:nowrap; }
  .val { flex:1; min-width:24px; border-bottom:1px dotted #8a90a0; min-height:18px; padding:0 3px; }
  .cell.code .val { direction:ltr; text-align:left; white-space:nowrap; font-size:13px; }
  .opt { display:inline-flex; align-items:center; gap:3px; white-space:nowrap; }
  input[type=checkbox] { width:13px; height:13px; accent-color:var(--accent); }
  .row.head, .top { flex:0 0 auto; }
  .top { display:flex; }
  .top .fields { flex:1; min-width:0; }
  .photo { width:32mm; min-height:42mm; align-self:stretch; position:relative; border-right:1.5px solid var(--line); display:flex; align-items:center; justify-content:center; font-weight:700; color:#6b7285; background:var(--soft); overflow:hidden; }
  .photo img { position:absolute; inset:0; width:100%; height:100%; object-fit:cover; display:block; }
  .dates { display:flex; align-items:center; gap:3px; direction:ltr; }
  .dates b { min-width:28px; text-align:center; border-bottom:1px dotted #8a90a0; font-weight:400; }
  .dates b.y { min-width:42px; }
  table { width:100%; border-collapse:collapse; margin-top:6px; }
  th, td { border:1.5px solid var(--line); padding:4px 6px; text-align:center; height:30px; }
  th { background:var(--soft); font-weight:700; }
  .sign { display:flex; gap:8px; margin-top:6px; }
  .sign > div { flex:1; border:1.5px solid var(--line); border-radius:10px; padding:8px 10px; min-height:78px; display:flex; flex-direction:column; justify-content:space-between; }
  .sign .l { display:flex; gap:6px; align-items:center; font-weight:700; }
  .bar { text-align:center; margin:12px auto; }
  .bar a { font:inherit; display:inline-block; padding:8px 22px; border-radius:6px; background:var(--accent); color:#fff; text-decoration:none; }
  @media print {
    body { background:#fff; }
    .page { box-shadow:none; margin:0; padding:0; width:210mm; min-height:390mm; }
    .bar { display:none; }
    @page { size:210mm 406mm; margin:8mm; }
  }
</style>
</head>
<body>
<div class="bar"><a href="${esc(pdfHref)}">دانلود PDF</a></div>
<div class="page">
  <div class="box">
    <div class="row head" style="min-height:46px">
      <div class="cell title"><h1>فرم اطلاعات کلی اعضا</h1></div>
      ${field("شماره عضویت:", model.membershipNumber, "code")}
    </div>
    <div class="top">
      <div class="fields">
        <div class="row">
          ${field("نام:", model.firstName)}
          ${field("نام خانوادگی:", model.lastName)}
          ${field("نام پدر:", model.fatherName)}
        </div>
        <div class="row">
          ${field("کد ملی:", model.nationalId)}
          ${field("شماره شناسنامه:", model.idBookNumber)}
          ${field("صادره:", model.placeOfIssue)}
        </div>
        <div class="row">
          ${field("دین:", "")}
          ${field("مذهب:", model.religion)}
          ${field("تعداد فرزندان:", model.children)}
        </div>
        <div class="row">
          <div class="cell"><span class="t">وضعیت تأهل:</span>
            ${box(model.marital === "مجرد", "مجرد")}
            ${box(model.marital === "متأهل", "متأهل")}</div>
          <div class="cell"><span class="t">جنسیت:</span>
            ${box(model.gender === "مرد", "مرد")}
            ${box(model.gender === "زن", "زن")}</div>
        </div>
      </div>
      <div class="photo">${photo}</div>
    </div>
    <div class="row" style="border-top:1.5px solid var(--line)">
      <div class="cell w3"><span class="t">تحصیلات:</span>
        ${DEGREE_OPTIONS.map(([label, keys]) => box(keys.some((k) => degreeSet.has(k)), label)).join("")}
      </div>
    </div>
    <div class="row">
      ${field("رشته تحصیلی / گرایش:", model.major)}
      ${field("شغل:", model.job)}
    </div>
    <div class="row">
      ${field("تلفن ثابت:", model.phone)}
      ${field("تلفن محل کار:", model.workPhone)}
    </div>
    <div class="row">
      ${field("تلفن همراه:", model.mobile)}
      ${field("شماره تماس اضطراری:", model.emergency)}
    </div>
    <div class="row">
      <div class="cell"><span class="t">تاریخ تولد:</span><span class="dates"><b class="y">${esc(model.birth.y)}</b>/<b>${esc(model.birth.m)}</b>/<b>${esc(model.birth.d)}</b></span></div>
      <div class="cell"><span class="t">تاریخ فوت:</span><span class="dates"><b class="y"></b>/<b></b>/<b></b></span></div>
      ${field("نام معرف:", model.referrer)}
    </div>
    <div class="row">
      ${field("تخصص / مهارت:", model.skills)}
      <div class="cell"><span class="t">تاریخ عضویت:</span><span class="dates"><b class="y">${esc(model.membership.y)}</b>/<b>${esc(model.membership.m)}</b>/<b>${esc(model.membership.d)}</b></span></div>
    </div>
    <div class="row">
      ${field("استان:", model.province)}
      ${field("شهرستان:", model.city)}
      ${field("شماره حوزه:", model.district)}
    </div>
    <div class="row">${field("آدرس منزل:", model.homeAddress)}</div>
    <div class="row">${field("آدرس محل کار:", model.workAddress)}</div>
    <div class="row">${field("سوابق کاری:", model.workHistory)}</div>
  </div>
  <table aria-label="سمت‌های حزبی و تاریخ احکام">
    <thead><tr><th style="width:50%">سمت‌های حزبی</th><th>تاریخ احکام صادره</th></tr></thead>
    <tbody>
      ${posts
        .map(
          (post) =>
            `<tr><td>${esc(show(post.role))}</td><td>${esc(show(post.when))}</td></tr>`,
        )
        .join("")}
    </tbody>
  </table>
  <div class="sign">
    <div>
      <div class="l"><span>نام و نام خانوادگی تنظیم‌کننده:</span><span class="val"></span></div>
      <div class="l"><span>امضا و تاریخ:</span><span class="val"></span></div>
    </div>
    <div>
      <div class="l"><span>نام و نام خانوادگی ثبت رایانه‌ای:</span><span class="val"></span></div>
      <div class="l"><span>امضا و تاریخ:</span><span class="val"></span></div>
    </div>
  </div>
</div>
</body>
</html>`;
}

async function photoDataUri(data: Record<string, unknown>, photoId?: string | null) {
  const fromForm = Array.isArray(data.profilePhotos)
    ? data.profilePhotos.find((id) => typeof id === "string")
    : undefined;
  const id = photoId || (typeof fromForm === "string" ? fromForm : "");
  if (!id) return;
  const file = await db.file.findUnique({ where: { id } });
  if (!file?.mime.startsWith("image/")) return;
  try {
    const bytes = await storage.get(file.storageKey);
    return `data:${file.mime};base64,${bytes.toString("base64")}`;
  } catch {
    return;
  }
}

export async function loadMemberSummary(id: string): Promise<SummaryModel> {
  const member = await db.member.findUnique({
    where: { id },
    include: {
      person: true,
      request: { include: { primarySubmission: true } },
    },
  });
  check(member, 404, "عضو یافت نشد.");
  const data = (member.request.primarySubmission.data ?? {}) as Record<
    string,
    unknown
  >;
  const jobs = rows(data.jobs);
  const job =
    jobs.find((row) => row.employmentState === "در حال اشتغال") ??
    jobs[jobs.length - 1];
  const homes = rows(data.residences);
  const home = [...homes].reverse().find((row) => text(row.address));
  const studies = rows(data.educationHistory);
  const study = [...studies].reverse().find(
    (row) => text(row.degree) || text(row.major) || text(row.specialization),
  );
  const referrers = rows(data.referrers);
  const referrer = referrers
    .map((row) => [text(row.firstName), text(row.lastName)].filter(Boolean).join(" "))
    .filter(Boolean)
    .join("، ");
  const daughters = Number(data.daughtersCount);
  const sons = Number(data.sonsCount);
  const children =
    (Number.isFinite(daughters) ? daughters : 0) +
    (Number.isFinite(sons) ? sons : 0);
  const posts = rows(data.partyActivities).slice(0, 6).map((row) => ({
    role: clip(text(row.position), 80),
    when: [jalali(row.fromDate), jalali(row.toDate)]
      .map((part) => [part.y, part.m, part.d].filter(Boolean).join("/"))
      .filter(Boolean)
      .join(" تا "),
  }));
  return {
    id: member.id,
    membershipNumber: member.membershipNumber,
    photo: await photoDataUri(data, member.person.photoId),
    firstName: text(data.firstName) || member.person.firstName,
    lastName: text(data.lastName) || member.person.lastName,
    fatherName: text(data.fatherName) || member.person.fatherName || "",
    nationalId: text(data.nationalId) || member.person.nationalId || "",
    idBookNumber: text(data.idBookNumber),
    placeOfIssue: text(data.placeOfIssue),
    religion: text(data.religion),
    children: children ? String(children) : "",
    marital: text(data.maritalStatus),
    gender: text(data.gender),
    degrees: studies.map((row) => text(row.degree)).filter(Boolean),
    major: [text(study?.major), text(study?.specialization)]
      .filter(Boolean)
      .join(" / "),
    job: text(job?.jobType),
    phone: text(data.phone),
    workPhone: text(job?.workPhone),
    mobile: text(data.mobile) || member.person.mobile || "",
    emergency: text(data.virtualPhone),
    birth: jalali(data.birthDate || member.person.birthDate),
    referrer: clip(referrer, 80),
    skills: clip(text(data.skills), 120),
    membership: jalali(data.membershipDate),
    province: placeName(data.province),
    city: placeName(data.city),
    district: text(data.district),
    homeAddress: clip(text(home?.address), 160),
    workAddress: clip(text(job?.workAddress), 160),
    workHistory: clip(
      jobs
        .map((row) => text(row.jobType))
        .filter(Boolean)
        .join("، "),
      180,
    ),
    posts,
  };
}

export async function summaryPdf(html: string) {
  const exe = BROWSERS.find((file) => existsSync(file));
  check(exe, 500, "مرورگر لازم برای ساخت PDF روی سرور پیدا نشد.");
  const dir = await mkdtemp(path.join(os.tmpdir(), "icp-summary-"));
  const htmlPath = path.join(dir, "summary.html");
  const pdfPath = path.join(dir, "summary.pdf");
  const profile = path.join(dir, "profile");
  await writeFile(htmlPath, html, "utf8");
  const code = await new Promise<number>((resolve, reject) => {
    const child = spawn(
      exe!,
      [
        "--headless=new",
        "--disable-gpu",
        "--no-first-run",
        "--disable-extensions",
        "--no-pdf-header-footer",
        `--user-data-dir=${profile}`,
        `--print-to-pdf=${pdfPath}`,
        pathToFileURL(htmlPath).href,
      ],
      { windowsHide: true },
    );
    const timer = setTimeout(() => {
      child.kill();
      reject(new Error("pdf-timeout"));
    }, 25000);
    child.on("error", (error) => {
      clearTimeout(timer);
      reject(error);
    });
    child.on("exit", (status) => {
      clearTimeout(timer);
      resolve(status ?? 1);
    });
  }).catch(async (error) => {
    await rm(dir, { recursive: true, force: true });
    throw error;
  });
  check(code === 0 && existsSync(pdfPath), 500, "ساخت PDF ناموفق بود.");
  const bytes = await readFile(pdfPath);
  await rm(dir, { recursive: true, force: true });
  return bytes;
}
