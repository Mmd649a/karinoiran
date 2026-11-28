import path from 'node:path';

const production = process.env.NODE_ENV === 'production';
const errors = [];
const warnings = [];
const need = (name, test, message) => {
  if (!test) errors.push(`${name}: ${message}`);
};

need('DATABASE_URL', Boolean(process.env.DATABASE_URL), 'آدرس پایگاه داده تنظیم نشده است.');
need('AUTH_SECRET', (process.env.AUTH_SECRET || '').length >= 32, 'باید دست‌کم ۳۲ نویسه تصادفی باشد.');
need('APP_BASE_URL', Boolean(process.env.APP_BASE_URL), 'نشانی اصلی برنامه تنظیم نشده است.');
need('PRIVATE_FILE_STORAGE_DIR', Boolean(process.env.PRIVATE_FILE_STORAGE_DIR), 'مسیر پایدار فایل‌های خصوصی تنظیم نشده است.');

if (production) {
  need('APP_BASE_URL', (process.env.APP_BASE_URL || '').startsWith('https://'), 'در محیط تولید باید HTTPS باشد.');
  need('PUBLIC_SITE_URL', (process.env.PUBLIC_SITE_URL || '').startsWith('https://'), 'نشانی عمومی HTTPS تنظیم نشده است.');
  need('ZARINPAL_MERCHANT_ID', Boolean(process.env.ZARINPAL_MERCHANT_ID), 'شناسه پذیرنده تنظیم نشده است.');
  need('ZARINPAL_SANDBOX', process.env.ZARINPAL_SANDBOX === 'false', 'برای تولید باید false باشد.');
  need('CRON_SECRET', (process.env.CRON_SECRET || '').length >= 32, 'باید حداقل ۳۲ نویسه تصادفی باشد.');
  need('SMTP_USER', Boolean(process.env.SMTP_USER), 'حساب ارسال ایمیل تنظیم نشده است.');
  need('SMTP_APP_PASSWORD', Boolean(process.env.SMTP_APP_PASSWORD), 'گذرواژه برنامه SMTP تنظیم نشده است.');
  need('CLAMAV_HOST', Boolean(process.env.CLAMAV_HOST), 'نشانی سرویس ضدبدافزار تنظیم نشده است.');
  need('CLAMAV_PORT', Number.isInteger(Number(process.env.CLAMAV_PORT)) && Number(process.env.CLAMAV_PORT) > 0, 'درگاه سرویس ضدبدافزار معتبر نیست.');
  need('EMAIL_TEST_MODE', process.env.EMAIL_TEST_MODE !== 'true', 'حالت آزمایشی ایمیل نباید در تولید روشن باشد.');
  need('ALLOW_UNSCANNED_FILES_DEV', process.env.ALLOW_UNSCANNED_FILES_DEV !== 'true', 'بارگذاری بدون پویش نباید در تولید مجاز باشد.');
  if (process.env.ZARINPAL_SANDBOX === 'true') warnings.push('درگاه زرین‌پال هنوز روی محیط آزمایشی است.');
}

if (process.env.PRIVATE_FILE_STORAGE_DIR) {
  const root = path.resolve(process.env.PRIVATE_FILE_STORAGE_DIR);
  const publicDir = path.resolve(process.cwd(), 'public');
  need('PRIVATE_FILE_STORAGE_DIR', root !== publicDir && !root.startsWith(publicDir + path.sep), 'فضای ذخیره‌سازی نباید داخل public باشد.');
}

if (errors.length) {
  console.error('\nپیش‌بررسی کارینو ناموفق بود:');
  for (const error of errors) console.error(`- ${error}`);
  for (const warning of warnings) console.warn(`هشدار: ${warning}`);
  process.exitCode = 1;
} else {
  console.log(production ? 'پیش‌بررسی متغیرهای محیط تولید: موفق' : 'پیش‌بررسی پایه: موفق');
  for (const warning of warnings) console.warn(`هشدار: ${warning}`);
}
