import { createContext, useContext, useState } from "react";

const Ctx = createContext<(msg: string, kind?: "ok" | "err") => void>(() => undefined);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<{ id: number; msg: string; kind: "ok" | "err" }[]>([]);
  function push(msg: string, kind: "ok" | "err" = "ok") {
    const id = Date.now() + Math.random();
    setItems((s) => [...s, { id, msg, kind }]);
    setTimeout(() => setItems((s) => s.filter((i) => i.id !== id)), 4000);
  }
  return (
    <Ctx.Provider value={push}>
      {children}
      <div className="fixed bottom-4 right-4 z-50 space-y-2">
        {items.map((i) => (
          <div
            key={i.id}
            className={`rounded-xl px-4 py-3 text-sm shadow-lg ${
              i.kind === "ok" ? "bg-emerald-600 text-white" : "bg-rose-600 text-white"
            }`}
          >
            {i.msg}
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}

export function useToast() {
  return useContext(Ctx);
}
