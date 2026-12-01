import Link from "next/link";
export default function NotFound() {
  return (
    <main className="container section">
      <span className="eyebrow">404 / NOT FOUND</span>
      <h1>这份档案尚不存在。</h1>
      <p>也可能是私有记录，仅所有者可以访问。</p>
      <Link href="/explore" className="btn btn-primary">
        探索网络
      </Link>
    </main>
  );
}
