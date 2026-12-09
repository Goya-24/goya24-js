import Link from "next/link";
import { SupportButton } from "./support-button";

export default function Page() {
  return (
    <main>
      <h1>فروشگاه نمونه</h1>
      <p>
        یک اپ Next.js (App Router) با پیام‌رسان گویا۲۴ در layout و یک دکمهٔ پشتیبانی که آن را باز
        می‌کند.
      </p>
      <SupportButton />
      <p>
        <Link href="/account">حساب کاربری</Link> · <Link href="/help">راهنما</Link>
      </p>
    </main>
  );
}
