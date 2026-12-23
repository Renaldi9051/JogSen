import { ImageResponse } from "next/og";

export const dynamic = "force-static";

// Badge monokrom transparan untuk ikon kecil di status bar Android saat Web Push masuk.
export function GET() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "transparent" }}>
        <svg width="52" height="74" viewBox="0 0 24 34">
          <path
            fill="#fff"
            fillRule="evenodd"
            d="M12 34C12 34 1 21.6 1 12a11 11 0 0 1 22 0c0 9.6-11 22-11 22ZM12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10Z"
          />
        </svg>
      </div>
    ),
    { width: 96, height: 96 },
  );
}
