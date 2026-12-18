import React from "react";
import { useCurrentFrame } from "remotion";
import { MONO } from "./theme";
import { DesktopPage, PhonePage, BrowserWindow } from "./MiniPage";
import {
  COPY,
  DISPLAY,
  FADE,
  Headline,
  In,
  Mono,
  Readout,
  Scene,
  Sub,
  enter,
  f1,
  f3,
  lerp,
  morph,
  pct,
  ratio,
  s,
  typeR,
  useTheme,
} from "./lib";

// Every scene: animate IN → HOLD still (sized to its text) → fade OUT.
// dur = inEnd + hold + FADE. Numbers are `fluid explain` values (see STORYBOARD.md).
const dur = (inEnd: number, holdSeconds: number, fade = FADE) => inEnd + s(holdSeconds) + fade;

/** A code card: a file-name bar over monospace text. */
const Card: React.FC<{ title: string; children: React.ReactNode; size?: number; style?: React.CSSProperties }> = ({
  title,
  children,
  size = 20,
  style,
}) => {
  const t = useTheme();
  return (
    <div
      style={{
        background: t.codeBg,
        border: `1px solid ${t.line}`,
        borderRadius: 14,
        overflow: "hidden",
        ...style,
      }}
    >
      <div
        style={{
          padding: "8px 18px",
          borderBottom: `1px solid ${t.line}`,
          fontFamily: MONO,
          fontSize: 16,
          color: t.muted,
          background: t.panel,
        }}
      >
        {title}
      </div>
      <div style={{ padding: "14px 18px", fontFamily: MONO, fontSize: size, lineHeight: 1.55, color: t.ink, whiteSpace: "pre" }}>
        {children}
      </div>
    </div>
  );
};

const useColors = () => {
  const t = useTheme();
  return {
    A: ({ children }: { children: React.ReactNode }) => <span style={{ color: t.accent, fontWeight: 700 }}>{children}</span>,
    V: ({ children }: { children: React.ReactNode }) => <span style={{ color: t.good }}>{children}</span>,
    S: ({ children }: { children: React.ReactNode }) => <span style={{ color: t.amber }}>{children}</span>,
    C: ({ children }: { children: React.ReactNode }) => <span style={{ color: t.muted }}>{children}</span>,
    D: ({ children }: { children: React.ReactNode }) => <span style={{ color: t.dim, fontWeight: 700 }}>{children}</span>,
  };
};

/* ─────────────────────────── 1 · the design frame ─────────────────────────── */

// The design app's desktop frame → fluid.config.json. The numbers lift off the frame's label and
// land in the config; then the frame resizes to 1440×900 and the config follows.
const FR_FLY = 58;
const FR_FLY_LEN = 24;
const FR_FLY_GAP = 5;
const FR_PHONE = 92; // the phone width flies in after
const FR_R1 = FR_PHONE + FR_FLY_LEN + s(2.0); // → 1440×900
const FR_R_LEN = 30;
const FR_LAST = FR_R1 + FR_R_LEN + 6;
export const FRAME = { inEnd: FR_LAST + 18, hold: 2.6 };
export const FRAME_DUR = dur(FRAME.inEnd, FRAME.hold);

// scene-absolute layout (px on the 1280×720 stage), so the flying numbers land exactly
const FR_K = 0.26; // drawn px → diagram px inside the design app
const FR_X = 96; // desktop frame's left edge
const FR_Y = 262; // frame tops
const FR_LABEL_Y = FR_Y - 30;
const PH_X = FR_X + FRAME_W_DIAGRAM() + 28;
function FRAME_W_DIAGRAM() {
  return 1680 * FR_K;
}
const CODE_X = 716;
const CODE_Y = 222;
const CODE_W = 500;
const CODE_BAR = 36;
const CODE_PAD_X = 18;
const CODE_PAD_Y = 16;
const CODE_LINE = 30;
const CODE_BODY_X = CODE_X + CODE_PAD_X;
const CODE_BODY_Y = CODE_Y + CODE_BAR + CODE_PAD_Y;
const CODE_FONT = 17;
// monospace columns (1ch) where each value starts
const COL_LABEL_W = "Desktop · ".length;
const COL_LABEL_H = "Desktop · 1680 × ".length;
const COL_LABEL_P = "Phone · ".length;
const COL_W = '  "frame": { "width": '.length;
const COL_H = '  "frame": { "width": 1680, "height": '.length;
const COL_P = '  "phone": { "width": '.length;

