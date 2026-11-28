import { readFile, readdir, stat } from 'node:fs/promises';
import path from 'node:path';

const root = process.cwd();
const checks = [];
const add = (name, ok, detail = '') => checks.push({ name, ok, detail });
const read = async (relative) => readFile(path.join(root, relative), 'utf8');
const exists = async (relative) => { try { await stat(path.join(root, relative)); return true; } catch { return false; } };

const required = [
  'src/lib/auth.ts', 'src/lib/private-storage.ts', 'src/lib/zarinpal.ts',
  'src/app/api/payments/zarinpal/request/route.ts', 'src/app/api/payments/zarinpal/callback/route.ts',
  'src/app/api/projects/[projectId]/accept-offer/route.ts', 'src/app/api/projects/[projectId]/delivery/route.ts',
  'src/app/api/projects/[projectId]/delivery/files/route.ts', 'src/app/api/delivery-files/[fileId]/download/route.ts',
  'src/app/api/cron/auto-release/route.ts', 'src/app/api/support/route.ts',
];
for (const file of required) add(`وجود ${file}`, await exists(file));

const auth = await read('src/lib/auth.ts');
add('کوکی نشست HttpOnly', /httpOnly:\s*true/.test(auth));
add('کوکی نشست SameSite', /sameSite:\s*["']lax["']/.test(auth));
add('اعتبارسنجی حداقل طول کلید نشست', /value\.length\s*<\s*32/.test(auth));

const middleware = await read('src/middleware.ts');
add('محدودسازی درخواست‌های تغییردهنده به مبدأ همسان', /UNSAFE_METHODS/.test(middleware) && /isSameOrigin/.test(middleware));
add('هدر جلوگیری از MIME sniffing', /X-Content-Type-Options/.test(middleware));

const payment = await read('src/app/api/payments/zarinpal/callback/route.ts');
add('تأیید پرداخت سمت سرور', /zarinpalVerifyUrl/.test(payment) && /merchant_id/.test(payment));
add('ثبت رویداد پرداخت یکتا', /paymentEvent\.create/.test(payment) && /eventId/.test(payment));
add('تأمین وجه فقط پس از تأیید', /status:\s*["']FUNDED["']/.test(payment));

const delivery = await read('src/app/api/projects/[projectId]/delivery/route.ts');
add('تحویل فقط با امانت تأمین‌شده', /escrow\.status\s*!==\s*["']FUNDED["']/.test(delivery));
add('مسدودسازی آزادسازی هنگام اختلاف باز', /DISPUTE_OPEN/.test(delivery) || /openDispute/.test(delivery));
add('ثبت دفترکل هنگام آزادسازی', /ledgerEntry\.create/.test(delivery));

const storage = await read('src/lib/private-storage.ts');
add('رد مسیر فایل داخل public', /publicDir/.test(storage) && /startsWith\(publicDir/.test(storage));
add('نام ذخیره‌سازی تصادفی', /randomUUID/.test(storage));
add('پویش ClamAV', /scanWithClamAV/.test(storage) && /INSTREAM/.test(storage));

const upload = await read('src/app/api/projects/[projectId]/delivery/files/route.ts');
add('محدودیت اندازه و تعداد فایل', /MAX_BYTES/.test(upload) && /MAX_COUNT/.test(upload));
add('بررسی امضای واقعی فایل', /detectSignature/.test(upload));
add('عدم پذیرش فایل بدون پویش در تولید', /NODE_ENV\s*===\s*["']production["']/.test(upload) && /SCANNER_UNAVAILABLE/.test(upload));

const cron = await read('src/app/api/cron/auto-release/route.ts');
add('احراز هویت زمان‌بند با مقایسه امن', /timingSafeEqual/.test(cron) && /CRON_SECRET/.test(cron));
add('مهلت بررسی هفت‌روزه و کنترل اختلاف', /reviewDeadlineAt/.test(cron) && /DISPUTE/.test(cron));

const otp = await read('src/app/api/auth/email/verify/route.ts');
add('انقضای کد و سقف تلاش', /expiresAt/.test(otp) && /attempts/.test(otp));
add('مصرف یک‌باره کد تأیید', /usedAt:\s*new Date\(\)/.test(otp));

const walk = async (dir) => {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    if (entry.name === 'node_modules' || entry.name === '.next' || entry.name === '.git') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...await walk(full));
    else if (/\.(ts|tsx|js|mjs)$/.test(entry.name)) files.push(full);
  }
  return files;
};
const sourceFiles = await walk(path.join(root, 'src'));
let stubCount = 0;
for (const file of sourceFiles) {
  const content = await readFile(file, 'utf8');
  if (/TODO_IMPLEMENT|NOT_IMPLEMENTED|throw new Error\(["']TODO/.test(content)) stubCount++;
}
add('نبود نشانگر صریح پیاده‌سازی ناقص در کدهای src', stubCount === 0, `${stubCount} مورد`);

let failed = 0;
for (const item of checks) {
  console.log(`${item.ok ? 'PASS' : 'FAIL'}  ${item.name}${item.detail ? ` — ${item.detail}` : ''}`);
  if (!item.ok) failed++;
}
console.log(`\nنتیجه: ${checks.length - failed}/${checks.length} بررسی ایستا موفق`);
if (failed) process.exitCode = 1;
