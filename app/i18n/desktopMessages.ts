import type { Locale } from "./types";

export type DesktopMessages = {
  home: {
    label: string;
    clock: string;
    calendar: string;
    widgetActions: string;
    widgetMove: string;
    widgetReset: string;
    widgetResetAll: string;
    widgetInstructions: string;
    widgetMoving: string;
    widgetSaved: string;
    widgetNotSaved: string;
    widgetCancelled: string;
    widgetResetDone: string;
    widgetsResetDone: string;
  };
  menu: { apps: string; support: string; privacy: string; terms: string; language: string; navigationLabel: string; openMenu: string; closeMenu: string; languageOptions: string };
  dock: { label: string; openWindow: string };
  window: { label: string; titlebar: string; titlebarSingle: string; close: string; minimize: string; maximize: string; restore: string; alreadyFull: string; resize: string };
  windowNames: { apps: string; about: string; contact: string };
  apps: { intro: string; back: string; comingSoon: string; screenshotAlt: string; support: string; loadingStore: string; storeLoadFailed: string; retryStoreLoad: string };
  about: {
    motto: string;
    policies: string;
    business: string;
    deleteAccount: string;
    studioType: string;
    website: string;
    copy: string;
    copied: string;
    copyFailed: string;
    developer: string;
    businessType: string;
    establishedDate: string;
    businessAddress: string;
    mailOrderRegistrationNumber: string;
    officialLinks: string;
    copyValue: string;
  };
  contact: {
    intro: string;
    application: string;
    chooseApplication: string;
    etc: string;
    subject: string;
    email: string;
    message: string;
    compose: string;
    notice: string;
    prepared: string;
    support: string;
    subjectPlaceholder: string;
    emailPlaceholder: string;
    messagePlaceholder: string;
    applicationRequired: string;
    subjectRequired: string;
    emailRequired: string;
    emailInvalid: string;
    messageRequired: string;
    copyAddress: string;
    copyDraft: string;
    copiedAddress: string;
    copiedDraft: string;
    copyFailed: string;
    manualCopy: string;
    longDraft: string;
    replyEmail: string;
  };
};

export const EN_DESKTOP_MESSAGES: DesktopMessages = {
  home: {
    label: "Desktop home", clock: "Local clock", calendar: "Current month calendar",
    widgetActions: "Widget actions", widgetMove: "Move widget", widgetReset: "Reset this widget’s position", widgetResetAll: "Reset all widget positions",
    widgetInstructions: "Hold to drag. Press Enter or Space for widget actions.", widgetMoving: "Use the arrow keys to move. Press Enter to save or Escape to cancel.",
    widgetSaved: "Widget position saved.", widgetCancelled: "Widget move cancelled.", widgetResetDone: "Widget position reset.", widgetsResetDone: "Widget positions reset.",
    widgetNotSaved: "Widget changes couldn’t be saved. They apply in this tab for now.",
  },
  menu: { apps: "Apps", support: "Support", privacy: "Privacy", terms: "Terms", language: "Language", navigationLabel: "Site navigation", openMenu: "Open site menu", closeMenu: "Close site menu", languageOptions: "Choose a language" },
  dock: { label: "Desktop dock", openWindow: "Open {name}" },
  window: { label: "{name} window", titlebar: "{name} window title bar. Use arrow keys to move.", titlebarSingle: "{name} window title bar", close: "Close {name}", minimize: "Minimize {name}", maximize: "Maximize {name}", restore: "Restore {name}", alreadyFull: "{name} already fills the available workspace", resize: "Resize {name} window with arrow keys" },
  windowNames: { apps: "Apps", about: "About", contact: "Contact" },
  apps: { intro: "All SAME STUDIO apps in one place.", back: "Apps list", comingSoon: "Coming soon", screenshotAlt: "Actual {name} app screen", support: "Support", loadingStore: "Loading app details…", storeLoadFailed: "App details couldn’t load.", retryStoreLoad: "Try again" },
  about: { motto: "Small apps, made with a lot of care.", policies: "Support and policies", business: "Business information", deleteAccount: "Delete Account", studioType: "Independent App Studio", website: "Website", copy: "Copy", copied: "Copied.", copyFailed: "Couldn't copy to the clipboard.", developer: "Developer", businessType: "Business type", establishedDate: "Date established", businessAddress: "Business address", mailOrderRegistrationNumber: "Mail-order business registration number", officialLinks: "Official links", copyValue: "Copy {label}" },
  contact: {
    intro: "For app questions, partnerships, or bug reports, email us.",
    application: "Application",
    chooseApplication: "Choose an app to contact us about.",
    etc: "Etc.",
    subject: "Subject",
    email: "Email",
    message: "Message",
    compose: "Compose email",
    notice: "Your draft will open in your mail app. Please send it from there.",
    prepared: "We requested that your mail app open. We can't confirm whether it opened or the email was sent.",
    support: "Support contact information",
    subjectPlaceholder: "e.g., Restore a premium purchase",
    emailPlaceholder: "e.g., example@email.com",
    messagePlaceholder: "e.g., I ran into a problem while using the app. Please describe it in detail.",
    applicationRequired: "Choose an app to contact us about.",
    subjectRequired: "Enter a subject.",
    emailRequired: "Enter your email address.",
    emailInvalid: "Enter a valid email address.",
    messageRequired: "Enter a message.",
    copyAddress: "Copy support email address",
    copyDraft: "Copy email draft",
    copiedAddress: "Support email address copied.",
    copiedDraft: "Email draft copied.",
    copyFailed: "Couldn't copy to the clipboard.",
    manualCopy: "Select and copy the draft shown here, then paste it into your mail app.",
    longDraft: "This draft is too long to open directly. Copy it and paste it into a new email.",
    replyEmail: "Reply email",
  },
};

