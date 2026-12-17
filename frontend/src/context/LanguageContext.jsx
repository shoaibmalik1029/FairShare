import { createContext, useContext, useEffect, useState } from 'react';

const TRANSLATIONS = {
  en: {
    dashboard: 'Dashboard',
    expenses: 'Expenses',
    balances: 'Balances',
    settlements: 'Settlements',
    recurring: 'Recurring',
    chores: 'Chores',
    shopping: 'Shopping',
    members: 'Members',
    budgets: 'Budgets',
    activity: 'Activity',
    signOut: 'Sign Out',
    manageHouseholds: 'Manage Households',
    tour: 'Tour',
  },
  ur: {
    dashboard: 'ڈیش بورڈ',
    expenses: 'اخراجات',
    balances: 'حساب کتاب',
    settlements: 'ادائیگیاں',
    recurring: 'ماہانہ بل',
    chores: 'گھریلو کام',
    shopping: 'خریداری کی فہرست',
    members: 'اراکین',
    budgets: 'بجٹ',
    activity: 'سرگرمیاں',
    signOut: 'لاگ آؤٹ',
    manageHouseholds: 'گھر تبدیل کریں',
    tour: 'رہنمائی',
  },
};

const LanguageContext = createContext(null);

export function LanguageProvider({ children }) {
  const [lang, setLang] = useState(
    () => localStorage.getItem('fairshare_lang') || 'en'
  );

  useEffect(() => {
    localStorage.setItem('fairshare_lang', lang);
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ur' ? 'rtl' : 'ltr';
  }, [lang]);

  const toggleLang = () => setLang((prev) => (prev === 'en' ? 'ur' : 'en'));
  const t = (key) => TRANSLATIONS[lang]?.[key] || TRANSLATIONS.en[key] || key;

  return (
    <LanguageContext.Provider value={{ lang, setLang, toggleLang, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useLanguage must be used inside LanguageProvider');
  return ctx;
}