const FrameScene: React.FC = () => {
  const t = useTheme();
  const frame = useCurrentFrame();
  const a = morph(frame, FR_R1, FR_R_LEN);
  const W = lerp(1680, 1440, a);
  const H = lerp(1050, 900, a);
  const w = Math.round(W);
  const h = Math.round(H);
  const resizing = a > 0 && a < 1;
  const cursor = enter(frame, FR_R1 - 10, 10) * (1 - enter(frame, FR_R1 + FR_R_LEN + 4, 10));
  const pick = enter(frame, FR_FLY - 8, 8);
  const flyW = morph(frame, FR_FLY, FR_FLY_LEN);
  const flyH = morph(frame, FR_FLY + FR_FLY_GAP, FR_FLY_LEN);
  const flyP = morph(frame, FR_PHONE, FR_FLY_LEN);
  const fw = W * FR_K;
  const fh = H * FR_K;

  const mono: React.CSSProperties = {
    fontFamily: MONO,
    fontSize: CODE_FONT,
    lineHeight: `${CODE_LINE}px`,
    whiteSpace: "pre",
  };
  const value = (v: number, shown: boolean, live = resizing) => (
    <span
      style={{
        color: t.dim,
        fontWeight: 700,
        opacity: shown ? 1 : 0,
        background: live ? t.amberBg : "transparent",
        borderRadius: 4,
      }}
    >
      {v}
    </span>
  );
  const Fly: React.FC<{ p: number; text: string; fromX: number; fromCol: number; toCol: number; toLine: number }> = ({
    p,
    text,
    fromX,
    fromCol,
    toCol,
    toLine,
  }) =>
    p > 0 && p < 1 ? (
      <div
        style={{
          ...mono,
          position: "absolute",
          left: `calc(${lerp(fromX, CODE_BODY_X, p)}px + ${lerp(fromCol, toCol, p)}ch)`,
          top: lerp(FR_LABEL_Y, CODE_BODY_Y + toLine * CODE_LINE, p) - 46 * Math.sin(Math.PI * p),
          color: t.dim,
          fontWeight: 700,
          background: t.amberBg,
          borderRadius: 4,
        }}
      >
        {text}
      </div>
    ) : null;
  const hl = (on: boolean) => ({ color: t.dim, fontWeight: 700, background: on ? t.amberBg : "transparent", borderRadius: 4 });

  return (
    <Scene dur={FRAME_DUR}>
      <In at={0}>
        <Headline>Your designer draws on one frame.</Headline>
      </In>
      <In at={8}>
        <Sub>Read its size off the design file. 1680×1050 is only the default.</Sub>
      </In>
      <div style={{ position: "absolute", inset: 0 }}>
        {/* the design app: a dotted canvas with a desktop and a phone frame */}
        <In
          at={18}
          style={{
            position: "absolute",
            left: 64,
            top: 196,
            width: 632,
            height: 440,
            borderRadius: 14,
            border: `1px solid ${t.line}`,
            background: t.codeBg,
            backgroundImage: `radial-gradient(${t.line} 1.2px, transparent 1.6px)`,
            backgroundSize: "16px 16px",
          }}
        >
          {null}
        </In>
        <In at={24} style={{ position: "absolute", left: FR_X, top: FR_Y }}>
          <div style={{ position: "relative", width: fw, height: fh }}>
            <div style={{ position: "absolute", inset: 0, overflow: "hidden", boxShadow: "0 10px 30px rgba(0,0,0,0.08)" }}>
              <DesktopPage W={W} H={H} k={FR_K} u={1} />
            </div>
            <div style={{ position: "absolute", inset: -1, border: `2px solid ${t.dim}` }} />
            {[
              [0, 0],
              [1, 0],
              [0, 1],
              [1, 1],
            ].map(([x, y]) => (
              <div
                key={`${x}${y}`}
                style={{
                  position: "absolute",
                  left: x * fw - 5,
                  top: y * fh - 5,
                  width: 10,
                  height: 10,
                  background: t.panel,
                  border: `2px solid ${t.dim}`,
                  boxSizing: "border-box",
                }}
              />
            ))}
            <svg width="22" height="22" viewBox="0 0 22 22" style={{ position: "absolute", left: fw + 2, top: fh + 2, opacity: cursor }}>
              <path d="M2 2 L2 18 L7 13.5 L10.5 20.5 L13.5 19 L10 12 L17 12 Z" fill={t.ink} stroke={t.panel} strokeWidth="1.5" />
            </svg>
          </div>
        </In>
        <In at={30} style={{ ...mono, position: "absolute", left: FR_X, top: FR_LABEL_Y, color: t.muted }}>
          Desktop · <span style={hl(pick > 0 && flyH < 1)}>{w}</span> × <span style={hl(pick > 0 && flyH < 1)}>{h}</span>
        </In>
        {/* the phone frame */}
        <In at={34} style={{ position: "absolute", left: PH_X, top: FR_Y }}>
          <div style={{ position: "relative", width: 390 * FR_K, height: 844 * FR_K }}>
            <div style={{ position: "absolute", inset: 0, overflow: "hidden" }}>
              <PhonePage W={390} k={FR_K} />
            </div>
            <div style={{ position: "absolute", inset: -1, border: `2px solid ${t.dim}` }} />
          </div>
        </In>
        <In at={38} style={{ ...mono, position: "absolute", left: PH_X, top: FR_LABEL_Y, color: t.muted }}>
          Phone · <span style={hl(flyP > 0 && flyP < 1)}>390</span>
        </In>

        {/* the config */}
        <In
          at={40}
          style={{
            position: "absolute",
            left: CODE_X,
            top: CODE_Y,
            width: CODE_W,
            background: t.codeBg,
            border: `1px solid ${t.line}`,
            borderRadius: 14,
            overflow: "hidden",
            boxSizing: "border-box",
          }}
        >
          <div
            style={{
              height: CODE_BAR,
              boxSizing: "border-box",
              padding: "0 18px",
              display: "flex",
              alignItems: "center",
              borderBottom: `1px solid ${t.line}`,
              fontFamily: MONO,
              fontSize: 17,
              color: t.muted,
              background: t.panel,
            }}
          >
            fluid.config.json
          </div>
          <div style={{ ...mono, padding: `${CODE_PAD_Y - 1}px ${CODE_PAD_X - 1}px`, color: t.ink }}>
            {"{"}
            {"\n"}
            {"  "}"frame": {"{"} "width": {value(w, flyW >= 1)}, "height": {value(h, flyH >= 1)} {"}"},{"\n"}
            {"  "}"phone": {"{"} "width": {value(390, flyP >= 1, false)} {"}"},{"\n"}
            {"  "}"mode": <span style={{ color: t.good }}>"frame"</span>,{"\n"}
            {"  "}"tokens": {"{"} … {"}"}
            {"\n"}
            {"}"}
          </div>
        </In>
        <Fly p={flyW} text="1680" fromX={FR_X} fromCol={COL_LABEL_W} toCol={COL_W} toLine={1} />
        <Fly p={flyH} text="1050" fromX={FR_X} fromCol={COL_LABEL_H} toCol={COL_H} toLine={1} />
        <Fly p={flyP} text="390" fromX={PH_X} fromCol={COL_LABEL_P} toCol={COL_P} toLine={2} />

        <div style={{ position: "absolute", left: CODE_X + 4, top: CODE_Y + 250, width: CODE_W, display: "flex", flexDirection: "column", gap: 12 }}>
          <In at={FR_PHONE + FR_FLY_LEN + 6}>
            <div style={{ fontSize: 21, color: t.muted, lineHeight: 1.35 }}>
              At a window the size of the frame, every size is exactly as drawn.
            </div>
          </In>
          <In at={FR_LAST} style={{ marginTop: 10 }}>
            <div style={{ fontSize: 26, fontWeight: 600, color: t.good, lineHeight: 1.3 }}>
              1680, 1440, 1920… whatever your designer draws on.
            </div>
          </In>
        </div>
      </div>
    </Scene>
  );
};

