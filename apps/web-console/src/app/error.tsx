"use client";

export default function GlobalError({
  error,
  reset
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html>
      <body style={{ fontFamily: "sans-serif", padding: 24 }}>
        <h1>Unexpected UI error</h1>
        <p>{error.message}</p>
        <button onClick={() => reset()}>Retry render</button>
      </body>
    </html>
  );
}
