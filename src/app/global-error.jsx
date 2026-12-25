"use client";

/** @param {{retry:()=>void}} props */
export default function GlobalError({ retry }) {
  return (
    <html lang="en">
      <body>
        <main
          style={{
            padding: "clamp(2rem,10vw,8rem)",
            minHeight: "100vh",
            background: "#f8f5e6",
            color: "#284d31",
            fontFamily: "system-ui,sans-serif",
          }}
        >
          <h1>DIMIN couldn’t load</h1>
          <p role="alert">The application encountered an error.</p>
          <button type="button" onClick={retry}>
            Reload DIMIN
          </button>
        </main>
      </body>
    </html>
  );
}
