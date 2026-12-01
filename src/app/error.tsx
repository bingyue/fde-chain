"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="container section">
      <h1>暂时无法加载</h1>
      <p>请检查数据库与网络配置后重试。</p>
      <button className="btn btn-primary" onClick={reset}>
        重新加载
      </button>
    </main>
  );
}
