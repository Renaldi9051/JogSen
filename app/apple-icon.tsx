import { ImageResponse } from "next/og";

// Ikon layar utama iPhone (PNG 180x180): simbol logo JogSen, sama dengan app/icon.svg.
export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#ea580c" }}>
        <svg width="72" height="102" viewBox="0 0 24 34">
          <path
            fill="#fff"
            fillRule="evenodd"
            d="M12 34C12 34 1 21.6 1 12a11 11 0 0 1 22 0c0 9.6-11 22-11 22ZM12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10Z"
          />
        </svg>
      </div>
    ),
    size,
  );
}
