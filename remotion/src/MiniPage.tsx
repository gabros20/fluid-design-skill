import React from "react";
import { SANS } from "./theme";
import { FRAME_W, FRAME_H, useTheme } from "./lib";

/**
 * One page, laid out in drawn px on the 1680×1050 desktop frame and rendered the way fluid.css
 * does: space tokens × u (the width ratio), the headline (text-display, 96) × disp, copy × copy.
 * The hero is one screen (min-height: var(--fluid-screen)); inside it, `hero*` override the
 * ratios when the hero is a [data-fluid-fit] section. The page container (.fluid-page) stops at
 * --fluid-page-max (1680 at growUntil "frame") and centres.
 * W×H is the window in CSS px; k maps CSS px to diagram px.
 */
export type PageProps = {
  W: number;
  H: number;
  k: number;
  u: number;
  disp?: number;
  copy?: number;
  /** ratios inside the hero when it is a [data-fluid-fit] section */
  heroU?: number;
  heroDisp?: number;
  heroCopy?: number;
  /** outline the hero (scene 5) */
  markHero?: boolean;
  /** tint the side margins past the page container (scene 4) */
  markMargins?: boolean;
};

export const DesktopPage: React.FC<PageProps> = ({
  W,
  k,
  u,
  disp = u,
  copy = u,
  heroU = u,
  heroDisp = disp,
  heroCopy = copy,
  markHero,
  markMargins,
}) => {
  const t = useTheme();
  const px = (v: number) => v * k;
  const cw = Math.min(W, FRAME_W); // .fluid-page: max-width 105rem = 1680 px
  const cx = (W - cw) / 2;
  // the header sits outside the hero: it reads the page's ratio
  const hx0 = cx + 80 * u;
  const hx1 = cx + cw - 80 * u;
  // the hero: min-height = --fluid-screen = 1050 drawn px (100svh inside the fit scope)
  const U = heroU;
  const heroH = FRAME_H * U;
  const x0 = cx + 80 * U;
  const x1 = cx + cw - 80 * U;
  const leftW = 760 * U;
  const illX = x0 + leftW + 80 * U;

  return (
    <div style={{ position: "absolute", inset: 0, overflow: "hidden", background: t.panel }}>
      {/* the next section, which starts where the hero ends */}
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: px(heroH),
          height: px(4000),
          background: t.codeBg,
          borderTop: `1px solid ${t.line}`,
        }}
      >
        <div
          style={{
            position: "absolute",
            left: px(cx + 80 * u),
            top: px(160 * u),
            width: px(560 * u),
            height: px(40 * disp),
            borderRadius: 99,
            background: t.ink,
            opacity: 0.7,
          }}
        />
      </div>
      {markMargins && W > FRAME_W ? (
        <>
          {[0, 1].map((i) => (
            <div
              key={i}
              style={{
                position: "absolute",
                top: 0,
                bottom: 0,
                left: i === 0 ? 0 : px(cx + cw),
                width: px(cx),
                background: t.amberBg,
                borderLeft: i === 1 ? `2px dashed ${t.accent}` : undefined,
                borderRight: i === 0 ? `2px dashed ${t.accent}` : undefined,
                boxSizing: "border-box",
                opacity: 0.85,
              }}
            />
          ))}
        </>
      ) : null}
      {markHero ? (
        <div
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            top: 0,
            height: px(heroH),
            outline: `3px solid ${t.accent}`,
            outlineOffset: -3,
          }}
        />
      ) : null}
      {/* header */}
      <div
        style={{
          position: "absolute",
          left: px(hx0),
          top: px(38 * u),
          width: px(28 * u),
          height: px(28 * u),
          borderRadius: px(7 * u),
          background: t.accent,
        }}
      />
      <div
        style={{
          position: "absolute",
          left: px(hx0 + 42 * u),
          top: px(45 * u),
          width: px(110 * u),
          height: px(14 * u),
          borderRadius: 99,
          background: t.ink,
          opacity: 0.8,
        }}
      />
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          style={{
            position: "absolute",
            left: px(hx1 - 170 * u - (3 - i) * 110 * u),
            top: px(46 * u),
            width: px(80 * u),
            height: px(12 * u),
            borderRadius: 99,
            background: t.muted,
            opacity: 0.6,
          }}
        />
      ))}
      <div
        style={{
          position: "absolute",
          left: px(hx1 - 140 * u),
          top: px(30 * u),
          width: px(140 * u),
          height: px(44 * u),
          borderRadius: 99,
          border: `${Math.max(1, px(2 * u))}px solid ${t.ink}`,
          boxSizing: "border-box",
        }}
      />

      {/* hero copy: text-display 96, text-body 18 */}
      <div
        style={{
          position: "absolute",
          left: px(x0),
          top: px(300 * U),
          fontFamily: SANS,
          fontWeight: 800,
          fontSize: px(96 * heroDisp),
          lineHeight: 1.05,
          letterSpacing: "-0.03em",
          color: t.ink,
          whiteSpace: "nowrap",
        }}
      >
        Every screen,
        <br />
        as drawn.
      </div>
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          style={{
            position: "absolute",
            left: px(x0),
            top: px(560 * U + i * 34 * heroCopy),
            width: px((i === 2 ? 420 : 640) * heroCopy),
            height: px(16 * heroCopy),
            borderRadius: 99,
            background: t.muted,
            opacity: 0.45,
          }}
        />
      ))}
      <div
        style={{
          position: "absolute",
          left: px(x0),
          top: px(690 * U),
          width: px(240 * U),
          height: px(64 * U),
          borderRadius: 99,
          background: t.accent,
        }}
      />
      {/* stat row at the foot of the hero */}
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          style={{
            position: "absolute",
            left: px(x0 + i * 240 * U),
            top: px(840 * U),
            width: px(210 * U),
            height: px(80 * U),
            borderRadius: px(14 * U),
            border: `1px solid ${t.line}`,
            background: t.bg,
          }}
        />
      ))}
      {/* illustration */}
      <div
        style={{
          position: "absolute",
          left: px(illX),
          top: px(200 * U),
          width: px(x1 - illX),
          height: px(720 * U),
          borderRadius: px(28 * U),
          background: t.amberBg,
          border: `1px solid ${t.line}`,
          overflow: "hidden",
        }}
      >
        <div
          style={{
            position: "absolute",
            left: "16%",
            top: "18%",
            width: px(260 * U),
            height: px(260 * U),
            borderRadius: "50%",
            background: t.accent,
            opacity: 0.85,
          }}
        />
        <div
          style={{
            position: "absolute",
            left: "42%",
            top: "48%",
            width: px(300 * U),
            height: px(200 * U),
            borderRadius: px(18 * U),
            background: t.dim,
            opacity: 0.75,
          }}
        />
      </div>
    </div>
  );
};

