"use client";

import { memo, useId, type KeyboardEvent, type MouseEvent, type PointerEvent, type RefObject } from "react";
import { DRUM_KEYS } from "./drumModel";
import type { DrumInstrument } from "../drumSamples";

type Position = "crash" | "ride" | "hat" | "pedal" | "snare" | "high" | "mid" | "floor" | "kick";
const position: Record<DrumInstrument, Position> = {
  crash: "crash",
  ride: "ride",
  "closed-hat": "hat",
  "open-hat": "pedal",
  snare: "snare",
  "high-tom": "high",
  "mid-tom": "mid",
  "floor-tom": "floor",
  kick: "kick",
};

function Cymbal({ type }: { type: "crash" | "ride" | "hat" }) {
  const fill = useId();
  const hat = type === "hat";
  const radius = hat ? 48 : 67;
  return (
    <svg viewBox="0 0 144 68" aria-hidden="true">
      <defs>
        <linearGradient id={fill} x1="0" x2="1" y1="0" y2="1">
          <stop stopColor="#ffebb2" />
          <stop offset=".27" stopColor="#dfaa54" />
          <stop offset=".54" stopColor="#f5d189" />
          <stop offset="1" stopColor="#a4682a" />
        </linearGradient>
      </defs>
      <ellipse cx="71" cy={hat ? 43 : 39} rx={radius} ry={hat ? 12 : 14} fill="#9e5f30" opacity=".68" />
      {hat && <path d="M24 42c14 13 80 18 95 0v5c-17 16-80 13-95-1z" fill="#c38743" stroke="#80512b" strokeWidth="1.1" />}
      <g className={hat ? "drum-kit__hat-top" : undefined}>
        <ellipse cx="71" cy="32" rx={radius} ry={hat ? 14 : 20} fill={`url(#${fill})`} stroke="#9f622d" strokeWidth="1.2" />
        {[.44, .58, .72, .85, .93].map(r => <ellipse key={r} cx="71" cy="32" rx={radius * r} ry={(hat ? 13 : 19) * r} fill="none" stroke="#805523" strokeWidth=".7" opacity=".38" />)}
        <path d="M18 29c23-11 70-15 105-1" fill="none" stroke="#fff5c9" strokeWidth="1.5" opacity=".7" />
        <ellipse cx="71" cy="29" rx={type === "ride" ? 19 : 14} ry="7" fill="#f3cc83" stroke="#b17b38" strokeWidth=".8" />
        <path d="M69 22v10h5V22z" fill="#55413c" />
        <ellipse cx="71.5" cy="22" rx="5" ry="2.8" fill="#e1dddd" stroke="#695c57" />
      </g>
    </svg>
  );
}

function Drum({ type }: { type: "snare" | "high" | "mid" | "floor" }) {
  const shell = useId();
  const rim = useId();
  const head = useId();
  const silver = type === "snare";
  const low = type === "floor";
  const depth = low ? 57 : silver ? 35 : 45;
  return (
    <svg viewBox="0 0 132 114" aria-hidden="true">
      <defs>
        <linearGradient id={shell}>
          <stop stopColor={silver ? "#77747c" : "#873e35"} /><stop offset=".27" stopColor={silver ? "#b4a9a9" : "#e18165"} />
          <stop offset=".57" stopColor={silver ? "#7e7480" : "#c15747"} /><stop offset=".86" stopColor={silver ? "#a1949b" : "#ab4c41"} /><stop offset="1" stopColor={silver ? "#655760" : "#6f312c"} />
        </linearGradient>
        <linearGradient id={rim} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop stopColor="#faf2e5" /><stop offset=".56" stopColor="#aca29a" /><stop offset="1" stopColor="#f4e5d7" />
        </linearGradient>
        <radialGradient id={head} cx=".40" cy=".30" r=".7">
          <stop stopColor="#fffdf2" /><stop offset=".76" stopColor="#f0e3ce" /><stop offset="1" stopColor="#cab49c" />
        </radialGradient>
      </defs>
      <path d={`M9 30v${depth}c0 29 114 29 114 0V30z`} fill={`url(#${shell})`} stroke="#714637" strokeWidth="1.6" />
      <path d={`M9 ${depth + 24}c8 24 106 24 114 0v5c-6 25-108 25-114 0z`} fill={`url(#${rim})`} stroke="#8f7c72" strokeWidth="1.2" />
      <path d={`M19 54v${depth - 22}m94-${depth - 22}v${depth - 22}`} fill="none" stroke="#fff4e2" strokeWidth="1.3" opacity=".44" />
      {[15, 39, 65, 92, 116].map((x, index) => (
        <g key={x} transform={`translate(${x} ${index === 0 || index === 4 ? 42 : 51})`}>
          <rect x="-2" y="-2" width="4" height={low ? "38" : "22"} rx="2" fill="#745953" />
          <rect x="-4.5" y="8" width="9" height="13" rx="3.2" fill={`url(#${rim})`} stroke="#86736b" strokeWidth=".7" />
          <path d="M0 1v8" stroke="#fcf3ea" strokeWidth="1.3" />
        </g>
      ))}
      <ellipse cx="66" cy="32" rx="59" ry="27" fill={`url(#${rim})`} stroke="#8e7769" strokeWidth="1.9" />
      <ellipse className="drum-kit__head" cx="66" cy="30" rx="53" ry="22.5" fill={`url(#${head})`} stroke="#967e6e" strokeWidth="1.1" />
      <ellipse cx="66" cy="31" rx="43" ry="16" fill="none" stroke="#fff8e7" strokeWidth="1" opacity=".65" />
      <path d="M21 25c12-11 68-18 90-4" fill="none" stroke="#fffbee" strokeWidth="1.8" opacity=".65" />
    </svg>
  );
}