/* ─────────────────────────── 2 · sizes as drawn → tokens ─────────────────────────── */

const TK_ROWS = [
  { name: "--text-hero", role: "display", d: 120, p: 48 },
  { name: "--text-body", role: "copy", d: 18, p: 16 },
  { name: "--space-section", role: "space", d: 160, p: 72 },
  { name: "--space-gap", role: "space", d: 32, p: 16 },
];
const TK_ROW0 = 52;
const TK_STEP = 9;
const TK_CSS = TK_ROW0 + TK_ROWS.length * TK_STEP + 12;
export const TOKENS = { inEnd: TK_CSS + 18, hold: 3.8 };
export const TOKENS_DUR = dur(TOKENS.inEnd, TOKENS.hold);

const TokensScene: React.FC = () => {
  const t = useTheme();
  const frame = useCurrentFrame();
  const { A, V, S, C } = useColors();
  const cell = (w: number, align: "left" | "right" = "left"): React.CSSProperties => ({ width: w, textAlign: align });
  return (
    <Scene dur={TOKENS_DUR}>
      <In at={0}>
        <Headline>Sizes go in as drawn.</Headline>
      </In>
      <In at={8}>
        <Sub>Each size the designer used becomes a named token: desktop / phone px.</Sub>
      </In>
      <In at={20} style={{ marginTop: 34 }}>
        <div
          style={{
            background: t.codeBg,
            border: `1px solid ${t.line}`,
            borderRadius: 14,
            padding: "16px 24px",
            fontFamily: MONO,
            fontSize: 22,
            lineHeight: 1.6,
            color: t.ink,
          }}
        >
          <div>
            <span style={{ color: t.muted }}>$ </span>
            <span style={{ fontWeight: 700 }}>
              fluid add text-hero <A>120/48</A> --role display
            </span>
          </div>
          <div style={{ opacity: enter(frame, 34, 10) }}>
            <span style={{ color: t.good, fontWeight: 700 }}>✓ </span>text-hero: display, 120 desktop / 48 phone
          </div>
        </div>
      </In>
      <div style={{ display: "flex", gap: 44, marginTop: 26, alignItems: "flex-start" }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 6, fontFamily: MONO, fontSize: 21 }}>
          <In at={TK_ROW0 - 6} style={{ display: "flex", color: t.muted, fontSize: 17, paddingBottom: 4, borderBottom: `1px solid ${t.line}` }}>
            <span style={cell(230)}>token</span>
            <span style={cell(110)}>role</span>
            <span style={cell(100, "right")}>desktop</span>
            <span style={cell(90, "right")}>phone</span>
          </In>
          {TK_ROWS.map((r, i) => (
            <In key={r.name} at={TK_ROW0 + i * TK_STEP} style={{ display: "flex", color: t.ink }}>
              <span style={{ ...cell(230), color: i === 0 ? t.accent : t.ink, fontWeight: i === 0 ? 700 : 500 }}>{r.name}</span>
              <span style={{ ...cell(110), color: t.muted }}>{r.role}</span>
              <span style={{ ...cell(100, "right"), fontWeight: 700 }}>{r.d}</span>
              <span style={{ ...cell(90, "right"), fontWeight: 700 }}>{r.p}</span>
            </In>
          ))}
        </div>
        <In at={TK_CSS} style={{ flex: 1 }}>
          <Card title="any stylesheet" size={17}>
            <A>h1</A> {"{"} font-size: <V>var(--text-hero)</V>; {"}"}
            {"\n"}
            <A>.section</A> {"{"} padding-block: <V>var(--space-section)</V>; {"}"}
            {"\n"}
            <C>{"/* a drawn number that is not a token */"}</C>
            {"\n"}
            <A>.icon</A> {"{"} width: <V>calc(<S>24</S> * var(--fluid-k))</V>; {"}"}
          </Card>
        </In>
      </div>
    </Scene>
  );
};