const KO_DESKTOP_MESSAGES: DesktopMessages = {
  home: {
    label: "데스크톱 홈", clock: "현지 시계", calendar: "이번 달 달력",
    widgetActions: "위젯 작업", widgetMove: "위젯 이동", widgetReset: "이 위젯 위치 초기화", widgetResetAll: "모든 위젯 위치 초기화",
    widgetInstructions: "길게 눌러 드래그하세요. Enter 또는 Space를 눌러 위젯 작업을 여세요.", widgetMoving: "화살표 키로 이동하세요. Enter를 눌러 저장하거나 Escape를 눌러 취소하세요.",
    widgetSaved: "위젯 위치를 저장했습니다.", widgetCancelled: "위젯 이동을 취소했습니다.", widgetResetDone: "위젯 위치를 초기화했습니다.", widgetsResetDone: "위젯 위치를 모두 초기화했습니다.",
    widgetNotSaved: "위젯 변경 사항을 저장하지 못했습니다. 현재 탭에서만 적용됩니다.",
  },
  menu: { apps: "앱", support: "고객지원", privacy: "개인정보", terms: "이용약관", language: "언어", navigationLabel: "사이트 탐색", openMenu: "사이트 메뉴 열기", closeMenu: "사이트 메뉴 닫기", languageOptions: "언어 선택" },
  dock: { label: "데스크톱 Dock", openWindow: "{name} 열기" },
  window: { label: "{name} 창", titlebar: "{name} 창 제목 표시줄. 화살표 키로 이동하세요.", titlebarSingle: "{name} 창 제목 표시줄", close: "{name} 닫기", minimize: "{name} 최소화", maximize: "{name} 최대화", restore: "{name} 복원", alreadyFull: "{name} 창이 이미 작업 공간을 가득 채우고 있습니다", resize: "화살표 키로 {name} 창 크기 조절" },
  windowNames: { apps: "앱", about: "소개", contact: "문의" },
  apps: { intro: "SAME STUDIO의 모든 앱을 한곳에서 만나보세요.", back: "앱 목록", comingSoon: "출시 예정", screenshotAlt: "실제 {name} 앱 화면", support: "고객 지원", loadingStore: "앱 정보를 불러오는 중…", storeLoadFailed: "앱 정보를 불러오지 못했습니다.", retryStoreLoad: "다시 시도" },
  about: { motto: "작은 앱에 정성을 담습니다.", policies: "고객 지원 및 정책", business: "사업자 정보", deleteAccount: "계정 삭제", studioType: "독립 앱 스튜디오", website: "웹사이트", copy: "복사", copied: "복사했습니다.", copyFailed: "클립보드에 복사하지 못했습니다.", developer: "개발자", businessType: "사업자 유형", establishedDate: "개업일", businessAddress: "사업장 소재지", mailOrderRegistrationNumber: "통신판매업 신고번호", officialLinks: "공식 링크", copyValue: "{label} 복사" },
  contact: {
    intro: "앱 문의, 제휴 또는 오류 제보는 이메일로 보내주세요.",
    application: "문의 대상",
    chooseApplication: "문의할 앱을 선택해 주세요.",
    etc: "기타",
    subject: "제목",
    email: "이메일",
    message: "문의 내용",
    compose: "메일 앱에서 작성",
    notice: "작성한 내용을 메일 앱에서 엽니다. 메일 앱에서 직접 전송해 주세요.",
    prepared: "메일 앱을 열도록 요청했습니다. 전송 여부는 확인할 수 없습니다.",
    support: "고객 지원 연락처 정보",
    subjectPlaceholder: "ex) 프리미엄 구매 복원 문의",
    emailPlaceholder: "ex) example@email.com",
    messagePlaceholder: "ex) 앱을 사용하는 중 문제가 발생했습니다. 발생한 문제를 자세히 작성해 주세요.",
    applicationRequired: "문의할 앱을 선택해 주세요.",
    subjectRequired: "제목을 입력해 주세요.",
    emailRequired: "이메일 주소를 입력해 주세요.",
    emailInvalid: "올바른 이메일 주소를 입력해 주세요.",
    messageRequired: "문의 내용을 입력해 주세요.",
    copyAddress: "지원 이메일 주소 복사",
    copyDraft: "이메일 초안 복사",
    copiedAddress: "지원 이메일 주소를 복사했습니다.",
    copiedDraft: "이메일 초안을 복사했습니다.",
    copyFailed: "클립보드에 복사하지 못했습니다.",
    manualCopy: "클립보드 복사에 실패하면 여기에 표시된 초안을 선택해 복사한 뒤 메일 앱에 붙여 넣어 주세요.",
    longDraft: "초안이 길어 메일 앱에서 바로 열 수 없습니다. 초안을 복사해 새 이메일에 붙여 넣어 주세요.",
    replyEmail: "회신 이메일",
  },
};

