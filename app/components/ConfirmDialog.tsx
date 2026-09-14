"use client";

import { useEffect, useRef } from "react";

export interface ConfirmRequest {
  /** 見出し（取り消せない操作であることが分かる短い一文）。 */
  title: string;
  /** 何が起きるかの補足。 */
  body: string;
  /** 実行側のボタン文言。 */
  confirmLabel: string;
  onConfirm: () => void;
}

interface ConfirmDialogProps {
  request: ConfirmRequest | null;
  onClose: () => void;
}

const TITLE_ID = "confirm-title";
const BODY_ID = "confirm-body";

/**
 * 取り消せない操作の確認。ブラウザ既定の confirm() ではなく調書の意匠で出す。
 *
 * 素の <dialog> の showModal() を使うのは見た目のためだけではなく、フォーカスの
 * 閉じ込め・Esc での取り消し・背後の不活性化をブラウザ実装に任せるため
 * （自前のモーダルで一番壊しやすい部分を作らずに済む）。
 *
 * 閉じ方は close() に一本化してある。理由はフォーカスで、showModal() 中は
 * ダイアログの外が inert になり focus() を受け付けない。先に React の状態を
 * 落として中身を unmount すると、フォーカスが body に落ちたあとで close() が
 * 走り、ブラウザによる復帰（呼び出し元のボタンへ戻す）が効かなくなる。
 * そこで「close() → 実行 → 状態クリア」の順を守る。
 */
export default function ConfirmDialog({
  request,
  onClose,
}: ConfirmDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    // 開けるのは effect の仕事。閉じるのはボタン／Esc 経由の close() に任せる。
    if (request && !el.open) el.showModal();
  }, [request]);

  const close = () => ref.current?.close();

  return (
    <dialog
      ref={ref}
      className="confirm"
      aria-labelledby={TITLE_ID}
      aria-describedby={BODY_ID}
      // 実行・取消・Esc のどの経路でも、閉じ切ってから状態を落とす。
      onClose={onClose}
    >
      {request ? (
        <div className="confirm__frame">
          <p className="confirm__plate" aria-hidden="true">
            確認
          </p>
          <h2 id={TITLE_ID} className="confirm__title">
            {request.title}
          </h2>
          <p id={BODY_ID} className="confirm__body">
            {request.body}
          </p>
          {/* 「やめる」を先に置く＝showModal() の既定の初期フォーカスが安全側に来る。 */}
          <div className="confirm__acts">
            <button
              type="button"
              className="confirm__btn"
              onClick={close}
            >
              やめる
            </button>
            <button
              type="button"
              className="confirm__btn confirm__btn--go"
              onClick={() => {
                const action = request.onConfirm;
                // 先に閉じる＝フォーカスが呼び出し元へ戻り、外側の inert も解ける。
                close();
                action();
              }}
            >
              {request.confirmLabel}
            </button>
          </div>
        </div>
      ) : null}
    </dialog>
  );
}