/* ─────────────────────────── 3 · one page, every laptop ─────────────────────────── */

// states: 1680×1050 → 1420×888 → 1280×800 (each held value is `fluid explain <W>x<H>`)
const L_IN = 40;
const L_A = L_IN + s(1.4); // start shrinking
const L_B = L_A + 30; // at 1420
const L_C = L_B + s(1.8); // shrink again
const L_D = L_C + 26; // at 1280
export const LAPTOP = { inEnd: L_D, hold: 3.4 };
export const LAPTOP_DUR = dur(LAPTOP.inEnd, LAPTOP.hold);
export const LAPTOP_POSTER = L_B + s(1.0); // the 1420×888 hold

const LaptopScene: React.FC = () => {
  const t = useTheme();
  const frame = useCurrentFrame();
  const a = morph(frame, L_A, L_B - L_A);
  const b = morph(frame, L_C, L_D - L_C);
  const W = b > 0 ? lerp(1420, 1280, b) : lerp(1680, 1420, a);
  const H = b > 0 ? lerp(888, 800, b) : lerp(1050, 888, a);
  const r = ratio(W);
  const disp = typeR(r, DISPLAY);
  const copy = typeR(r, COPY);
  const k = 0.37;
  const rows = [
    { name: "space-section", role: "space", drawn: 160, v: r, c: t.glyph },
    { name: "text-display", role: "display", drawn: 96, v: disp, c: t.accent },
    { name: "text-body", role: "copy", drawn: 18, v: copy, c: t.good },
  ];
  const BW = 150;
  const note = r > 0.999 ? "At the frame: every size exact." : "Type shrinks less than the layout.";
  return (
    <Scene dur={LAPTOP_DUR}>
      <In at={0}>
        <Headline>One page, every laptop.</Headline>
      </In>
      <In at={8}>
        <Sub>A proportional copy of the frame. Headings and body text keep more of their size.</Sub>
      </In>
      <div style={{ display: "flex", gap: 36, marginTop: 26, alignItems: "center", flex: 1 }}>
        <In at={18} style={{ width: 500, display: "flex", flexDirection: "column", gap: 14 }}>
          <Readout name="window" value={`${Math.round(W)} × ${Math.round(H)}`} color={t.ink} />
          <Readout name="one drawn px" value={`${f3(r)} px`} />
          <div style={{ display: "flex", flexDirection: "column", gap: 12, marginTop: 6 }}>
            {rows.map((x) => (
              <div key={x.name} style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                <div style={{ display: "flex", gap: 10, alignItems: "baseline" }}>
                  <Mono size={19} color={t.ink} weight={700}>
                    {x.name}
                  </Mono>
                  <Mono size={17} color={t.muted}>
                    {x.role} · drawn {x.drawn}
                  </Mono>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <div style={{ position: "relative", width: BW, height: 18 }}>
                    <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: BW * x.v, background: x.c, borderRadius: 4 }} />
                    <div style={{ position: "absolute", left: BW - 1, top: -5, bottom: -5, borderLeft: `2px dashed ${t.muted}` }} />
                  </div>
                  <Mono size={21} weight={700} color={x.c === t.glyph ? t.ink : x.c}>
                    {f1(x.drawn * x.v)}px
                  </Mono>
                  <Mono size={19} color={t.muted}>
                    {pct(x.v)}
                  </Mono>
                </div>
              </div>
            ))}
          </div>
          <div style={{ fontSize: 23, color: t.good, fontWeight: 600, marginTop: 4 }}>{note}</div>
        </In>
        <In at={26} style={{ flex: 1, height: 420, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <BrowserWindow W={W} H={H} k={k}>
            <DesktopPage W={W} H={H} k={k} u={r} disp={disp} copy={copy} />
          </BrowserWindow>
        </In>
      </div>
    </Scene>
  );
};

