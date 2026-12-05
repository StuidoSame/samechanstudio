import type { Locale } from "./types";

export type GameStorageStatus = "pending" | "failed" | "conflict" | "legacy" | null;

type Messages = Record<Exclude<GameStorageStatus, "pending" | null> | "retry", string>;

export const GAME_STORAGE_MESSAGES = {
  ko: {
    failed: "변경 사항을 저장하지 못했습니다. 저장되지 않은 내용은 이 창에서만 유지됩니다.",
    conflict: "다른 탭이 같은 데이터를 변경했습니다. 이 창의 변경 사항 일부가 저장되지 않았습니다.",
    legacy: "이전 버전에서 저장한 변경은 여기에 반영되지 않습니다. 이전 탭을 새로고침해 주세요.",
    retry: "저장 다시 시도",
  },
  en: {
    failed: "Saving failed. Unsaved changes are available in this window only.",
    conflict: "Another tab changed the same data. Some changes from this window were not saved.",
    legacy: "Changes saved by the old version do not appear here. Refresh the older tab.",
    retry: "Retry saving",
  },
  ja: {
    failed: "変更を保存できませんでした。未保存の内容はこのウィンドウでのみ利用できます。",
    conflict: "別のタブが同じデータを変更しました。このウィンドウの変更の一部は保存されませんでした。",
    legacy: "旧バージョンで保存した変更はここに反映されません。古いタブを再読み込みしてください。",
    retry: "保存を再試行",
  },
  "zh-CN": {
    failed: "无法保存更改。未保存的内容只在此窗口中保留。",
    conflict: "另一个标签页更改了同一份数据。此窗口中的部分更改未保存。",
    legacy: "旧版本保存的更改不会在此显示。请刷新旧的标签页。",
    retry: "重试保存",
  },
  "zh-TW": {
    failed: "無法儲存變更。未儲存的內容只會保留在此視窗中。",
    conflict: "另一個分頁變更了同一份資料。此視窗中的部分變更未儲存。",
    legacy: "舊版儲存的變更不會在此顯示。請重新整理舊的分頁。",
    retry: "重試儲存",
  },
} satisfies Record<Locale, Messages>;
