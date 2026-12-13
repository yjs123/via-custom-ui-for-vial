import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import ArrowOutwardIcon from "@mui/icons-material/ArrowOutward";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import KeyboardAltOutlinedIcon from "@mui/icons-material/KeyboardAltOutlined";
import LanguageIcon from "@mui/icons-material/Language";
import UsbIcon from "@mui/icons-material/Usb";
import { useState } from "react";
import { quantumTranslations, type UiLanguage } from "../locales/translations";
import { UniversalKeyboardTester } from "./UniversalKeyboardTester";
import "../css/welcome.css";

type Props = {
  language: UiLanguage;
  keymapLanguage: string;
  onLanguageChange: (language: string) => void;
  connected: boolean;
  loading: boolean;
  devices: Array<{ index: number; name: string; connection: "usb" | "ble" }>;
  onConnect: () => void;
  onSelectDevice: (index: number) => void;
};

export function WelcomeScreen(props: Props) {
  const [view, setView] = useState<"home" | "tester" | "about">("home");
  const chinese = props.language === "zh";
  const languageNames = quantumTranslations[props.language].languageNames;

  return (
    <main className="welcome-screen">
      <header className="welcome-header">
        <button className="welcome-wordmark" type="button" onClick={() => setView("home")} aria-label="CMKB Home">
          <span className="wordmark-symbol">C</span><span>CMKB</span>
        </button>
        <nav className="welcome-actions" aria-label={chinese ? "工具" : "Tools"}>
          <button type="button" className={`welcome-icon ${view === "tester" ? "is-active" : ""}`} onClick={() => setView("tester")} title={chinese ? "按键测试" : "Keyboard tester"} aria-label={chinese ? "按键测试" : "Keyboard tester"}><KeyboardAltOutlinedIcon /></button>
          <button type="button" className={`welcome-icon ${view === "about" ? "is-active" : ""}`} onClick={() => setView("about")} title={chinese ? "关于" : "About"} aria-label={chinese ? "关于" : "About"}><InfoOutlinedIcon /></button>
          <label className="welcome-language"><LanguageIcon /><span className="sr-only">Language</span><select value={props.keymapLanguage} onChange={(event) => props.onLanguageChange(event.target.value)} aria-label={chinese ? "语言" : "Language"}>{["US", "zh", "de", "ja", "it", "es"].map((language) => <option key={language} value={language}>{languageNames[language] ?? language}</option>)}</select></label>
        </nav>
      </header>

      {view === "home" ? <div className="welcome-main">
        <div className="welcome-intro">
          <p className="cover-eyebrow">VIAL KEYBOARD CONFIGURATOR</p>
          <h1>CMKB<span>.</span></h1>
          <p className="welcome-subtitle">{chinese ? "你的键盘，按你的方式。" : "Your keyboard, your way."}</p>
        </div>
        <div className="welcome-line" aria-hidden="true"><span /></div>
        <div className="welcome-connect-area">
          <button className="welcome-connect" type="button" disabled={props.loading} onClick={props.onConnect}>
            <span className="connect-icon"><UsbIcon /></span>
            <span className="connect-copy"><strong>{props.loading ? (chinese ? "连接中..." : "Connecting...") : props.connected ? (chinese ? "进入键盘配置" : "Open keyboard") : (chinese ? "连接 Vial 键盘" : "Connect Vial keyboard")}</strong><small>VIAL DEVICE</small></span>
            <span className="connect-arrow"><ArrowOutwardIcon /></span>
          </button>
          {!props.connected && props.devices.length > 1 && <label className="welcome-device-list"><span>{chinese ? "选择设备" : "Select a device"}</span><select defaultValue="" onChange={(event) => { if (event.target.value !== "") props.onSelectDevice(Number(event.target.value)); }}><option value="" disabled>{chinese ? "选择键盘" : "Choose keyboard"}</option>{props.devices.map((device) => <option value={device.index} key={device.index}>{device.name} ({device.connection.toUpperCase()})</option>)}</select></label>}
        </div>
      </div> : <div className="welcome-content">
        <button type="button" className="welcome-back" onClick={() => setView("home")}><ArrowBackIcon />{chinese ? "返回" : "Back"}</button>
        {view === "tester" ? <UniversalKeyboardTester language={props.language} /> : <section className="welcome-about"><p className="cover-eyebrow">ABOUT</p><h2>{chinese ? "关于 CMKB" : "About CMKB"}</h2><p>{chinese ? "CMKB 是一个用于配置 Vial 键盘的工具，支持 VIA 自定义菜单。" : "CMKB is a tool for configuring Vial keyboards with support for VIA custom menus."}</p><p>{chinese ? "更多内容将在稍后补充。" : "More information will be added later."}</p></section>}
      </div>}
      <footer className="welcome-footer"><span>CMKB</span><span>VIAL KEYBOARD CONFIGURATOR</span></footer>
    </main>
  );
}