/* ─────────────────────────── 4 · stops at the frame ─────────────────────────── */

const G_IN = 40;
const G_A = G_IN + s(1.2);
const G_B = G_A + 40;
export const GROW = { inEnd: G_B + 18, hold: 3.4 };
export const GROW_DUR = dur(GROW.inEnd, GROW.hold);

const GrowScene: React.FC = () => {
  const t = useTheme();
  const frame = useCurrentFrame();
  const { A, V, C } = useColors();
  const m = morph(frame, G_A, G_B - G_A);
  const W = lerp(1680, 2560, m);
  const H = lerp(1050, 1440, m);
  const k = 0.25;
  const done = enter(frame, G_B, 18);
  return (
    <Scene dur={GROW_DUR}>
      <In at={0}>
        <Headline>Past the frame, sizes hold.</Headline>
      </In>
      <In at={8}>
        <Sub>A bigger screen gets more room, not bigger type.</Sub>
      </In>
      <div style={{ display: "flex", gap: 40, marginTop: 30, alignItems: "center", flex: 1 }}>
        <In at={18} style={{ width: 470, display: "flex", flexDirection: "column", gap: 14 }}>
          <Readout name="window" value={`${Math.round(W)} × ${Math.round(H)}`} color={t.ink} />
          <Readout name="one drawn px" value="1.000 px" />
          <Readout name="text-display" value="96.0px · 100%" color={t.ink} />
          <Readout name="space-section" value="160.0px · 100%" color={t.ink} />
          <div style={{ opacity: done, display: "flex", flexDirection: "column", gap: 14, marginTop: 8 }}>
            <Card title="fluid.config.json" size={20}>
              <A>"growUntil"</A>: <V>"frame"</V>
              {"\n"}
              <C>{"// or a width (1920), or \"none\""}</C>
            </Card>
            <div style={{ fontSize: 22, color: t.good, fontWeight: 600 }}>The page centres at 1680; the margins take the rest.</div>
          </div>
        </In>
        <In at={26} style={{ flex: 1, height: 420, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <BrowserWindow W={W} H={H} k={k}>
            <DesktopPage W={W} H={H} k={k} u={1} markMargins={done > 0} />
          </BrowserWindow>
        </In>
      </div>
    </Scene>
  );
};

/* ─────────────────────────── 5 · the height arm ─────────────────────────── */

// 1440×760: width only, the 1050-drawn hero is 900px (140 below the fold);
// inside [data-fluid-fit] one drawn px is 0.724px and the hero is 760px.
const F_IN = 60;
const F_A = F_IN + s(1.0); // the fit hero shrinks to the window
const F_B = F_A + 36;
export const FIT = { inEnd: F_B + 22, hold: 3.8 };
export const FIT_DUR = dur(FIT.inEnd, FIT.hold);

const FitScene: React.FC = () => {
  const t = useTheme();
  const frame = useCurrentFrame();
  const W = 1440;
  const H = 760;
  const k = 0.33;
  const rw = ratio(W); // 0.857
  const rf = ratio(W, H, true); // 0.724
  const m = morph(frame, F_A, F_B - F_A);
  const heroU = lerp(rw, rf, m);
  const done = enter(frame, F_B, 18);
  const cols = [
    {
      code: "<section>",
      u: rw,
      hero: rw,
      verdict: "Width only: 900px tall, 140px below the fold.",
      color: t.bad,
      readout: f3(rw),
      show: 1,
    },
    {
      code: "<section data-fluid-fit>",
      u: rw,
      hero: heroU,
      verdict: "Fits: 760px tall, exactly one screen.",
      color: t.good,
      readout: f3(heroU),
      show: done,
    },
  ];
  return (
    <Scene dur={FIT_DUR}>
      <In at={0}>
        <Headline>A hero that is always one screen.</Headline>
      </In>
      <In at={8}>
        <Sub>The height counts only inside the sections you mark. The page follows the width.</Sub>
      </In>
      <div style={{ display: "flex", gap: 44, marginTop: 36, alignItems: "flex-start", justifyContent: "center" }}>
        {cols.map((c, i) => (
          <div key={i} style={{ width: W * k, display: "flex", flexDirection: "column", gap: 12 }}>
            <In at={22 + i * 16}>
              <Mono size={21} weight={700} color={i === 1 ? t.accent : t.ink}>
                {c.code}
              </Mono>
            </In>
            <In at={26 + i * 16}>
              <div style={{ position: "relative" }}>
                <BrowserWindow W={W} H={H} k={k}>
                  <DesktopPage
                    W={W}
                    H={H}
                    k={k}
                    u={c.u}
                    disp={typeR(c.u, DISPLAY)}
                    copy={typeR(c.u, COPY)}
                    heroU={c.hero}
                    heroDisp={typeR(c.hero, DISPLAY)}
                    heroCopy={typeR(c.hero, COPY)}
                    markHero={i === 1}
                  />
                </BrowserWindow>
                {i === 0 ? (
                  <div
                    style={{
                      marginTop: 4,
                      height: (1050 * rw - H) * k,
                      border: `2px dashed ${t.bad}`,
                      borderRadius: 6,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      color: t.bad,
                      fontFamily: MONO,
                      fontSize: 17,
                    }}
                  >
                    140px below the fold
                  </div>
                ) : (
                  <div style={{ height: (1050 * rw - H) * k + 4 }} />
                )}
              </div>
            </In>
            <In at={36 + i * 16} style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <Readout name="one drawn px" value={`${c.readout} px`} size={20} color={i === 1 ? t.accent : t.ink} />
              <div style={{ fontSize: 21, color: c.color, fontWeight: 600, opacity: i === 1 ? c.show : 1, lineHeight: 1.3 }}>
                {c.verdict}
              </div>
            </In>
          </div>
        ))}
      </div>
    </Scene>
  );
};

/* ─────────────────────────── 6 · fallbacks ─────────────────────────── */

const FB_ROW0 = 22;
const FB_STEP = 22;
const FB_LAST = FB_ROW0 + 3 * FB_STEP + 6;
export const FALLBACK = { inEnd: FB_LAST + 18, hold: 4.2 };
export const FALLBACK_DUR = dur(FALLBACK.inEnd, FALLBACK.hold);

const FallbackScene: React.FC = () => {
  const t = useTheme();
  const { A, V, S, C } = useColors();
  const layers = [
    {
      n: "1",
      who: "every browser",
      what: "the drawn size per band",
      share: null as string | null,
      code: (
        <>
          <A>:root</A> {"{"} --text-hero: <V>7.5rem</V>; {"}"}
        </>
      ),
    },
    {
      n: "2",
      who: "where min() and vw work",
      what: "the fluid size",
      share: "missing in 0.35% of page views",
      code: (
        <>
          <S>@supports</S> (width: min(1px, 1vw)) {"{"}
          {"\n"}
          {"  "}--text-hero: <V>min(max(7.1429vw, 2.85rem + 4.4286vw), 7.5rem)</V>;{"\n"}
          {"}"}
        </>
      ),
    },
    {
      n: "3",
      who: "where svh works",
      what: "one-screen sections",
      share: "missing in 1.49%",
      code: (
        <>
          <S>@supports</S> (height: 1svh) {"{"} --fluid-screen: <V>100svh</V>; {"}"}
          {"\n"}
          <C>{"/* + the height arm inside [data-fluid-fit] */"}</C>
        </>
      ),
    },
  ];
  return (
    <Scene dur={FALLBACK_DUR}>
      <In at={0}>
        <Headline>Old browsers get the layer before.</Headline>
      </In>
      <In at={8}>
        <Sub>fluid.css is built in layers. A browser without a feature keeps the one under it.</Sub>
      </In>
      <div style={{ display: "flex", flexDirection: "column", gap: 14, marginTop: 30 }}>
        {layers.map((l, i) => (
          <In key={l.n} at={FB_ROW0 + i * FB_STEP} dx={-14} dy={0} style={{ display: "flex", gap: 20, alignItems: "stretch" }}>
            <div style={{ width: 300, display: "flex", flexDirection: "column", justifyContent: "center", gap: 2 }}>
              <div style={{ fontSize: 24, fontWeight: 700, color: t.ink }}>
                <span style={{ color: t.accent }}>{l.n} · </span>
                {l.what}
              </div>
              <div style={{ fontSize: 19, color: t.muted }}>{l.who}</div>
              {l.share ? (
                <Mono size={16} color={t.muted}>
                  {l.share}
                </Mono>
              ) : null}
            </div>
            <div
              style={{
                flex: 1,
                background: t.codeBg,
                border: `1px solid ${t.line}`,
                borderRadius: 12,
                padding: "12px 18px",
                fontFamily: MONO,
                fontSize: 19,
                lineHeight: 1.5,
                color: t.ink,
                whiteSpace: "pre",
                display: "flex",
                alignItems: "center",
              }}
            >
              <div>{l.code}</div>
            </div>
          </In>
        ))}
      </div>
      <In at={FB_LAST} style={{ marginTop: 22 }}>
        <div style={{ fontSize: 26, fontWeight: 600, color: t.good }}>Nothing collapses: no 16px headings, no lost padding.</div>
      </In>
    </Scene>
  );
};

/* ─────────────────────────── 7 · every stack ─────────────────────────── */

export const STACKS = { inEnd: 74, hold: 3.8 };
export const STACKS_DUR = dur(STACKS.inEnd, STACKS.hold);

const StacksScene: React.FC = () => {
  const t = useTheme();
  const { A, V, S, D } = useColors();
  const chip = (label: string) => (
    <div
      key={label}
      style={{
        fontSize: 22,
        fontWeight: 700,
        color: t.ink,
        padding: "6px 18px",
        borderRadius: 99,
        border: `1px solid ${t.line}`,
        background: t.panel,
      }}
    >
      {label}
    </div>
  );
  return (
    <Scene dur={STACKS_DUR}>
      <In at={0}>
        <Headline>One set of tokens, every stack.</Headline>
      </In>
      <In at={8}>
        <Sub>The same names in CSS, Sass, CSS Modules and Tailwind 4.</Sub>
      </In>
      <In at={18} style={{ display: "flex", gap: 14, marginTop: 30, alignItems: "center" }}>
        <Mono size={19} color={t.muted}>
          frameworks
        </Mono>
        {["HTML", "Astro", "Next.js"].map(chip)}
      </In>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 18, marginTop: 24 }}>
        <In at={30}>
          <Card title="CSS · global.css" size={17}>
            <A>h1</A> {"{"} font-size: <V>var(--text-hero)</V>; {"}"}
            {"\n"}
            <A>.section</A> {"{"} padding-block: <V>var(--space-section)</V>; {"}"}
          </Card>
        </In>
        <In at={40}>
          <Card title="Sass · page.scss" size={17}>
            <S>@use</S> <S>'../styles/fluid'</S>;{"\n"}
            <A>h1</A> {"{"} font-size: <V>fluid.token(text-hero)</V>; {"}"}
          </Card>
        </In>
        <In at={50}>
          <Card title="CSS Modules · Card.module.css" size={17}>
            <A>.card</A> {"{"} padding: <V>var(--space-gap)</V>; {"}"}
            {"\n"}
            <A>.title</A> {"{"} font-size: <V>var(--text-title)</V>; {"}"}
          </Card>
        </In>
        <In at={60}>
          <Card title="Tailwind 4 · page.tsx" size={17}>
            {"<h1 "}
            <D>className</D>={"\""}
            <A>text-hero</A>
            {"\">"}
            {"\n"}
            {"<section "}
            <D>className</D>={"\""}
            <A>py-section</A>
            {"\n"}
            {"  "}
            <A>fluid-desktop:grid-cols-3</A>
            {"\">"}
          </Card>
        </In>
      </div>
    </Scene>
  );
};

