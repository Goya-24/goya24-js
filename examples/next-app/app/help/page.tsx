import Link from "next/link";
import { Goya24Inline } from "@goya24/react";

// The messenger in a block of this page, not in its corner: open, filling
// the block, no bubble. Leaving the page gives it back to the corner.
export default function HelpPage() {
  return (
    <main>
      <h1>راهنما</h1>
      <Goya24Inline
        style={{ height: 560, maxWidth: 480 }}
        look={{ radius: 16, accent: "#0e7c86", restart: true, font: "default" }}
      />
      <p>
        <Link href="/">صفحهٔ اصلی</Link>
      </p>
    </main>
  );
}
