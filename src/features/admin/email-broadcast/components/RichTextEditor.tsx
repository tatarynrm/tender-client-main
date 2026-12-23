import React, { useRef, useEffect, useState, useCallback } from "react";
import {
  Bold,
  Italic,
  Underline,
  List,
  ListOrdered,
  Heading2,
  Heading3,
  Link,
  Eraser,
  AlignLeft,
  AlignCenter,
  AlignRight,
  ImagePlus,
  Minus,
  MousePointerClick,
  Trash2,
  Maximize2,
} from "lucide-react";

import { cn } from "@/shared/utils";

/** Результат реєстрації фото батьківським компонентом. */
export interface InlineImageRef {
  /** Ідентифікатор для cid: у листі */
  cid: string;
  /** URL для показу в редакторі (blob:) */
  url: string;
}

interface RichTextEditorProps {
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
  disabled?: boolean;
  /**
   * Реєструє фото (зберігає файл для відправки) і повертає cid + URL для
   * показу. null — фото відхилено (батько сам показує причину).
   */
  onImageAdd?: (file: File) => InlineImageRef | null;
}

type ImgSize = "25" | "50" | "75" | "100";
type ImgAlign = "left" | "center" | "right";

const IMG_SIZES: { id: ImgSize; label: string }[] = [
  { id: "25", label: "25%" },
  { id: "50", label: "50%" },
  { id: "75", label: "75%" },
  { id: "100", label: "На всю ширину" },
];

// Інлайн-стилі фото — поштові клієнти не читають <style>, тільки style="".
const imgStyle = (size: ImgSize, align: ImgAlign) => {
  const margin =
    align === "left" ? "0 auto 0 0" : align === "right" ? "0 0 0 auto" : "0 auto";
  return `display:block;width:${size}%;max-width:100%;height:auto;border:0;outline:none;text-decoration:none;margin:${margin};`;
};

// Таблична кнопка — так її однаково малюють Gmail, Outlook і Apple Mail.
const buttonHtml = (text: string, url: string) =>
  `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:16px auto;"><tr><td style="border-radius:10px;background-color:#4256D5;"><a href="${url}" target="_blank" style="display:inline-block;padding:12px 26px;font-family:Arial,sans-serif;font-size:15px;font-weight:bold;color:#ffffff;text-decoration:none;border-radius:10px;">${text}</a></td></tr></table><p><br></p>`;

const escapeHtml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// Позначка вибраного фото живе лише в редакторі — у value її не віддаємо.
const SELECTED_ATTR = "data-rte-selected";
const stripEditorMarks = (html: string) =>
  html.replace(new RegExp(`\\s${SELECTED_ATTR}="[^"]*"`, "g"), "");

const btn =
  "p-1.5 hover:bg-slate-200 dark:hover:bg-white/10 rounded text-slate-600 dark:text-slate-300 transition-colors disabled:opacity-40";

