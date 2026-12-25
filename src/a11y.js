import { useEffect, useRef } from 'react';

/**
 * 弹窗无障碍：绑定到弹窗根节点，自动完成
 * - 打开时聚焦首个可交互元素（或带 [data-autofocus] 的元素）
 * - Tab / Shift+Tab 在弹窗内循环，避免焦点跑到背景页面
 * - Esc 关闭
 * - 关闭后把焦点还给触发元素
 * 用法：const ref = useDialogA11y(onClose); <div ref={ref} role="dialog" aria-modal="true" tabIndex={-1}>
 */
export function useDialogA11y(onClose) {
  const ref = useRef(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    const node = ref.current;
    if (!node) return undefined;
    const previous = document.activeElement;
    const selector = 'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';
    const focusables = () => Array.from(node.querySelectorAll(selector)).filter(el => {
      if (el.hasAttribute('disabled') || el.getAttribute('aria-hidden') === 'true') return false;
      const style = window.getComputedStyle(el);
      return style.visibility !== 'hidden' && style.display !== 'none';
    });

    const onKeyDown = event => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        closeRef.current?.();
        return;
      }
      if (event.key !== 'Tab') return;
      const list = focusables();
      if (!list.length) { event.preventDefault(); node.focus(); return; }
      const first = list[0];
      const last = list[list.length - 1];
      const active = document.activeElement;
      if (event.shiftKey) {
        if (active === first || !node.contains(active)) { event.preventDefault(); last.focus(); }
      } else if (active === last || !node.contains(active)) {
        event.preventDefault(); first.focus();
      }
    };

    document.addEventListener('keydown', onKeyDown, true);
    const timer = setTimeout(() => {
      // React 的 autoFocus 已把焦点放进弹窗内部时不要抢焦点（如弹窗第一个输入框）。
      if (node.contains(document.activeElement) && document.activeElement !== node) return;
      const target = node.querySelector('[data-autofocus]') || focusables()[0] || node;
      target?.focus?.({ preventScroll: true });
    }, 30);

    return () => {
      clearTimeout(timer);
      document.removeEventListener('keydown', onKeyDown, true);
      if (previous && typeof previous.focus === 'function') previous.focus({ preventScroll: true });
    };
  }, []);

  return ref;
}

/** 给外观上像按钮的图标元素补齐可读名称（读屏/键盘）。 */
export const iconLabel = (label, extra = {}) => ({ 'aria-label': label, ...extra });
