import { useState } from "react";
import { Train, Mail, AlertCircle, CheckCircle, Loader2 } from "lucide-react";
import { motion } from "motion/react";

export default function App() {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  const handleCheck = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/check");
      const data = await response.json();
      setResult(data);
    } catch (err) {
      setError("サーバーとの通信に失敗しました。");
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-zinc-50 font-sans text-zinc-900 p-6 md:p-12">
      <div className="max-w-3xl mx-auto">
        <header className="mb-12">
          <div className="flex items-center gap-3 mb-2">
            <Train className="w-8 h-8 text-emerald-600" />
            <h1 className="text-3xl font-bold tracking-tight">運行情報アラートシステム</h1>
          </div>
          <p className="text-zinc-500">
            ODPT APIを使用して指定路線の運行状況を確認し、異常があればOutlookで通知します。
          </p>
        </header>

        <main className="space-y-8">
          <section className="bg-white rounded-2xl p-8 shadow-sm border border-zinc-200">
            <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
              <CheckCircle className="w-5 h-5 text-zinc-400" />
              手動チェック
            </h2>
            <p className="text-sm text-zinc-500 mb-6">
              ボタンを押すと、現在の運行情報を取得し、遅延等がある場合は自動的にメールを送信します。
            </p>
            <button
              onClick={handleCheck}
              disabled={loading}
              className="w-full md:w-auto px-8 py-3 bg-zinc-900 text-white rounded-xl font-medium hover:bg-zinc-800 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  確認中...
                </>
              ) : (
                <>
                  <Mail className="w-5 h-5" />
                  運行情報を確認してメール送信
                </>
              )}
            </button>
          </section>

          {error && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="p-4 bg-red-50 border border-red-100 text-red-700 rounded-xl flex items-center gap-3"
            >
              <AlertCircle className="w-5 h-5" />
              {error}
            </motion.div>
          )}

          {result && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-4"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-bold">実行結果</h2>
                <span className="text-sm text-zinc-500">{new Date().toLocaleTimeString()}</span>
              </div>

              <div className="bg-white rounded-2xl p-6 shadow-sm border border-zinc-200">
                <p className="font-medium text-zinc-700 mb-4">{result.message}</p>
                
                {result.alerts.length > 0 ? (
                  <div className="space-y-4">
                    {result.alerts.map((alert: any, i: number) => (
                      <div key={i} className="p-4 bg-amber-50 border border-amber-100 rounded-lg">
                        <div className="font-bold text-amber-900">{alert.lineName}</div>
                        <div className="text-sm text-amber-800 mt-1">{alert.status}</div>
                        <div className="text-xs text-amber-600 mt-2">更新: {alert.updated}</div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="flex items-center gap-2 text-emerald-600 bg-emerald-50 p-4 rounded-lg">
                    <CheckCircle className="w-5 h-5" />
                    <span className="text-sm font-medium">現在、対象路線に異常はありません。</span>
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </main>

        <footer className="mt-20 pt-8 border-t border-zinc-200">
          <h3 className="text-xs font-bold uppercase tracking-widest text-zinc-400 mb-4">監視対象路線</h3>
          <div className="flex flex-wrap gap-2">
            {["京急線", "小田急線", "相鉄線", "JR東海道線", "JR京浜東北線", "東急東横線", "ブルーライン"].map(line => (
              <span key={line} className="px-3 py-1 bg-zinc-100 text-zinc-600 rounded-full text-xs font-medium">
                {line}
              </span>
            ))}
          </div>
        </footer>
      </div>
    </div>
  );
}
