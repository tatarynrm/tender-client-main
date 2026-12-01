"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Loader2, Minus, Plus, Truck } from "lucide-react";

import { useTenderCarCount } from "@/features/log/hooks/useTenderCarCount";
import { cn } from "@/shared/utils";

type CarAction = "add" | "cancel";

// Модалка зміни кількості авто в активному тендері.
// Менеджер обирає дію (додати / відняти) і вводить кількість.
// У процедури tender_car_add / tender_car_cancel передаємо дельту car_count.
// Відняти можна так, щоб у тендері лишилось мінімум 1 авто.
export const CarCountModal = ({
  tender,
  initialAction,
  onClose,
}: {
  tender: any;
  initialAction: CarAction;
  onClose: () => void;
}) => {
  const [mounted, setMounted] = useState(false);
  const [action, setAction] = useState<CarAction>(initialAction);
  const [value, setValue] = useState<string>("1");
  const { mutateAsync: changeCarCount, isPending } = useTenderCarCount();

  // Та сама цифра, що в картці тендера — car_count_actual.
  const current: number =
    Number(tender?.car_count_actual ?? tender?.car_count) || 1;
  const maxCancel = Math.max(current - 1, 0);

  useEffect(() => {
    setMounted(true);
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "unset";
    };
  }, []);

  if (!mounted) return null;

  const count = Number(value);
  const isInt = value !== "" && Number.isInteger(count);

  let error: string | null = null;
  if (!isInt || count < 1) {
    error = "Вкажіть ціле число від 1";
  } else if (action === "cancel" && maxCancel < 1) {
    error = "У тендері 1 авто — відняти не можна";
  } else if (action === "cancel" && count > maxCancel) {
    error = `Можна відняти максимум ${maxCancel} — має лишитись мінімум 1 авто`;
  }

  const result = isInt
    ? action === "add"
      ? current + count
      : current - count
    : current;

  const canSubmit = !error && !isPending;

  const step = (delta: number) => {
    const base = isInt ? count : 1;
    const limit = action === "cancel" ? Math.max(maxCancel, 1) : Infinity;
    setValue(String(Math.min(Math.max(base + delta, 1), limit)));
  };

  const handleSubmit = async () => {
    if (!canSubmit) return;
    try {
      await changeCarCount({
        action,
        payload: { id_tender: tender.id, car_count: count },
      });
      onClose();
    } catch {
      // toast показує хук
    }
  };

  const isAdd = action === "add";

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200"
      onClick={(e) => {
        e.stopPropagation();
        if (e.target === e.currentTarget && !isPending) onClose();
      }}
    >
      <div
        className="bg-white dark:bg-zinc-900 p-8 rounded-[2.5rem] shadow-2xl w-full max-w-sm border border-zinc-200 dark:border-white/10 animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-col items-center text-center mb-6">
          <div className="w-16 h-16 rounded-3xl bg-teal-50 dark:bg-teal-500/10 flex items-center justify-center mb-4 ring-8 ring-teal-50/50 dark:ring-teal-500/5">
            <Truck className="w-8 h-8 text-teal-600 dark:text-teal-400" />
          </div>
          <h3 className="text-2xl font-black text-zinc-900 dark:text-zinc-100">
            Кількість авто
          </h3>
          <p className="text-xs font-bold text-zinc-400 mt-1 uppercase tracking-widest">
            Тендер #{tender?.id}
          </p>
        </div>

        {/* Перемикач дії */}
        <div className="grid grid-cols-2 gap-1 p-1 mb-5 rounded-2xl bg-zinc-100 dark:bg-white/5">
          <button
            type="button"
            onClick={() => setAction("cancel")}
            className={cn(
              "h-10 rounded-xl text-xs font-black uppercase tracking-wide flex items-center justify-center gap-1.5 transition-colors cursor-pointer",
              !isAdd
                ? "bg-white dark:bg-zinc-800 text-red-600 shadow-sm"
                : "text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-300",
            )}
          >
            <Minus size={14} strokeWidth={3} /> Відняти
          </button>
          <button
            type="button"
            onClick={() => setAction("add")}
            className={cn(
              "h-10 rounded-xl text-xs font-black uppercase tracking-wide flex items-center justify-center gap-1.5 transition-colors cursor-pointer",
              isAdd
                ? "bg-white dark:bg-zinc-800 text-emerald-600 shadow-sm"
                : "text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-300",
            )}
          >
            <Plus size={14} strokeWidth={3} /> Додати
          </button>
        </div>

        {/* Кількість */}
        <label className="block text-[10px] font-black uppercase tracking-widest text-zinc-400 mb-2 text-center">
          {isAdd ? "Скільки авто додати" : "Скільки авто відняти"}
        </label>
        <div className="flex items-center justify-center gap-3 mb-4">
          <button
            type="button"
            onClick={() => step(-1)}
            disabled={isPending}
            className="w-11 h-11 rounded-2xl border border-zinc-200 dark:border-white/10 flex items-center justify-center text-zinc-600 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-white/5 cursor-pointer disabled:opacity-40"
          >
            <Minus size={16} strokeWidth={3} />
          </button>
          <input
            type="number"
            min={1}
            max={isAdd ? undefined : maxCancel || 1}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") handleSubmit();
            }}
            autoFocus
            className="w-24 h-11 rounded-2xl border border-zinc-200 dark:border-white/10 bg-white dark:bg-zinc-800 text-center text-xl font-black text-zinc-900 dark:text-zinc-100 outline-none focus:ring-2 focus:ring-teal-500 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
          />
          <button
            type="button"
            onClick={() => step(1)}
            disabled={isPending}
            className="w-11 h-11 rounded-2xl border border-zinc-200 dark:border-white/10 flex items-center justify-center text-zinc-600 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-white/5 cursor-pointer disabled:opacity-40"
          >
            <Plus size={16} strokeWidth={3} />
          </button>
        </div>

        {/* Підсумок */}
        <div className="mb-2 rounded-2xl bg-zinc-50 dark:bg-white/5 border border-zinc-100 dark:border-white/10 p-3 text-xs space-y-1">
          <div className="flex justify-between gap-2">
            <span className="text-zinc-500">Зараз авто</span>
            <span className="font-bold text-zinc-800 dark:text-zinc-100">
              {current}
            </span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-zinc-500">Стане</span>
            <span
              className={cn(
                "font-black",
                error
                  ? "text-zinc-400"
                  : isAdd
                    ? "text-emerald-600 dark:text-emerald-400"
                    : "text-red-600 dark:text-red-400",
              )}
            >
              {error ? "—" : result}
            </span>
          </div>
        </div>

        {error && (
          <p className="text-[11px] font-semibold text-red-500 text-center mb-2">
            {error}
          </p>
        )}

        <div className="pt-3 space-y-3">
          <button
            type="button"
            onClick={handleSubmit}
            disabled={!canSubmit}
            className={cn(
              "w-full h-14 rounded-2xl font-black text-white transition-all flex items-center justify-center gap-3 active:scale-95",
              canSubmit
                ? isAdd
                  ? "bg-emerald-600 hover:bg-emerald-700"
                  : "bg-red-600 hover:bg-red-700"
                : "bg-zinc-200 dark:bg-zinc-800 text-zinc-400 cursor-not-allowed",
            )}
          >
            {isPending ? (
              <Loader2 className="w-6 h-6 animate-spin" />
            ) : isAdd ? (
              "Додати авто"
            ) : (
              "Відняти авто"
            )}
          </button>

          <button
            type="button"
            onClick={onClose}
            disabled={isPending}
            className="w-full py-2 text-[10px] font-black uppercase tracking-widest text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 transition-colors disabled:opacity-50"
          >
            Скасувати
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
};
