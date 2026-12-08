type ModifierKind = "GUI" | "ALT" | "CTRL" | "SHIFT";

type Platform = "mac" | "windows" | "other";

function getPlatform(): Platform {
  if (typeof navigator === "undefined") return "other";

  const navigatorWithUaData = navigator as Navigator & {
    userAgentData?: { platform?: string };
  };
  const platform = (navigatorWithUaData.userAgentData?.platform || navigator.platform).toLowerCase();
  if (/mac|iphone|ipad|ipod/.test(platform)) return "mac";
  if (platform.includes("win")) return "windows";
  return "other";
}

function WindowsLogo(props: { side: string }) {
  return (
    <span
      className="platform-modifier-logo"
      role="img"
      aria-label={`${props.side} Windows key`}
      title={`${props.side} Windows key`}
    >
      <svg viewBox="0 0 16 16" aria-hidden="true" focusable="false">
        <path d="M1 2.2 7.2 1.3v6H1V2.2Zm7.2-1L15 0v7.3H8.2v-6Zm-7.2 7H7.2v6L1 13.3V8.2Zm7.2 0H15v7.3l-6.8-1v-6.3Z" />
      </svg>
    </span>
  );
}

export function PlatformModifierLegend(props: { label: string }) {
  const match = /^([LR])(GUI|ALT|CTRL?|CTL|SHIFT?|SFT)$/i.exec(props.label);
  if (!match) return <>{props.label}</>;

  const side = match[1].toUpperCase() === "L" ? "Left" : "Right";
  const kind = match[2].toUpperCase();
  const platform = getPlatform();

  if (kind === "GUI" && platform === "windows") {
    return <WindowsLogo side={side} />;
  }

  if (platform === "mac") {
    const kindAliases: Record<string, ModifierKind> = {
      GUI: "GUI",
      ALT: "ALT",
      CTRL: "CTRL",
      CTL: "CTRL",
      SHIFT: "SHIFT",
      SFT: "SHIFT",
    };
    const modifierKind = kindAliases[kind];
    const symbolByKind: Record<ModifierKind, string> = {
      GUI: "⌘",
      ALT: "⌥",
      CTRL: "⌃",
      SHIFT: "⇧",
    };
    const nameByKind: Record<ModifierKind, string> = {
      GUI: "Command",
      ALT: "Option",
      CTRL: "Control",
      SHIFT: "Shift",
    };
    if (modifierKind) {
      const accessibleName = `${side} ${nameByKind[modifierKind]}`;
      return (
        <span className="platform-modifier-symbol" role="img" aria-label={accessibleName} title={accessibleName}>
          {symbolByKind[modifierKind]}
        </span>
      );
    }
  }

  return <>{props.label}</>;
}