const JA_DESKTOP_MESSAGES: DesktopMessages = {
  home: {
    label: "デスクトップホーム", clock: "現在時刻", calendar: "今月のカレンダー",
    widgetActions: "ウィジェットの操作", widgetMove: "ウィジェットを移動", widgetReset: "このウィジェットの位置をリセット", widgetResetAll: "すべてのウィジェットの位置をリセット",
    widgetInstructions: "長押ししてドラッグします。Enter または Space キーでウィジェットの操作を開きます。", widgetMoving: "矢印キーで移動します。Enter キーで保存、Escape キーでキャンセルします。",
    widgetSaved: "ウィジェットの位置を保存しました。", widgetCancelled: "ウィジェットの移動をキャンセルしました。", widgetResetDone: "ウィジェットの位置をリセットしました。", widgetsResetDone: "すべてのウィジェットの位置をリセットしました。",
    widgetNotSaved: "ウィジェットの変更を保存できませんでした。このタブ内でのみ反映されます。",
  },
  menu: { apps: "アプリ", support: "サポート", privacy: "プライバシー", terms: "利用規約", language: "言語", navigationLabel: "サイトナビゲーション", openMenu: "サイトメニューを開く", closeMenu: "サイトメニューを閉じる", languageOptions: "言語を選択" },
  dock: { label: "デスクトップDock", openWindow: "{name}を開く" },
  window: { label: "{name}ウィンドウ", titlebar: "{name}ウィンドウのタイトルバー。矢印キーで移動できます。", titlebarSingle: "{name}ウィンドウのタイトルバー", close: "{name}を閉じる", minimize: "{name}を最小化", maximize: "{name}を最大化", restore: "{name}を元に戻す", alreadyFull: "{name}はすでに作業領域全体に表示されています", resize: "矢印キーで{name}ウィンドウのサイズを変更" },
  windowNames: { apps: "アプリ", about: "SAME STUDIOについて", contact: "お問い合わせ" },
  apps: { intro: "SAME STUDIOのすべてのアプリをひとつの場所に。", back: "アプリ一覧", comingSoon: "近日公開", screenshotAlt: "{name}アプリの実際の画面", support: "サポート", loadingStore: "アプリ情報を読み込み中…", storeLoadFailed: "アプリ情報を読み込めませんでした。", retryStoreLoad: "もう一度試す" },
  about: { motto: "小さなアプリに、たくさんの思いやりを。", policies: "サポートと各種ポリシー", business: "事業者情報", deleteAccount: "アカウント削除", studioType: "独立系アプリスタジオ", website: "ウェブサイト", copy: "コピー", copied: "コピーしました。", copyFailed: "クリップボードにコピーできませんでした。", developer: "開発者", businessType: "事業形態", establishedDate: "開業日", businessAddress: "事業所所在地", mailOrderRegistrationNumber: "通信販売業の届出番号", officialLinks: "公式リンク", copyValue: "{label}をコピー" },
  contact: {
    intro: "アプリに関する質問、提携のご相談、不具合の報告はメールでお知らせください。",
    application: "お問い合わせ対象",
    chooseApplication: "お問い合わせの対象アプリを選択してください。",
    etc: "その他",
    subject: "件名",
    email: "メールアドレス",
    message: "お問い合わせ内容",
    compose: "メールを作成",
    notice: "入力した内容をメールアプリで開きます。メールアプリから送信してください。",
    prepared: "メールアプリを開くように要求しました。開いたか、メールが送信されたかは確認できません。",
    support: "サポート連絡先",
    subjectPlaceholder: "例：プレミアム購入の復元について",
    emailPlaceholder: "例：example@email.com",
    messagePlaceholder: "例：アプリの使用中に問題が発生しました。詳しい内容を入力してください。",
    applicationRequired: "お問い合わせの対象アプリを選択してください。",
    subjectRequired: "件名を入力してください。",
    emailRequired: "メールアドレスを入力してください。",
    emailInvalid: "有効なメールアドレスを入力してください。",
    messageRequired: "お問い合わせ内容を入力してください。",
    copyAddress: "サポートメールアドレスをコピー",
    copyDraft: "メールの下書きをコピー",
    copiedAddress: "サポートメールアドレスをコピーしました。",
    copiedDraft: "メールの下書きをコピーしました。",
    copyFailed: "クリップボードにコピーできませんでした。",
    manualCopy: "コピーできない場合は、ここに表示された下書きを選択してコピーし、メールアプリに貼り付けてください。",
    longDraft: "下書きが長いため、そのままメールアプリで開けません。コピーして新しいメールに貼り付けてください。",
    replyEmail: "返信先メールアドレス",
  },
};

