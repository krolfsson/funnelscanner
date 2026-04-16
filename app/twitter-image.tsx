import { ImageResponse } from "next/og";

export const runtime = "edge";

export const alt = "FunnelScanner";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default function Image() {
  // Reuse the same design as Open Graph to keep sharing consistent.
  const bg = "#0B1024";
  const indigo = "#1E1B4B";
  const saffron = "#F59E0B";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: bg,
          position: "relative",
          color: "white",
          fontFamily:
            'ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial, "Apple Color Emoji", "Segoe UI Emoji"',
        }}
      >
        <div
          style={{
            position: "absolute",
            inset: 0,
            background:
              "radial-gradient(900px 500px at 20% 20%, rgba(245, 158, 11, 0.18), transparent 60%), radial-gradient(800px 500px at 80% 20%, rgba(199, 210, 254, 0.18), transparent 60%), radial-gradient(900px 600px at 60% 90%, rgba(30, 27, 75, 0.45), transparent 60%)",
          }}
        />

        <div
          style={{
            width: 1040,
            height: 470,
            borderRadius: 42,
            border: "1px solid rgba(255,255,255,0.10)",
            background: "rgba(255,255,255,0.04)",
            backdropFilter: "blur(10px)",
            padding: 56,
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            position: "relative",
            overflow: "hidden",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <div
              style={{
                width: 42,
                height: 42,
                borderRadius: 12,
                background: `linear-gradient(135deg, ${saffron} 0%, ${indigo} 100%)`,
              }}
            />
            <div
              style={{
                fontSize: 34,
                letterSpacing: 6,
                fontWeight: 700,
                opacity: 0.95,
              }}
            >
              FUNNELSCANNER
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
            <div
              style={{
                fontSize: 64,
                lineHeight: 1.05,
                letterSpacing: -1,
                fontWeight: 800,
              }}
            >
              Find the leaks in your funnel —
              <br />
              and the fastest wins to fix them.
            </div>
            <div
              style={{
                display: "flex",
                gap: 10,
                flexWrap: "wrap",
                fontSize: 22,
                color: "rgba(255,255,255,0.78)",
              }}
            >
              <span
                style={{
                  padding: "8px 12px",
                  borderRadius: 999,
                  background: "rgba(30, 27, 75, 0.55)",
                  border: "1px solid rgba(199, 210, 254, 0.25)",
                }}
              >
                Live crawl
              </span>
              <span
                style={{
                  padding: "8px 12px",
                  borderRadius: 999,
                  background: "rgba(30, 27, 75, 0.55)",
                  border: "1px solid rgba(199, 210, 254, 0.25)",
                }}
              >
                LLM layer
              </span>
              <span
                style={{
                  padding: "8px 12px",
                  borderRadius: 999,
                  background: "rgba(30, 27, 75, 0.55)",
                  border: "1px solid rgba(199, 210, 254, 0.25)",
                }}
              >
                Human experience
              </span>
              <span
                style={{
                  padding: "8px 12px",
                  borderRadius: 999,
                  background: "rgba(245, 158, 11, 0.16)",
                  border: "1px solid rgba(245, 158, 11, 0.35)",
                  color: "rgba(255,255,255,0.9)",
                }}
              >
                Consultant-led
              </span>
            </div>
          </div>

          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              color: "rgba(255,255,255,0.65)",
              fontSize: 18,
            }}
          >
            <div>Preview free · Unlock full report</div>
            <div style={{ color: "rgba(245, 158, 11, 0.95)", fontWeight: 700 }}>
              funnelscanner
            </div>
          </div>

          <div
            style={{
              position: "absolute",
              right: -120,
              top: -120,
              width: 360,
              height: 360,
              borderRadius: 999,
              background:
                "radial-gradient(circle at 30% 30%, rgba(245,158,11,0.45), rgba(245,158,11,0.0) 70%)",
            }}
          />
        </div>
      </div>
    ),
    size
  );
}

