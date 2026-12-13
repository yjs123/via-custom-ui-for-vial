import { useEffect, useState } from "react";

const rows = [
  ["Escape", "F1", "F2", "F3", "F4", "F5", "F6", "F7", "F8", "F9", "F10", "F11", "F12", "PrintScreen", "ScrollLock", "Pause"],
  ["Backquote", "Digit1", "Digit2", "Digit3", "Digit4", "Digit5", "Digit6", "Digit7", "Digit8", "Digit9", "Digit0", "Minus", "Equal", "Backspace", "Insert", "Home", "PageUp"],
  ["Tab", "KeyQ", "KeyW", "KeyE", "KeyR", "KeyT", "KeyY", "KeyU", "KeyI", "KeyO", "KeyP", "BracketLeft", "BracketRight", "Backslash", "Delete", "End", "PageDown"],
  ["CapsLock", "KeyA", "KeyS", "KeyD", "KeyF", "KeyG", "KeyH", "KeyJ", "KeyK", "KeyL", "Semicolon", "Quote", "Enter"],
  ["ShiftLeft", "KeyZ", "KeyX", "KeyC", "KeyV", "KeyB", "KeyN", "KeyM", "Comma", "Period", "Slash", "ShiftRight", "ArrowUp"],
  ["ControlLeft", "MetaLeft", "AltLeft", "Space", "AltRight", "MetaRight", "ContextMenu", "ControlRight", "ArrowLeft", "ArrowDown", "ArrowRight"],
  ["NumLock", "NumpadDivide", "NumpadMultiply", "NumpadSubtract", "Numpad7", "Numpad8", "Numpad9", "NumpadAdd", "Numpad4", "Numpad5", "Numpad6", "Numpad1", "Numpad2", "Numpad3", "Numpad0", "NumpadDecimal", "NumpadEnter"],
];

const labels: Record<string, string> = {
  Escape: "Esc", Backquote: "`", Minus: "−", Equal: "=", Backspace: "Backspace",
  BracketLeft: "[", BracketRight: "]", Backslash: "\\", Semicolon: ";", Quote: "'",
  Comma: ",", Period: ".", Slash: "/", CapsLock: "Caps Lock", ShiftLeft: "Shift",
  ShiftRight: "Shift", ControlLeft: "Ctrl", ControlRight: "Ctrl", AltLeft: "Alt",
  AltRight: "Alt", MetaLeft: "Win", MetaRight: "Win", ContextMenu: "Menu", Space: "Space",
  ArrowUp: "↑", ArrowDown: "↓", ArrowLeft: "←", ArrowRight: "→", PageUp: "PgUp",
  PageDown: "PgDn", PrintScreen: "PrtSc", ScrollLock: "ScrLk",
  NumLock: "Num", NumpadDivide: "/", NumpadMultiply: "*", NumpadSubtract: "−",
  NumpadAdd: "+", NumpadDecimal: ".", NumpadEnter: "Enter",
};

export function UniversalKeyboardTester({ language }: { language: string }) {
  const [pressed, setPressed] = useState<Set<string>>(new Set());
  const [tested, setTested] = useState<Set<string>>(new Set());
  const [lastKey, setLastKey] = useState("");
  const chinese = language === "zh";

  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLSelectElement) return;
      if (!event.code) return;
      event.preventDefault();
      setPressed((current) => new Set(current).add(event.code));
      setTested((current) => new Set(current).add(event.code));
      setLastKey(event.code);
    };
    const up = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLSelectElement) return;
      event.preventDefault();
      setPressed((current) => {
        const next = new Set(current);
        next.delete(event.code);
        return next;
      });
    };
    const clearPressed = () => setPressed(new Set());
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", clearPressed);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", clearPressed);
    };
  }, []);

  return (
    <section className="universal-tester" aria-label={chinese ? "按键测试器" : "Keyboard tester"}>
      <div className="tester-heading">
        <div><p className="cover-eyebrow">KEYBOARD TESTER</p><h2>{chinese ? "按键测试" : "Keyboard tester"}</h2></div>
        <button type="button" className="tester-reset" onClick={() => { setTested(new Set()); setLastKey(""); }}>
          {chinese ? "清除记录" : "Clear"}
        </button>
      </div>
      <p className="tester-description">{chinese ? "按下键盘上的任意按键，查看触发状态。" : "Press any key to see it respond."}</p>
      <div className="tester-board" aria-label={chinese ? "键盘按键状态" : "Keyboard key states"}>
        {rows.map((row) => <div className="tester-row" key={row[0]}>
          {row.map((code) => <div key={code} className={`tester-key ${pressed.has(code) ? "is-pressed" : tested.has(code) ? "is-tested" : ""} ${code === "Space" ? "is-space" : /^(Backspace|Tab|CapsLock|Enter|Shift|Control)/.test(code) ? "is-wide" : ""}`}>
            {labels[code] ?? code.replace(/^Key|^Digit|^Numpad/, "")}
          </div>)}
        </div>)}
      </div>
      <div className="tester-status" aria-live="polite">
        <span>{chinese ? "当前按下" : "Pressed"} <strong>{pressed.size}</strong></span>
        <span>{chinese ? "已测试" : "Tested"} <strong>{tested.size}</strong></span>
        <span>{chinese ? "最近按键" : "Last key"} <strong>{lastKey || "—"}</strong></span>
      </div>
    </section>
  );
}