const ZH_CN_DESKTOP_MESSAGES: DesktopMessages = {
  home: {
    label: "桌面主页", clock: "本地时钟", calendar: "本月日历",
    widgetActions: "小组件操作", widgetMove: "移动小组件", widgetReset: "重置此小组件的位置", widgetResetAll: "重置所有小组件的位置",
    widgetInstructions: "长按并拖动。按 Enter 或 Space 打开小组件操作。", widgetMoving: "使用方向键移动。按 Enter 保存，或按 Escape 取消。",
    widgetSaved: "已保存小组件的位置。", widgetCancelled: "已取消移动小组件。", widgetResetDone: "已重置小组件的位置。", widgetsResetDone: "已重置所有小组件的位置。",
    widgetNotSaved: "无法保存小组件的更改。更改仅在当前标签页生效。",
  },
  menu: { apps: "应用", support: "帮助与支持", privacy: "隐私政策", terms: "服务条款", language: "语言", navigationLabel: "网站导航", openMenu: "打开网站菜单", closeMenu: "关闭网站菜单", languageOptions: "选择语言" },
  dock: { label: "桌面 Dock", openWindow: "打开{name}" },
  window: { label: "{name}窗口", titlebar: "{name}窗口标题栏。使用方向键移动。", titlebarSingle: "{name}窗口标题栏", close: "关闭{name}", minimize: "最小化{name}", maximize: "最大化{name}", restore: "还原{name}", alreadyFull: "{name}已占满可用工作区", resize: "使用方向键调整{name}窗口大小" },
  windowNames: { apps: "应用", about: "关于", contact: "联系我们" },
  apps: { intro: "在一个地方查看 SAME STUDIO 的所有应用。", back: "应用列表", comingSoon: "即将推出", screenshotAlt: "{name}应用的实际界面", support: "帮助与支持", loadingStore: "正在加载应用详情…", storeLoadFailed: "无法加载应用详情。", retryStoreLoad: "重试" },
  about: { motto: "用心做好每一款小应用。", policies: "支持与政策", business: "企业信息", deleteAccount: "删除账户", studioType: "独立应用工作室", website: "网站", copy: "复制", copied: "已复制。", copyFailed: "无法复制到剪贴板。", developer: "开发者", businessType: "经营主体类型", establishedDate: "开业日期", businessAddress: "经营场所地址", mailOrderRegistrationNumber: "网络销售业务备案号", officialLinks: "官方链接", copyValue: "复制{label}" },
  contact: {
    intro: "如有应用问题、合作意向或错误反馈，请发送邮件联系我们。",
    application: "咨询对象",
    chooseApplication: "请选择要咨询的应用。",
    etc: "其他",
    subject: "主题",
    email: "电子邮箱",
    message: "咨询内容",
    compose: "撰写邮件",
    notice: "我们会在邮件应用中打开您填写的内容，请在邮件应用中发送。",
    prepared: "已请求打开邮件应用。我们无法确认它是否已打开或邮件是否已发送。",
    support: "支持联系信息",
    subjectPlaceholder: "例如：恢复高级版购买",
    emailPlaceholder: "例如：example@email.com",
    messagePlaceholder: "例如：使用应用时遇到问题，请详细描述遇到的问题。",
    applicationRequired: "请选择要咨询的应用。",
    subjectRequired: "请输入主题。",
    emailRequired: "请输入电子邮件地址。",
    emailInvalid: "请输入有效的电子邮件地址。",
    messageRequired: "请输入咨询内容。",
    copyAddress: "复制支持邮箱地址",
    copyDraft: "复制邮件草稿",
    copiedAddress: "已复制支持邮箱地址。",
    copiedDraft: "已复制邮件草稿。",
    copyFailed: "无法复制到剪贴板。",
    manualCopy: "如果无法复制，请选择并复制此处显示的草稿，然后粘贴到邮件应用中。",
    longDraft: "草稿过长，无法直接在邮件应用中打开。请复制草稿并粘贴到新邮件中。",
    replyEmail: "回复邮箱",
  },
};

