export type MacroLoopMode = "none" | "hold" | "toggle" | "count";

export type MacroLoopSettings = {
  mode: MacroLoopMode;
  count: number;
};

export const DEFAULT_MACRO_LOOP_SETTINGS: MacroLoopSettings = {
  mode: "none",
  count: 1,
};

const LOOP_CONFIG_PREFIX = [1, 8] as const;
const LOOP_MODE_TO_BYTE: Record<MacroLoopMode, number> = {
  none: 0,
  hold: 1,
  toggle: 2,
  count: 3,
};
const LOOP_BYTE_TO_MODE: Record<number, MacroLoopMode> = {
  0: "none",
  1: "hold",
  2: "toggle",
  3: "count",
};

export function decodeMacroLoopSettings(buffer: number[]): {
  actions: number[];
  settings: MacroLoopSettings;
} {
  if (
    buffer[0] === LOOP_CONFIG_PREFIX[0] &&
    buffer[1] === LOOP_CONFIG_PREFIX[1] &&
    buffer.length >= 4 &&
    LOOP_BYTE_TO_MODE[buffer[2]] !== undefined
  ) {
    return {
      actions: buffer.slice(4),
      settings: {
        mode: LOOP_BYTE_TO_MODE[buffer[2]],
        count: Math.max(1, buffer[3]),
      },
    };
  }
  return { actions: buffer, settings: { ...DEFAULT_MACRO_LOOP_SETTINGS } };
}

export function encodeMacroLoopSettings(
  buffer: number[],
  settings: MacroLoopSettings,
): number[] {
  const actions = decodeMacroLoopSettings(buffer).actions;
  if (settings.mode === "none") return actions;
  const count = Math.min(255, Math.max(1, Math.round(settings.count)));
  return [...LOOP_CONFIG_PREFIX, LOOP_MODE_TO_BYTE[settings.mode], count, ...actions];
}

function macroNamesKey(uid: bigint | string): string {
  return `cmkb.vial.macro-names.${String(uid)}`;
}

export function loadMacroNames(uid: bigint | string, count: number): string[] {
  const names = Array.from({ length: count }, () => "");
  if (typeof localStorage === "undefined") return names;
  try {
    const stored = JSON.parse(localStorage.getItem(macroNamesKey(uid)) ?? "[]");
    if (Array.isArray(stored)) {
      stored.slice(0, count).forEach((name, index) => {
        if (typeof name === "string") names[index] = name;
      });
    }
  } catch {
    return names;
  }
  return names;
}

export function saveMacroNames(uid: bigint | string, names: string[]): void {
  if (typeof localStorage === "undefined") return;
  localStorage.setItem(macroNamesKey(uid), JSON.stringify(names));
  window.dispatchEvent(new CustomEvent("cmkb-macro-options-updated", { detail: String(uid) }));
}