/* ─────────────────────────── 8 · set up once ─────────────────────────── */

// The ✓ lines a real `fluid init --yes` prints in a Next + Tailwind 4 project (STORYBOARD.md).
const INIT_LINES: { kind: "cmd" | "ok"; text: string }[] = [
  { kind: "cmd", text: "npx fluid-design-cli@3 init" },
  {
    kind: "ok",
    text: "fluid.config.json: frame mode, frame 1680×1050, phone 390, tailwind on next, 10 starter tokens (replace them with the design's sizes)",
  },
  { kind: "ok", text: "wrote src/styles/fluid/fluid.css" },
  { kind: "ok", text: "wrote src/styles/fluid/fluid.js" },
  { kind: "ok", text: "wrote src/styles/fluid/fluid.d.ts" },
  { kind: "ok", text: "wrote src/styles/fluid/tailwind.css" },
  { kind: "ok", text: "wrote src/styles/fluid/README.md" },
  { kind: "ok", text: 'package.json: "fluid" script (npm run fluid -- check)' },
];
const INIT_STEP = 7;
const INIT_END = 24 + INIT_LINES.length * INIT_STEP + 10;
export const INIT = { inEnd: INIT_END + 30, hold: 3.6, fade: 21 };
export const INIT_DUR = dur(INIT.inEnd, INIT.hold, INIT.fade);