const ZH_TW_DESKTOP_MESSAGES: DesktopMessages = {
  home: {
    label: "桌面首頁", clock: "本地時鐘", calendar: "本月月曆",
    widgetActions: "小工具操作", widgetMove: "移動小工具", widgetReset: "重設此小工具的位置", widgetResetAll: "重設所有小工具的位置",
    widgetInstructions: "長按並拖曳。按 Enter 或 Space 開啟小工具操作。", widgetMoving: "使用方向鍵移動。按 Enter 儲存，或按 Escape 取消。",
    widgetSaved: "已儲存小工具的位置。", widgetCancelled: "已取消移動小工具。", widgetResetDone: "已重設小工具的位置。", widgetsResetDone: "已重設所有小工具的位置。",
    widgetNotSaved: "無法儲存小工具的變更。變更僅在目前的分頁生效。",
  },
  menu: { apps: "應用程式", support: "支援", privacy: "隱私權政策", terms: "服務條款", language: "語言", navigationLabel: "網站導覽", openMenu: "開啟網站選單", closeMenu: "關閉網站選單", languageOptions: "選擇語言" },
  dock: { label: "桌面 Dock", openWindow: "開啟{name}" },
  window: { label: "{name}視窗", titlebar: "{name}視窗標題列。使用方向鍵移動。", titlebarSingle: "{name}視窗標題列", close: "關閉{name}", minimize: "最小化{name}", maximize: "最大化{name}", restore: "還原{name}", alreadyFull: "{name}已填滿可用工作區", resize: "使用方向鍵調整{name}視窗大小" },
  windowNames: { apps: "應用程式", about: "關於", contact: "聯絡我們" },
  apps: { intro: "在同一個地方瀏覽 SAME STUDIO 的所有應用程式。", back: "應用程式列表", comingSoon: "即將推出", screenshotAlt: "{name}應用程式的實際畫面", support: "支援", loadingStore: "正在載入應用程式詳細資訊…", storeLoadFailed: "無法載入應用程式詳細資訊。", retryStoreLoad: "再試一次" },
  about: { motto: "用心做好每一款小應用程式。", policies: "支援與政策", business: "商業資訊", deleteAccount: "刪除帳戶", studioType: "獨立應用程式工作室", website: "網站", copy: "複製", copied: "已複製。", copyFailed: "無法複製到剪貼簿。", developer: "開發者", businessType: "營業主體類型", establishedDate: "開業日期", businessAddress: "營業場所地址", mailOrderRegistrationNumber: "網路銷售業務登記號碼", officialLinks: "官方連結", copyValue: "複製{label}" },
  contact: {
    intro: "如有應用程式問題、合作提案或錯誤回報，請寄信給我們。",
    application: "諮詢對象",
    chooseApplication: "請選擇要詢問的應用程式。",
    etc: "其他",
    subject: "主旨",
    email: "電子郵件",
    message: "諮詢內容",
    compose: "撰寫電子郵件",
    notice: "我們會在郵件應用程式中開啟您填寫的內容，請在郵件應用程式中寄出。",
    prepared: "已要求開啟郵件應用程式。我們無法確認是否已開啟或郵件是否已寄出。",
    support: "支援聯絡資訊",
    subjectPlaceholder: "例如：還原進階版購買",
    emailPlaceholder: "例如：example@email.com",
    messagePlaceholder: "例如：使用應用程式時遇到問題，請詳細描述遇到的問題。",
    applicationRequired: "請選擇要詢問的應用程式。",
    subjectRequired: "請輸入主旨。",
    emailRequired: "請輸入電子郵件地址。",
    emailInvalid: "請輸入有效的電子郵件地址。",
    messageRequired: "請輸入訊息內容。",
    copyAddress: "複製支援電子郵件地址",
    copyDraft: "複製電子郵件草稿",
    copiedAddress: "已複製支援電子郵件地址。",
    copiedDraft: "已複製電子郵件草稿。",
    copyFailed: "無法複製到剪貼簿。",
    manualCopy: "如果無法複製，請選取並複製此處顯示的草稿，再貼到郵件應用程式中。",
    longDraft: "草稿太長，無法直接在郵件應用程式中開啟。請複製草稿並貼到新郵件中。",
    replyEmail: "回覆電子郵件",
  },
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

export const DESKTOP_APPEARANCE_MESSAGES: Record<Locale, { textSize: string; sizes: [string, string, string, string]; appearance: string; themes: [string, string, string] }> = {
  ko: { textSize: "글씨 크기", sizes: ["작게", "보통", "크게", "가장 크게"], appearance: "화면 모드", themes: ["라이트 모드", "다크 모드", "시스템"] },
  en: { textSize: "Text Size", sizes: ["Small", "Normal", "Large", "Extra Large"], appearance: "Appearance", themes: ["Light", "Dark", "System"] },
  ja: { textSize: "文字サイズ", sizes: ["小", "標準", "大", "特大"], appearance: "外観", themes: ["ライト", "ダーク", "システム"] },
  "zh-CN": { textSize: "文字大小", sizes: ["小", "标准", "大", "特大"], appearance: "外观", themes: ["浅色", "深色", "跟随系统"] },
  "zh-TW": { textSize: "文字大小", sizes: ["小", "標準", "大", "特大"], appearance: "外觀", themes: ["淺色", "深色", "跟隨系統"] },
};