function Kick() {
  const shell = useId();
  const head = useId();
  const hoop = useId();
  return (
    <svg viewBox="0 0 188 170" aria-hidden="true">
      <defs>
        <linearGradient id={shell} x2="1" y2="1"><stop stopColor="#914138" /><stop offset=".47" stopColor="#dc775d" /><stop offset="1" stopColor="#70342f" /></linearGradient>
        <radialGradient id={head} cx=".4" cy=".34" r=".74"><stop stopColor="#fffcf0" /><stop offset=".75" stopColor="#e9d6b9" /><stop offset="1" stopColor="#cfb195" /></radialGradient>
        <linearGradient id={hoop} x2="1" y2="1"><stop stopColor="#f2c594" /><stop offset=".45" stopColor="#a46041" /><stop offset="1" stopColor="#7a4534" /></linearGradient>
      </defs>
      <ellipse cx="103" cy="82" rx="78" ry="77" fill={`url(#${shell})`} stroke="#774138" strokeWidth="2" />
      <path d="M19 124l-9 28m160-27l10 28" stroke="#968a82" strokeWidth="5" strokeLinecap="round" />
      <path d="M8 154h12m154-1h7" stroke="#594740" strokeWidth="6" strokeLinecap="round" />
      {[22, 34, 151, 168].map((x, i) => <path key={x} d={`M${x} ${i % 2 ? 24 : 60}l-7 8`} stroke="#d7cec1" strokeWidth="6" strokeLinecap="round" />)}
      <ellipse cx="91" cy="85" rx="76" ry="77" fill={`url(#${hoop})`} stroke="#6f4230" strokeWidth="2" />
      <ellipse className="drum-kit__head" cx="91" cy="85" rx="66" ry="67" fill={`url(#${head})`} stroke="#af8266" strokeWidth="2" />
      <ellipse cx="91" cy="85" rx="63" ry="64" fill="none" stroke="#fff4df" strokeWidth="1.4" opacity=".7" />
      {Array.from({ length: 10 }, (_, i) => {
        const angle = i * Math.PI / 5;
        return <circle key={i} cx={91 + 71 * Math.sin(angle)} cy={85 + 72 * Math.cos(angle)} r="3" fill="#e2d6c8" stroke="#8b7261" />;
      })}
      <circle cx="125" cy="120" r="12" fill="#795b51" stroke="#b9957f" strokeWidth="2.5" />
      <circle cx="125" cy="120" r="8.5" fill="#473733" />
      <g className="drum-kit__beater">
        <path d="M84 153l7-30" stroke="#777477" strokeWidth="3" />
        <rect x="87" y="116" width="12" height="10" rx="4" fill="#e9dbc8" stroke="#9d8b78" />
        <path d="M76 151h16l8 13H70z" fill="#918278" stroke="#625345" strokeWidth="1.4" />
        <path d="M76 158h15m-17 3h19" stroke="#c9bdb0" strokeWidth="1.3" />
      </g>
    </svg>
  );
}