const Init: React.FC = () => {
  const t = useTheme();
  const frame = useCurrentFrame();
  return (
    <Scene dur={INIT_DUR} fade={INIT.fade}>
      <In at={0}>
        <Headline>Set up once.</Headline>
      </In>
      <In at={8}>
        <Sub>It reads the framework and the styling from package.json.</Sub>
      </In>
      <In at={16} style={{ marginTop: 30 }}>
        <div
          style={{
            background: t.codeBg,
            border: `1px solid ${t.line}`,
            borderRadius: 14,
            padding: "18px 26px",
            fontFamily: MONO,
            fontSize: 19,
            lineHeight: 1.5,
            color: t.ink,
          }}
        >
          {INIT_LINES.map((l, i) => {
            const o = enter(frame, 24 + i * INIT_STEP, 10);
            return (
              <div key={i} style={{ opacity: o, display: "flex", gap: 10, marginBottom: i === 0 ? 6 : 0 }}>
                {l.kind === "cmd" ? (
                  <>
                    <span style={{ color: t.muted }}>$</span>
                    <span style={{ fontWeight: 700 }}>{l.text}</span>
                  </>
                ) : (
                  <>
                    <span style={{ color: t.good, fontWeight: 700 }}>✓</span>
                    <span>{l.text}</span>
                  </>
                )}
              </div>
            );
          })}
        </div>
      </In>
      <In at={INIT_END} style={{ marginTop: 22 }}>
        <Mono size={20} color={t.muted}>
          then <span style={{ color: t.ink, fontWeight: 700 }}>fluid add</span> per size ·{" "}
          <span style={{ color: t.ink, fontWeight: 700 }}>fluid check</span> in CI ·{" "}
          <span style={{ color: t.ink, fontWeight: 700 }}>fluid verify</span> in Chromium, WebKit, Firefox
        </Mono>
      </In>
      <In at={INIT_END + 12} style={{ position: "absolute", right: 72, bottom: 46 }}>
        <div style={{ fontFamily: MONO, fontSize: 40, fontWeight: 700, color: t.ink, letterSpacing: "-0.02em" }}>
          <span style={{ color: t.accent }}>/</span>fluid-design
        </div>
      </In>
    </Scene>
  );
};

