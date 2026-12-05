import { getMessages } from "./i18n/messages";
import { getRequestLocale } from "./i18n/requestLocale";
import type { Locale } from "./i18n/types";
import { SITE_NAME } from "./lib/seo";
import "./public-fallback.css";

const titles: Record<Locale, string> = {
  ko: "페이지를 찾을 수 없습니다",
  en: "Page not found",
  ja: "ページが見つかりません",
  "zh-CN": "找不到页面",
  "zh-TW": "找不到頁面",
};

export default async function NotFound() {
  const locale = await getRequestLocale();
  const title = titles[locale];
  return (
    <main className="public-fallback" data-public-not-found="">
      <title>{`${title} | ${SITE_NAME}`}</title>
      <h1>{title}</h1>
      {/* A fresh document entry recovers from a routing error and replays the home intro. */}
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a href="/">{getMessages(locale).navigation.home}</a>
    </main>
  );
}
