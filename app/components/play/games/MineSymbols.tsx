export function MineSymbol({ kind }: { kind: "flag" | "mine" | "wrong" }) {
  return <svg className="mine-symbol" aria-hidden="true" viewBox="0 0 24 24" fill="none" focusable="false">
    {kind === "mine" ? <>
      <path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2.3 2.3m9.4 9.4L19 19M19 5l-2.3 2.3m-9.4 9.4L5 19" stroke="var(--mine-icon)" strokeWidth="2" strokeLinecap="round"/>
      <circle cx="12" cy="12" r="6.7" fill="var(--mine-icon)"/>
      <circle cx="9.6" cy="9.5" r="1.5" fill="var(--mine-panel)" opacity=".85"/>
    </> : <>
      <path d="M7 19h10v2H7a1 1 0 0 1 0-2Z" fill="var(--mine-icon)"/>
      <path d="M10 19V4" stroke="var(--mine-icon)" strokeWidth="1.8" strokeLinecap="round"/>
      <path d="M10 4.4c3.5-2 5.5 2 10.2.3L17.5 8l2.3 2.5c-5.2 1.6-6.3-2.3-9.8-.3V4.4Z" fill="var(--mine-flag)"/>
      {kind === "wrong" && <path d="m4 4 16 16M20 4 4 20" stroke="var(--mine-flag)" strokeWidth="2.5" strokeLinecap="round"/>}
    </>}
  </svg>;
}

export type MineFace = "smile" | "surprised" | "won" | "lost";

export function MineSmiley({ face }: { face: MineFace }) {
  return <svg className="mine-face" aria-hidden="true" viewBox="0 0 38 38" fill="none" focusable="false">
    <circle cx="19" cy="19" r="16.5" fill="#F4C84A" stroke="#97601B" strokeWidth="1.3"/>
    <path d="M7 18a12 12 0 0 1 12-12" stroke="#FFE79C" strokeWidth="1.8" strokeLinecap="round"/>
    <path d="M31 20a12 12 0 0 1-12 12" stroke="#D59327" strokeWidth="1.4" strokeLinecap="round"/>
    {face === "won" ? <>
      <path d="M8.2 14h9.5v3.5a3 3 0 0 1-3 3h-2.6a3.9 3.9 0 0 1-3.9-3.9V14Zm12.1 0h9.5v2.6a3.9 3.9 0 0 1-3.9 3.9h-2.6a3 3 0 0 1-3-3V14Z" fill="#302A25"/>
      <path d="M8.2 14h21.6" stroke="#302A25" strokeWidth="1.5" strokeLinecap="round"/>
    </> : face === "lost" ? <path d="m11.3 13.5 4.3 4.3m0-4.3-4.3 4.3m11.1-4.3 4.3 4.3m0-4.3-4.3 4.3" stroke="#433222" strokeWidth="1.8" strokeLinecap="round"/>
      : <><ellipse cx="13.4" cy="15.1" rx="1.6" ry="2.35" fill="#433222"/><ellipse cx="24.6" cy="15.1" rx="1.6" ry="2.35" fill="#433222"/></>}
    {face === "surprised" ? <ellipse cx="19" cy="24.7" rx="3.2" ry="3.8" stroke="#433222" strokeWidth="1.9"/>
      : <path d={face === "lost" ? "M14 26c2.5-3.8 7.5-3.8 10 0" : "M12.8 23.8c3.3 4.9 9.1 4.9 12.4 0"} stroke="#433222" strokeWidth="1.9" strokeLinecap="round"/>}
  </svg>;
}

const ICONS = {
  trophy: "M7 3h10v5a5 5 0 0 1-10 0Zm0 2H3v2a4 4 0 0 0 4 4m10-6h4v2a4 4 0 0 1-4 4m-5 2v6m-4 2h8",
  help: "M9.1 8a3 3 0 1 1 4.8 2.4c-1.3.9-1.9 1.5-1.9 3M12 17h.01",
  reveal: "M2.5 12s3.1-5.8 9.5-5.8 9.5 5.8 9.5 5.8-3.1 5.8-9.5 5.8S2.5 12 2.5 12ZM14.7 12a2.7 2.7 0 1 1-5.4 0 2.7 2.7 0 0 1 5.4 0Z",
  zoomOut: "M5 12h14",
  zoomIn: "M5 12h14m-7-7v14",
  fit: "M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5M9 9h6v6H9Z",
  close: "M6 6l12 12M18 6 6 18",
} as const;

export function MineIcon({ name }: { name: keyof typeof ICONS }) {
  return <svg className="mine-symbol" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" focusable="false">
    {name === "help" && <circle cx="12" cy="12" r="9"/>}
    <path d={ICONS[name]}/>
  </svg>;
}
