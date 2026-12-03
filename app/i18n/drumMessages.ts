import type { Locale } from "./types";
import type { DrumInstrument } from "../components/play/drumSamples";

type DrumCopy = {
  title: string; instruction: string; kit: string; master: string; mute: string; metronome: string; tempo: string;
  tap: string; start: string; stop: string; settings: string; metronomeVolume: string; guide: string;
  record: string; play: string; replay: string; delete: string; recording: string; playing: string; empty: string;
  eventRecord: string; limit: string; stored: string; currentPerformance: string; unavailable: string; storageUnavailable: string; space: string;
  replaceQuestion: string; deleteQuestion: string; cancel: string; replace: string;
  instruments: Record<DrumInstrument, string>;
};

export const drumMessages: Record<Locale, DrumCopy> = {
  ko: {
    title: "드럼 스튜디오", instruction: "악기를 직접 누르거나 키보드로 연주하세요.", kit: "드럼 세트", master: "전체 음량",
    mute: "음소거", metronome: "메트로놈", tempo: "템포", tap: "박자 두드리기", start: "시작", stop: "정지",
    settings: "설정", metronomeVolume: "메트로놈 음량", guide: "키보드 안내", record: "기록", play: "재생", replay: "다시 재생",
    delete: "삭제", recording: "연주 기록 중", playing: "연주 재생 중", empty: "아직 기록된 연주가 없습니다.",
    eventRecord: "연주한 음과 타이밍을 이 기기에 저장합니다.", limit: "최대 2분", stored: "저장된 연주",
    currentPerformance: "현재 연주", storageUnavailable: "변경 내용을 기기에 저장하지 못했습니다. 이 창이 열려 있는 동안 유지됩니다.",
    unavailable: "오디오를 시작할 수 없습니다. 연주 영역을 다시 눌러 보세요.", space: "스페이스",
    replaceQuestion: "저장된 연주를 새 기록으로 바꿀까요?", deleteQuestion: "저장된 연주를 삭제할까요?", cancel: "취소", replace: "새로 기록",
    instruments: {
      kick: "킥 드럼", snare: "스네어", "closed-hat": "닫힌 하이햇", "open-hat": "열린 하이햇", "high-tom": "하이 탐",
      "mid-tom": "미드 탐", "floor-tom": "플로어 탐", crash: "크래시 심벌", ride: "라이드 심벌",
    },
  },
  en: {
    title: "Drum Studio", instruction: "Strike the kit or play with your keyboard.", kit: "Drum kit", master: "Master volume",
    mute: "Mute", metronome: "Metronome", tempo: "Tempo", tap: "Tap tempo", start: "Start", stop: "Stop",
    settings: "Settings", metronomeVolume: "Metronome volume", guide: "Keyboard guide", record: "Record", play: "Play", replay: "Replay",
    delete: "Delete", recording: "Recording performance", playing: "Playing performance", empty: "No recording yet.",
    eventRecord: "Saves your hits and timing on this device.", limit: "Up to 2 minutes", stored: "Saved performance",
    currentPerformance: "Current performance", storageUnavailable: "Changes couldn’t be saved on this device. They’ll remain available while this window is open.",
    unavailable: "Audio couldn’t start. Try striking the kit again.", space: "Space",
    replaceQuestion: "Replace the saved performance with a new recording?", deleteQuestion: "Delete the saved performance?", cancel: "Cancel", replace: "Record again",
    instruments: {
      kick: "Kick drum", snare: "Snare drum", "closed-hat": "Closed hi-hat", "open-hat": "Open hi-hat", "high-tom": "High tom",
      "mid-tom": "Mid tom", "floor-tom": "Floor tom", crash: "Crash cymbal", ride: "Ride cymbal",
    },
  },
  ja: {
    title: "ドラムスタジオ", instruction: "楽器をタップするか、キーボードで演奏できます。", kit: "ドラムセット", master: "全体の音量",
    mute: "ミュート", metronome: "メトロノーム", tempo: "テンポ", tap: "タップでテンポ設定", start: "開始", stop: "停止",
    settings: "設定", metronomeVolume: "メトロノームの音量", guide: "キーガイド", record: "記録", play: "再生", replay: "もう一度再生",
    delete: "削除", recording: "演奏を記録中", playing: "演奏を再生中", empty: "まだ演奏が記録されていません。",
    eventRecord: "演奏した音とタイミングをこの端末に保存します。", limit: "最大2分", stored: "保存された演奏",
    currentPerformance: "今回の演奏", storageUnavailable: "この端末に変更を保存できませんでした。このウィンドウを開いている間は変更が維持されます。",
    unavailable: "音を再生できませんでした。もう一度ドラムを叩いてください。", space: "スペース",
    replaceQuestion: "保存した演奏を新しい記録に置き換えますか？", deleteQuestion: "保存した演奏を削除しますか？", cancel: "キャンセル", replace: "記録し直す",
    instruments: {
      kick: "キックドラム", snare: "スネアドラム", "closed-hat": "クローズドハイハット", "open-hat": "オープンハイハット",
      "high-tom": "ハイタム", "mid-tom": "ミッドタム", "floor-tom": "フロアタム", crash: "クラッシュシンバル", ride: "ライドシンバル",
    },
  },
  "zh-CN": {
    title: "架子鼓工作室", instruction: "轻点乐器，也可以用键盘演奏。", kit: "架子鼓", master: "总音量",
    mute: "静音", metronome: "节拍器", tempo: "速度", tap: "点按设定速度", start: "开始", stop: "停止",
    settings: "设置", metronomeVolume: "节拍器音量", guide: "键盘指引", record: "记录", play: "播放", replay: "重新播放",
    delete: "删除", recording: "正在记录演奏", playing: "正在播放演奏", empty: "还没有演奏记录。",
    eventRecord: "将每次敲击及其发生时间记录在这台设备上。", limit: "最长 2 分钟", stored: "已保存的演奏",
    currentPerformance: "本次演奏", storageUnavailable: "无法在此设备上保存更改。此窗口保持打开时，更改会保留。",
    unavailable: "无法启动音频，请再次敲击鼓组。", space: "空格",
    replaceQuestion: "用新的演奏记录替换已保存的演奏吗？", deleteQuestion: "删除已保存的演奏吗？", cancel: "取消", replace: "重新记录",
    instruments: {
      kick: "底鼓", snare: "军鼓", "closed-hat": "闭合踩镲", "open-hat": "开放踩镲", "high-tom": "高音通鼓",
      "mid-tom": "中音通鼓", "floor-tom": "落地通鼓", crash: "碎音镲", ride: "叮叮镲",
    },
  },
  "zh-TW": {
    title: "爵士鼓工作室", instruction: "點擊樂器，也可以用鍵盤演奏。", kit: "爵士鼓組", master: "主音量",
    mute: "靜音", metronome: "節拍器", tempo: "速度", tap: "輕點設定速度", start: "開始", stop: "停止",
    settings: "設定", metronomeVolume: "節拍器音量", guide: "鍵盤指引", record: "記錄", play: "播放", replay: "重新播放",
    delete: "刪除", recording: "正在記錄演奏", playing: "正在播放演奏", empty: "尚無演奏記錄。",
    eventRecord: "將每次敲擊及其發生時間記錄在這部裝置上。", limit: "最長 2 分鐘", stored: "已儲存的演奏",
    currentPerformance: "本次演奏", storageUnavailable: "無法在這部裝置上儲存變更。此視窗保持開啟時，變更會保留。",
    unavailable: "無法啟動音訊，請再敲擊一次鼓組。", space: "空白鍵",
    replaceQuestion: "要用新的演奏記錄取代已儲存的演奏嗎？", deleteQuestion: "要刪除已儲存的演奏嗎？", cancel: "取消", replace: "重新記錄",
    instruments: {
      kick: "大鼓", snare: "小鼓", "closed-hat": "閉合腳踏鈸", "open-hat": "開放腳踏鈸", "high-tom": "高音筒鼓",
      "mid-tom": "中音筒鼓", "floor-tom": "落地筒鼓", crash: "碎音鈸", ride: "節奏鈸",
    },
  },
};

export function getDrumMessages(locale: Locale) {
  return drumMessages[locale];
}