export const SCENES: { name: string; dur: number; C: React.FC; holdMid: number }[] = [
  { name: "frame", dur: FRAME_DUR, C: FrameScene, holdMid: FRAME.inEnd + s(FRAME.hold) / 2 },
  { name: "tokens", dur: TOKENS_DUR, C: TokensScene, holdMid: TOKENS.inEnd + s(TOKENS.hold) / 2 },
  { name: "laptop", dur: LAPTOP_DUR, C: LaptopScene, holdMid: LAPTOP.inEnd + s(LAPTOP.hold) / 2 },
  { name: "grow", dur: GROW_DUR, C: GrowScene, holdMid: GROW.inEnd + s(GROW.hold) / 2 },
  { name: "fit", dur: FIT_DUR, C: FitScene, holdMid: FIT.inEnd + s(FIT.hold) / 2 },
  { name: "fallback", dur: FALLBACK_DUR, C: FallbackScene, holdMid: FALLBACK.inEnd + s(FALLBACK.hold) / 2 },
  { name: "stacks", dur: STACKS_DUR, C: StacksScene, holdMid: STACKS.inEnd + s(STACKS.hold) / 2 },
  { name: "init", dur: INIT_DUR, C: Init, holdMid: INIT.inEnd + s(INIT.hold) / 2 },
];

export const TOTAL = SCENES.reduce((a, x) => a + x.dur, 0);
/** Frame offset of a scene in the whole composition. */
export const startOf = (name: string) => {
  let at = 0;
  for (const x of SCENES) {
    if (x.name === name) return at;
    at += x.dur;
  }
  throw new Error(name);
};