export default function RichTextEditor({
  value,
  onChange,
  placeholder = "Напишіть текст повідомлення...",
  disabled = false,
  onImageAdd,
}: RichTextEditorProps) {
  const editorRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const savedRange = useRef<Range | null>(null);
  const lastEmitted = useRef<string>("");
  const [selectedImg, setSelectedImg] = useState<HTMLImageElement | null>(null);
  const [, forceRender] = useState(0);

  // Синхронізуємо contenteditable з value лише тоді, коли value змінили ззовні
  // (а не нашим же onChange) — інакше збивається курсор і виділення фото.
  useEffect(() => {
    if (!editorRef.current) return;
    if (value !== lastEmitted.current) {
      editorRef.current.innerHTML = value || "";
      lastEmitted.current = value || "";
      setSelectedImg(null);
    }
  }, [value]);

  const emit = useCallback(() => {
    if (!editorRef.current) return;
    const html = stripEditorMarks(editorRef.current.innerHTML);
    lastEmitted.current = html;
    onChange(html);
  }, [onChange]);

  const saveSelection = () => {
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0 && editorRef.current?.contains(sel.anchorNode)) {
      savedRange.current = sel.getRangeAt(0).cloneRange();
    }
  };

  const restoreSelection = () => {
    const editor = editorRef.current;
    if (!editor) return;
    editor.focus();
    const sel = window.getSelection();
    if (!sel) return;
    sel.removeAllRanges();
    if (savedRange.current && editor.contains(savedRange.current.startContainer)) {
      sel.addRange(savedRange.current);
    } else {
      // Курсора немає — вставляємо в кінець
      const r = document.createRange();
      r.selectNodeContents(editor);
      r.collapse(false);
      sel.addRange(r);
    }
  };

  const execCmd = (command: string, val: string = "") => {
    if (disabled) return;
    document.execCommand(command, false, val);
    emit();
  };

  const insertHtml = (html: string) => {
    restoreSelection();
    document.execCommand("insertHTML", false, html);
    emit();
  };

  const addLink = () => {
    if (disabled) return;
    const url = prompt("Введіть URL посилання:");
    if (url) execCmd("createLink", url);
  };

  const addButton = () => {
    if (disabled) return;
    saveSelection();
    const text = prompt("Текст кнопки:", "Детальніше");
    if (!text) return;
    const url = prompt("Посилання кнопки (https://...):", "https://");
    if (!url || url === "https://") return;
    insertHtml(buttonHtml(escapeHtml(text), escapeHtml(url)));
  };

  const addDivider = () => {
    if (disabled) return;
    insertHtml(
      `<hr style="border:0;border-top:1px solid #e2e8f0;margin:20px 0;"><p><br></p>`,
    );
  };

  // ─── Фото ────────────────────────────────────────────────────────────────

  const insertImages = (files: File[]) => {
    if (!onImageAdd || disabled) return;
    const html = files
      .filter((f) => f.type.startsWith("image/"))
      .map((f) => onImageAdd(f))
      .filter((r): r is InlineImageRef => !!r)
      .map(
        (r) =>
          `<img src="${r.url}" data-cid="${r.cid}" data-size="100" data-align="center" alt="" style="${imgStyle("100", "center")}">`,
      )
      .join("");
    if (html) insertHtml(html + "<p><br></p>");
  };

  const onPickFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    insertImages(files);
  };

  const onPaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
    const files = Array.from(e.clipboardData.files || []).filter((f) =>
      f.type.startsWith("image/"),
    );
    if (files.length && onImageAdd) {
      e.preventDefault();
      saveSelection();
      insertImages(files);
    }
  };

  const onDrop = (e: React.DragEvent<HTMLDivElement>) => {
    const files = Array.from(e.dataTransfer.files || []).filter((f) =>
      f.type.startsWith("image/"),
    );
    if (files.length && onImageAdd) {
      e.preventDefault();
      // Ставимо курсор туди, куди кинули фото
      const doc = document as any;
      const range: Range | null = doc.caretRangeFromPoint
        ? doc.caretRangeFromPoint(e.clientX, e.clientY)
        : null;
      if (range) savedRange.current = range;
      insertImages(files);
    }
  };

  const selectImage = (img: HTMLImageElement | null) => {
    editorRef.current
      ?.querySelectorAll(`img[${SELECTED_ATTR}]`)
      .forEach((el) => el.removeAttribute(SELECTED_ATTR));
    if (img) img.setAttribute(SELECTED_ATTR, "1");
    setSelectedImg(img);
  };

  const onEditorClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    selectImage(target.tagName === "IMG" ? (target as HTMLImageElement) : null);
  };

  const updateImage = (patch: { size?: ImgSize; align?: ImgAlign }) => {
    if (!selectedImg) return;
    const size = (patch.size ?? selectedImg.dataset.size ?? "100") as ImgSize;
    const align = (patch.align ?? selectedImg.dataset.align ?? "center") as ImgAlign;
    selectedImg.dataset.size = size;
    selectedImg.dataset.align = align;
    selectedImg.setAttribute("style", imgStyle(size, align));
    emit();
    forceRender((n) => n + 1);
  };

  const removeImage = () => {
    if (!selectedImg) return;
    selectedImg.remove();
    setSelectedImg(null);
    emit();
  };

  const curSize = selectedImg?.dataset.size ?? "100";
  const curAlign = selectedImg?.dataset.align ?? "center";
  const isEmpty = !value || value === "<br>" || value === "<p><br></p>";

  return (
    <div className="border border-slate-200 dark:border-white/10 rounded-xl overflow-hidden bg-white dark:bg-slate-900 focus-within:ring-2 focus-within:ring-blue-500/20 focus-within:border-blue-500 transition-all flex flex-col min-h-[300px]">
      {/* Підсвітка вибраного фото лише в редакторі */}
      <style>{`.rte-area img{cursor:pointer;max-width:100%;} .rte-area img[${SELECTED_ATTR}]{outline:3px solid #3b82f6;outline-offset:2px;}`}</style>

      {/* Toolbar */}
      <div
        className="flex flex-wrap gap-1 p-2 bg-slate-50 dark:bg-white/5 border-b border-slate-200 dark:border-white/5"
        onMouseDown={saveSelection}
      >
        <button type="button" onClick={() => execCmd("bold")} disabled={disabled} className={btn} title="Жирний">
          <Bold className="w-4 h-4" />
        </button>
        <button type="button" onClick={() => execCmd("italic")} disabled={disabled} className={btn} title="Курсив">
          <Italic className="w-4 h-4" />
        </button>
        <button type="button" onClick={() => execCmd("underline")} disabled={disabled} className={btn} title="Підкреслений">
          <Underline className="w-4 h-4" />
        </button>

        <div className="w-[1px] bg-slate-200 dark:bg-white/10 mx-1" />

        <button type="button" onClick={() => execCmd("justifyLeft")} disabled={disabled} className={btn} title="По лівому краю">
          <AlignLeft className="w-4 h-4" />
        </button>
        <button type="button" onClick={() => execCmd("justifyCenter")} disabled={disabled} className={btn} title="По центру">
          <AlignCenter className="w-4 h-4" />
        </button>
        <button type="button" onClick={() => execCmd("justifyRight")} disabled={disabled} className={btn} title="По правому краю">
          <AlignRight className="w-4 h-4" />
        </button>

        <div className="w-[1px] bg-slate-200 dark:bg-white/10 mx-1" />

        <button type="button" onClick={() => execCmd("insertUnorderedList")} disabled={disabled} className={btn} title="Маркований список">
          <List className="w-4 h-4" />
        </button>
        <button type="button" onClick={() => execCmd("insertOrderedList")} disabled={disabled} className={btn} title="Нумерований список">
          <ListOrdered className="w-4 h-4" />
        </button>

        <div className="w-[1px] bg-slate-200 dark:bg-white/10 mx-1" />

        <button type="button" onClick={() => execCmd("formatBlock", "h2")} disabled={disabled} className={cn(btn, "min-w-[28px]")} title="Заголовок 2">
          <Heading2 className="w-4 h-4" />
        </button>
        <button type="button" onClick={() => execCmd("formatBlock", "h3")} disabled={disabled} className={cn(btn, "min-w-[28px]")} title="Заголовок 3">
          <Heading3 className="w-4 h-4" />
        </button>
        <button type="button" onClick={() => execCmd("formatBlock", "p")} disabled={disabled} className={cn(btn, "font-bold text-xs min-w-[28px]")} title="Звичайний текст">
          P
        </button>

        <div className="w-[1px] bg-slate-200 dark:bg-white/10 mx-1" />

        {onImageAdd && (
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={disabled}
            className={cn(btn, "flex items-center gap-1 text-xs font-bold px-2 text-blue-600 dark:text-blue-400")}
            title="Вставити фото (також можна вставити з буфера або перетягнути)"
          >
            <ImagePlus className="w-4 h-4" /> Фото
          </button>
        )}
        <button type="button" onClick={addButton} disabled={disabled} className={cn(btn, "flex items-center gap-1 text-xs font-bold px-2")} title="Вставити кнопку-посилання">
          <MousePointerClick className="w-4 h-4" /> Кнопка
        </button>
        <button type="button" onClick={addDivider} disabled={disabled} className={btn} title="Роздільна лінія">
          <Minus className="w-4 h-4" />
        </button>
        <button type="button" onClick={addLink} disabled={disabled} className={btn} title="Додати посилання">
          <Link className="w-4 h-4" />
        </button>
        <button type="button" onClick={() => execCmd("removeFormat")} disabled={disabled} className={btn} title="Очистити форматування">
          <Eraser className="w-4 h-4" />
        </button>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/png,image/jpeg,image/gif,image/webp"
          multiple
          className="hidden"
          onChange={onPickFiles}
        />
      </div>

      {/* Панель вибраного фото */}
      {selectedImg && (
        <div className="flex flex-wrap items-center gap-1.5 px-2 py-1.5 bg-blue-50 dark:bg-blue-500/10 border-b border-blue-100 dark:border-blue-500/20 text-xs">
          <span className="font-bold text-blue-700 dark:text-blue-300 mr-1 flex items-center gap-1">
            <Maximize2 className="w-3.5 h-3.5" /> Розмір фото:
          </span>
          {IMG_SIZES.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => updateImage({ size: s.id })}
              className={cn(
                "px-2 py-1 rounded-md font-bold transition-colors",
                curSize === s.id
                  ? "bg-blue-600 text-white"
                  : "bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-blue-100 dark:hover:bg-white/10",
              )}
            >
              {s.label}
            </button>
          ))}

          <div className="w-[1px] h-5 bg-blue-200 dark:bg-white/10 mx-1" />

          {(
            [
              { id: "left", icon: AlignLeft, title: "Ліворуч" },
              { id: "center", icon: AlignCenter, title: "По центру" },
              { id: "right", icon: AlignRight, title: "Праворуч" },
            ] as const
          ).map(({ id, icon: Icon, title }) => (
            <button
              key={id}
              type="button"
              onClick={() => updateImage({ align: id })}
              disabled={curSize === "100"}
              title={curSize === "100" ? "Фото на всю ширину — вирівнювання не потрібне" : title}
              className={cn(
                "p-1 rounded-md transition-colors disabled:opacity-30",
                curAlign === id && curSize !== "100"
                  ? "bg-blue-600 text-white"
                  : "bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-blue-100 dark:hover:bg-white/10",
              )}
            >
              <Icon className="w-3.5 h-3.5" />
            </button>
          ))}

          <button
            type="button"
            onClick={removeImage}
            className="ml-auto flex items-center gap-1 px-2 py-1 rounded-md font-bold text-rose-600 hover:bg-rose-100 dark:hover:bg-rose-500/10"
          >
            <Trash2 className="w-3.5 h-3.5" /> Видалити фото
          </button>
        </div>
      )}

      {/* Editor Content Area */}
      <div className="relative flex-grow flex">
        {isEmpty && (
          <div className="absolute top-4 left-4 text-sm text-slate-400 pointer-events-none">
            {placeholder}
            {onImageAdd && " Фото можна вставити кнопкою «Фото», з буфера (Ctrl+V) або перетягнути."}
          </div>
        )}
        <div
          ref={editorRef}
          contentEditable={!disabled}
          onInput={() => {
            // Фото видалили з клавіатури — ховаємо його панель
            if (selectedImg && !editorRef.current?.contains(selectedImg)) {
              setSelectedImg(null);
            }
            emit();
          }}
          onClick={onEditorClick}
          onKeyUp={saveSelection}
          onMouseUp={saveSelection}
          onPaste={onPaste}
          onDrop={onDrop}
          className="rte-area flex-grow p-4 min-h-[250px] outline-none text-slate-800 dark:text-slate-100 text-sm leading-relaxed overflow-y-auto prose dark:prose-invert max-w-none focus:ring-0"
          style={{ minHeight: "250px" }}
        />
      </div>
    </div>
  );
}
