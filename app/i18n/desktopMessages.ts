import type { Locale } from "./types";

export type DesktopMessages = {
  menu: { apps: string; support: string; privacy: string; terms: string; language: string; navigationLabel: string; openMenu: string; closeMenu: string; languageOptions: string };
  dock: { label: string; openWindow: string };
  window: { label: string; titlebar: string; titlebarSingle: string; close: string; minimize: string; maximize: string; restore: string; alreadyFull: string; resize: string };
  apps: { intro: string; back: string; comingSoon: string; screenshotAlt: string; support: string };
  about: { motto: string; policies: string; business: string; deleteAccount: string };
  contact: { intro: string; name: string; email: string; message: string; compose: string; notice: string; prepared: string; support: string };
};

export const EN_DESKTOP_MESSAGES: DesktopMessages = {
  menu: { apps: "Apps", support: "Support", privacy: "Privacy", terms: "Terms", language: "Language", navigationLabel: "Site navigation", openMenu: "Open site menu", closeMenu: "Close site menu", languageOptions: "Choose a language" },
  dock: { label: "Desktop dock", openWindow: "Open {name}" },
  window: { label: "{name} window", titlebar: "{name} window title bar. Use arrow keys to move.", titlebarSingle: "{name} window title bar", close: "Close {name}", minimize: "Minimize {name}", maximize: "Maximize {name}", restore: "Restore {name}", alreadyFull: "{name} already fills the available workspace", resize: "Resize {name} window with arrow keys" },
  apps: { intro: "All SAME STUDIO apps in one place.", back: "Apps list", comingSoon: "Coming soon", screenshotAlt: "Actual {name} app screen", support: "Support" },
  about: { motto: "Small apps, made with a lot of care.", policies: "Support and policies", business: "Business information", deleteAccount: "Delete Account" },
  contact: { intro: "For app questions, partnerships or bug reports, email us.", name: "Name", email: "Email", message: "Message", compose: "Compose in mail app", notice: "We'll open your mail app with your draft. Send it from there.", prepared: "We requested your mail app to open. Send it from the app.", support: "Support contact information" },
};

const KO_DESKTOP_MESSAGES: DesktopMessages = {
  menu: { apps: "Apps", support: "Support", privacy: "Privacy", terms: "Terms", language: "Language", navigationLabel: "사이트 탐색", openMenu: "사이트 메뉴 열기", closeMenu: "사이트 메뉴 닫기", languageOptions: "언어 선택" },
  dock: { label: "데스크톱 Dock", openWindow: "{name} 열기" },
  window: { label: "{name} 창", titlebar: "{name} 창 제목 표시줄. 화살표 키로 이동하세요.", titlebarSingle: "{name} 창 제목 표시줄", close: "{name} 닫기", minimize: "{name} 최소화", maximize: "{name} 최대화", restore: "{name} 복원", alreadyFull: "{name} 창이 이미 작업 공간을 가득 채우고 있습니다", resize: "화살표 키로 {name} 창 크기 조절" },
  apps: { intro: "SAME STUDIO의 모든 앱을 한곳에서 만나보세요.", back: "앱 목록", comingSoon: "출시 예정", screenshotAlt: "실제 {name} 앱 화면", support: "고객 지원" },
  about: { motto: "작은 앱에 정성을 담습니다.", policies: "고객 지원 및 정책", business: "사업자 정보", deleteAccount: "계정 삭제" },
  contact: { intro: "앱 문의, 제휴 또는 오류 제보는 이메일로 보내주세요.", name: "이름", email: "이메일", message: "문의 내용", compose: "메일 앱에서 작성", notice: "작성한 초안을 메일 앱에서 엽니다. 앱에서 직접 보내주세요.", prepared: "메일 앱을 열도록 요청했습니다. 앱에서 직접 보내주세요.", support: "고객 지원 연락처 정보" },
};