/** The phone design (the 390 phone frame), drawn at its own size. */
export const PhonePage: React.FC<{ W: number; k: number }> = ({ W, k }) => {
  const t = useTheme();
  const x0 = 20; // --fluid-gutter on the phone: 20
  const inner = W - 2 * x0;
  const px = (v: number) => v * k;
  return (
    <div style={{ position: "absolute", inset: 0, overflow: "hidden", background: t.panel }}>
      <div
        style={{
          position: "absolute",
          left: px(x0),
          top: px(20),
          width: px(22),
          height: px(22),
          borderRadius: px(5),
          background: t.accent,
        }}
      />
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          style={{
            position: "absolute",
            left: px(x0 + inner - 22),
            top: px(24 + i * 7),
            width: px(22),
            height: px(3),
            background: t.ink,
            opacity: 0.8,
          }}
        />
      ))}
      <div
        style={{
          position: "absolute",
          left: px(x0),
          top: px(96),
          fontFamily: SANS,
          fontWeight: 800,
          fontSize: px(44),
          lineHeight: 1.05,
          letterSpacing: "-0.03em",
          color: t.ink,
          whiteSpace: "nowrap",
        }}
      >
        Every screen,
        <br />
        as drawn.
      </div>
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          style={{
            position: "absolute",
            left: px(x0),
            top: px(214 + i * 24),
            width: px(i === 2 ? inner * 0.6 : inner),
            height: px(10),
            borderRadius: 99,
            background: t.muted,
            opacity: 0.45,
          }}
        />
      ))}
      <div
        style={{
          position: "absolute",
          left: px(x0),
          top: px(304),
          width: px(160),
          height: px(48),
          borderRadius: 99,
          background: t.accent,
        }}
      />
      <div
        style={{
          position: "absolute",
          left: px(x0),
          top: px(380),
          width: px(inner),
          height: px(300),
          borderRadius: px(20),
          background: t.amberBg,
          border: `1px solid ${t.line}`,
        }}
      />
    </div>
  );
};

/** A browser window of W×H CSS px drawn at scale k, with a thin chrome bar above the viewport. */
export const BrowserWindow: React.FC<{
  W: number;
  H: number;
  k: number;
  children: React.ReactNode;
  chrome?: boolean;
  radius?: number;
  border?: string;
}> = ({ W, H, k, children, chrome = true, radius = 10, border }) => {
  const t = useTheme();
  const bar = chrome ? 18 : 0;
  return (
    <div style={{ position: "relative", width: W * k, height: H * k + bar }}>
      <div
        style={{
          position: "absolute",
          inset: 0,
          borderRadius: radius,
          border: `2px solid ${border ?? t.line}`,
          background: t.panel,
          overflow: "hidden",
          boxShadow: "0 10px 30px rgba(0,0,0,0.08)",
        }}
      >
        {chrome ? (
          <div
            style={{
              height: bar,
              background: t.codeBg,
              borderBottom: `1px solid ${t.line}`,
              display: "flex",
              alignItems: "center",
              gap: 5,
              paddingLeft: 8,
            }}
          >
            {[0, 1, 2].map((i) => (
              <div key={i} style={{ width: 7, height: 7, borderRadius: 99, background: t.glyph, opacity: 0.6 }} />
            ))}
          </div>
        ) : null}
        <div style={{ position: "absolute", left: 0, right: 0, top: bar, bottom: 0 }}>{children}</div>
      </div>
    </div>
  );
};