function HatPedal() {
  return (
    <svg viewBox="0 0 84 42" aria-hidden="true">
      <path d="M21 26l14-17h18l13 17z" fill="#ad9d90" stroke="#716058" strokeWidth="2" />
      <path d="M35 9h18l-2 23H32z" fill="#e0d3c0" stroke="#88746a" strokeWidth="1.6" />
      <path d="M36 13h14m-15 4h15m-16 4h15m-16 4h15" stroke="#997d6b" />
      <path d="M26 33h29" stroke="#4f423d" strokeWidth="3.6" strokeLinecap="round" />
    </svg>
  );
}

function Hardware() {
  return (
    <svg className="drum-kit__hardware" viewBox="0 0 700 430" preserveAspectRatio="none" aria-hidden="true">
      <g fill="none" stroke="#866d63" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round">
        <path d="M107 94l40 18v214m0-10l-31 27m31-27l48 23" />
        <path d="M578 85l-38 14v232m0-12l-42 24m42-24l38 24" />
        <path d="M94 191v128m0-14l-25 26m25-26l26 27" />
        <path d="M216 270v85m0-18l-43 28m43-28l32 29" />
        <path d="M536 272l-11 87m42-84l19 89m18-97l17 68" />
        <path d="M288 212l60 63 75-63m-75 24v106" />
      </g>
      <g fill="none" stroke="#ddd0c0" strokeWidth="2" strokeLinecap="round" opacity=".88">
        <path d="M107 92l42 18v215m392-225v232M96 192v126m122-48v85m320-82l-12 87m43-84l19 89M289 211l60 62 74-62" />
      </g>
      <g fill="#62504c">
        <circle cx="147" cy="216" r="5" /><circle cx="540" cy="224" r="5" /><circle cx="94" cy="278" r="4" /><circle cx="216" cy="320" r="5" />
      </g>
    </svg>
  );
}

function Art({ kind }: { kind: Position }) {
  switch (kind) {
    case "crash":
    case "ride":
    case "hat": return <Cymbal type={kind} />;
    case "kick": return <Kick />;
    case "pedal": return <HatPedal />;
    default: return <Drum type={kind} />;
  }
}

type KitProps = {
  kitRef: RefObject<HTMLDivElement | null>;
  label: string;
  space: string;
  instrumentNames: Record<DrumInstrument, string>;
  guide: boolean;
  onKeyDown: (event: KeyboardEvent<HTMLDivElement>) => void;
  onKeyUp: (event: KeyboardEvent<HTMLDivElement>) => void;
  onLeave: () => void;
  onStrike: (instrument: DrumInstrument, velocity: number) => void;
};

export const DrumKit = memo(function DrumKit({ kitRef, label, space, instrumentNames, guide, onKeyDown, onKeyUp, onLeave, onStrike }: KitProps) {
  function strikePointer(event: PointerEvent<HTMLButtonElement>, instrument: DrumInstrument) {
    if (event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.focus({ preventScroll: true });
    // Browsers report .5 for ordinary pressed pointers rather than physical pressure.
    const pressure = event.pointerType === "pen" ? event.pressure : 0;
    onStrike(instrument, pressure > 0 ? .28 + .72 * pressure : .84);
  }
  function strikeClick(event: MouseEvent<HTMLButtonElement>, instrument: DrumInstrument) {
    if (event.detail === 0) onStrike(instrument, .84);
  }
  return (
    <div
      className="drum-kit"
      ref={kitRef}
      role="group"
      aria-label={label}
      tabIndex={0}
      onKeyDown={onKeyDown}
      onKeyUp={onKeyUp}
      onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) onLeave(); }}
    >
      <div className="drum-kit__rug" aria-hidden="true" />
      <Hardware />
      {DRUM_KEYS.map(([code, key, instrument]) => (
        <button
          key={code}
          type="button"
          data-drum-instrument={instrument}
          className={`drum-kit__piece drum-kit__piece--${position[instrument]}`}
          aria-label={instrumentNames[instrument]}
          aria-keyshortcuts={key}
          title={instrumentNames[instrument]}
          onPointerDown={event => strikePointer(event, instrument)}
          onClick={event => strikeClick(event, instrument)}
        >
          <span className="drum-kit__motion" data-drum-motion><Art kind={position[instrument]} /></span>
          {guide && <kbd aria-hidden="true">{key === "Space" ? space : key}</kbd>}
        </button>
      ))}
    </div>
  );
});