const JA_DESKTOP_MESSAGES: DesktopMessages = {
  menu: { apps: "アプリ", support: "サポート", privacy: "プライバシー", terms: "利用規約", language: "言語", navigationLabel: "サイトナビゲーション", openMenu: "サイトメニューを開く", closeMenu: "サイトメニューを閉じる", languageOptions: "言語を選択" },
  dock: { label: "デスクトップDock", openWindow: "{name}を開く" },
  window: { label: "{name}ウィンドウ", titlebar: "{name}ウィンドウのタイトルバー。矢印キーで移動できます。", titlebarSingle: "{name}ウィンドウのタイトルバー", close: "{name}を閉じる", minimize: "{name}を最小化", maximize: "{name}を最大化", restore: "{name}を元に戻す", alreadyFull: "{name}はすでに作業領域全体に表示されています", resize: "矢印キーで{name}ウィンドウのサイズを変更" },
  apps: { intro: "SAME STUDIOのすべてのアプリをひとつの場所に。", back: "アプリ一覧", comingSoon: "近日公開", screenshotAlt: "{name}アプリの実際の画面", support: "サポート" },
  about: { motto: "小さなアプリに、たくさんの思いやりを。", policies: "サポートと各種ポリシー", business: "事業者情報", deleteAccount: "アカウント削除" },
  contact: { intro: "アプリに関する質問、提携のご相談、不具合の報告はメールでお知らせください。", name: "お名前", email: "メールアドレス", message: "お問い合わせ内容", compose: "メールアプリで作成", notice: "下書きをメールアプリで開きます。メールアプリから送信してください。", prepared: "メールアプリを開くように要求しました。アプリから送信してください。", support: "サポート連絡先" },
};

const ZH_CN_DESKTOP_MESSAGES: DesktopMessages = {
  menu: { apps: "应用", support: "支持", privacy: "隐私", terms: "条款", language: "语言", navigationLabel: "网站导航", openMenu: "打开网站菜单", closeMenu: "关闭网站菜单", languageOptions: "选择语言" },
  dock: { label: "桌面 Dock", openWindow: "打开{name}" },
  window: { label: "{name}窗口", titlebar: "{name}窗口标题栏。使用方向键移动。", titlebarSingle: "{name}窗口标题栏", close: "关闭{name}", minimize: "最小化{name}", maximize: "最大化{name}", restore: "还原{name}", alreadyFull: "{name}已占满可用工作区", resize: "使用方向键调整{name}窗口大小" },
  apps: { intro: "在一个地方查看 SAME STUDIO 的所有应用。", back: "应用列表", comingSoon: "即将推出", screenshotAlt: "{name}应用的实际界面", support: "支持" },
  about: { motto: "用心做好每一款小应用。", policies: "支持与政策", business: "企业信息", deleteAccount: "删除账户" },
  contact: { intro: "如有应用问题、合作意向或错误反馈，请发送邮件联系我们。", name: "姓名", email: "电子邮件", message: "留言", compose: "在邮件应用中撰写", notice: "我们会在邮件应用中打开您的草稿，请在那里发送。", prepared: "已请求打开邮件应用，请在应用中发送。", support: "支持联系信息" },
};

const ZH_TW_DESKTOP_MESSAGES: DesktopMessages = {
  menu: { apps: "應用程式", support: "支援", privacy: "隱私權", terms: "條款", language: "語言", navigationLabel: "網站導覽", openMenu: "開啟網站選單", closeMenu: "關閉網站選單", languageOptions: "選擇語言" },
  dock: { label: "桌面 Dock", openWindow: "開啟{name}" },
  window: { label: "{name}視窗", titlebar: "{name}視窗標題列。使用方向鍵移動。", titlebarSingle: "{name}視窗標題列", close: "關閉{name}", minimize: "最小化{name}", maximize: "最大化{name}", restore: "還原{name}", alreadyFull: "{name}已填滿可用工作區", resize: "使用方向鍵調整{name}視窗大小" },
  apps: { intro: "在同一個地方瀏覽 SAME STUDIO 的所有應用程式。", back: "應用程式列表", comingSoon: "即將推出", screenshotAlt: "{name}應用程式的實際畫面", support: "支援" },
  about: { motto: "用心做好每一款小應用程式。", policies: "支援與政策", business: "商業資訊", deleteAccount: "刪除帳戶" },
  contact: { intro: "如有應用程式問題、合作提案或錯誤回報，請寄信給我們。", name: "姓名", email: "電子郵件", message: "訊息", compose: "在郵件應用程式中撰寫", notice: "我們會在郵件應用程式中開啟您的草稿，請在該應用程式中寄出。", prepared: "已要求開啟郵件應用程式，請在應用程式中寄出。", support: "支援聯絡資訊" },
};

export const desktopMessages: Record<Locale, DesktopMessages> = {
  ko: KO_DESKTOP_MESSAGES,
  en: EN_DESKTOP_MESSAGES,
  ja: JA_DESKTOP_MESSAGES,
  "zh-CN": ZH_CN_DESKTOP_MESSAGES,
  "zh-TW": ZH_TW_DESKTOP_MESSAGES,
};

export function getDesktopMessages(locale: Locale): DesktopMessages {
  return desktopMessages[locale];
}
