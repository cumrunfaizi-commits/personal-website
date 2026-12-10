
(() => {
  'use strict';

  const root = document.documentElement;

  const toggle = document.querySelector('.language-toggle');
  const label = document.querySelector('.language-label');
  const menu = document.querySelector('.language-menu');
  const title = document.querySelector('title');
  const description = document.querySelector('meta[name="description"]');

  // زبان‌های پشتیبانی‌شده
  const supportedLanguages = [
    'fa', 'en', 'zh', 'ko', 'ja',
    'de', 'ar', 'fr', 'ru', 'es'
  ];

  // تنظیمات هر زبان
  const languageSettings = {
    fa: { dir: 'rtl', label: 'فارسی' },
    en: { dir: 'ltr', label: 'English' },
    zh: { dir: 'ltr', label: '中文' },
    ko: { dir: 'ltr', label: '한국어' },
    ja: { dir: 'ltr', label: '日本語' },
    de: { dir: 'ltr', label: 'Deutsch' },
    ar: { dir: 'rtl', label: 'العربية' },
    fr: { dir: 'ltr', label: 'Français' },
    ru: { dir: 'ltr', label: 'Русский' },
    es: { dir: 'ltr', label: 'Español' }
  };

  let currentLanguage = 'fa';
  let translations = {};

  // شناسه درخواست برای جلوگیری از تداخل بارگذاری زبان‌ها
  let languageRequestId = 0;

  // دریافت ترجمه از فایل زبان
  function getTranslation(path) {
    return path.split('.').reduce((value, key) => {
      return value?.[key];
    }, translations);
  }

  // باز و بسته کردن منوی زبان
  function setMenuState(isOpen) {
    if (!toggle || !menu) return;

    menu.hidden = !isOpen;
    toggle.setAttribute('aria-expanded', String(isOpen));
    toggle.classList.toggle('is-open', isOpen);
  }

  // به‌روزرسانی زبان انتخاب‌شده در منو
  function updateLanguageMenu() {
    const settings = languageSettings[currentLanguage];

    if (label && settings) {
      label.textContent = settings.label;
    }

    document.querySelectorAll('.language-option').forEach((option) => {
      const isSelected = option.dataset.language === currentLanguage;

      option.setAttribute('aria-checked', String(isSelected));
      option.classList.toggle('active', isSelected);
    });
  }

  // ذخیره زبان انتخاب‌شده
  function saveLanguage(language) {
    try {
      localStorage.setItem('cck-language', language);
    } catch (error) {
      console.warn('Could not save language preference:', error);
    }
  }

  // دریافت زبان ذخیره‌شده
  function getSavedLanguage() {
    try {
      const saved = localStorage.getItem('cck-language');

      return supportedLanguages.includes(saved) ? saved : 'fa';

    } catch (error) {
      return 'fa';
    }
  }

  // اعمال ترجمه‌ها روی صفحه
  function applyLanguage() {
    const settings = languageSettings[currentLanguage];

    if (!settings) return;

    // تنظیم زبان و جهت صفحه
    root.lang = currentLanguage;
    root.dir = settings.dir;
    document.body.dir = settings.dir;

    // ترجمه متن‌های معمولی
    document.querySelectorAll('[data-i18n]').forEach((element) => {
      const value = getTranslation(element.dataset.i18n);

      if (value !== undefined) {
        element.textContent = value;
      }
    });

    // ترجمه متن‌هایی که شامل HTML هستند
    document.querySelectorAll('[data-i18n-html]').forEach((element) => {
      const value = getTranslation(element.dataset.i18nHtml);

      if (value !== undefined) {
        element.innerHTML = value;
      }
    });

    // ترجمه راهنمای ورودی‌ها
    document.querySelectorAll('[data-i18n-placeholder]').forEach((element) => {
      const value = getTranslation(element.dataset.i18nPlaceholder);

      if (value !== undefined) {
        element.placeholder = value;
      }
    });

    // ترجمه برچسب‌های دسترس‌پذیری
    document.querySelectorAll('[data-i18n-aria]').forEach((element) => {
      const value = getTranslation(element.dataset.i18nAria);

      if (value !== undefined) {
        element.setAttribute('aria-label', value);
      }
    });

    // عنوان صفحه
    if (title) {
      title.textContent =
        getTranslation(document.body.dataset.titleKey || 'site.title') || title.textContent;
    }

    // توضیحات صفحه
    if (description) {
      description.content =
        getTranslation('site.description') || description.content;
    }

    // برچسب دکمه انتخاب زبان
    if (toggle) {
      toggle.setAttribute(
        'aria-label',
        getTranslation('ui.selectLanguage') || 'Select language'
      );
    }

    // برچسب دکمه منوی موبایل
    document.querySelectorAll('.menu-toggle').forEach((button) => {
      button.setAttribute(
        'aria-label',
        getTranslation('ui.openMenu') || 'Open menu'
      );
    });

    // برچسب لوگوی سایت
    document.querySelectorAll('.brand').forEach((brand) => {
      brand.setAttribute(
        'aria-label',
        getTranslation('ui.home') || 'Home'
      );
    });

    // برچسب بازگشت به بالای صفحه
    document.querySelectorAll('.theme-mark, .back-top').forEach((element) => {
      element.setAttribute(
        'aria-label',
        getTranslation('footer.backToTop') || 'Back to top'
      );
    });

    // تنظیم جهت کلی صفحه
    document.body.classList.toggle('rtl', settings.dir === 'rtl');
    document.body.classList.toggle('ltr', settings.dir === 'ltr');

    // به‌روزرسانی منوی زبان
    updateLanguageMenu();

    // اطلاع به بقیه اسکریپت‌ها (مثل فعالیت گیت‌هاب)
    window.dispatchEvent(new CustomEvent('site:language', {
      detail: { language: currentLanguage, t: getTranslation }
    }));
  }

  // بارگذاری فایل زبان
  async function loadLanguage(language) {
    if (!supportedLanguages.includes(language)) {
      language = 'fa';
    }

    // ایجاد شناسه جدید برای این درخواست
    const requestId = ++languageRequestId;

    try {
      const response = await fetch(`assets/i18n/${language}.json`);

      if (!response.ok) {
        throw new Error(`Could not load ${language}.json`);
      }

      const data = await response.json();

      if (!data || typeof data !== 'object') {
        throw new Error(`Invalid translation file: ${language}.json`);
      }

      // جلوگیری از اعمال پاسخ درخواست‌های قدیمی
      if (requestId !== languageRequestId) return;

      // ثبت ترجمه‌ها و زبان جدید
      translations = data;
      currentLanguage = language;

      // اعمال ترجمه‌ها
      applyLanguage();

      // ذخیره انتخاب کاربر
      saveLanguage(language);

      // به‌روزرسانی منو
      updateLanguageMenu();

    } catch (error) {
      // اگر درخواست جدیدتری شروع شده باشد، این خطا نادیده گرفته می‌شود
      if (requestId !== languageRequestId) return;

      console.error('Language loading error:', error);

      // در صورت خطا، بازگشت به زبان فارسی
      if (language !== 'fa') {
        await loadLanguage('fa');
      }
    }
  }

  // راه‌اندازی منوی انتخاب زبان
  function initializeLanguageMenu() {
    if (!toggle || !menu) {
      console.error('Language menu elements were not found.');
      return;
    }

    // وضعیت اولیه منو
    setMenuState(false);

    // باز و بسته شدن منو
    toggle.addEventListener('click', (event) => {
      event.stopPropagation();

      const isOpen = toggle.getAttribute('aria-expanded') === 'true';

      setMenuState(!isOpen);
    });

    // انتخاب زبان از منو
    menu.addEventListener('click', (event) => {
      const target = event.target;

      if (!(target instanceof Element)) return;

      const option = target.closest('.language-option');

      if (!option || !menu.contains(option)) return;

      const selectedLanguage = option.dataset.language;

      if (!supportedLanguages.includes(selectedLanguage)) return;

      setMenuState(false);

      if (selectedLanguage !== currentLanguage) {
        loadLanguage(selectedLanguage);
      }
    });

    // بستن منو با کلیک بیرون از آن
    document.addEventListener('click', (event) => {
      const target = event.target;

      if (
        target instanceof Element &&
        !target.closest('.language-picker')
      ) {
        setMenuState(false);
      }
    });

    // بستن منو با کلید Escape
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        const isOpen = toggle.getAttribute('aria-expanded') === 'true';

        if (isOpen) {
          setMenuState(false);
          toggle.focus();
        }
      }
    });

    // به‌روزرسانی وضعیت اولیه منو
    updateLanguageMenu();
  }

  // راه‌اندازی سیستم زبان
  initializeLanguageMenu();

  // بارگذاری زبان ذخیره‌شده
  loadLanguage(getSavedLanguage());

})();
