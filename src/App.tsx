import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  Grid,
} from "@mui/material";
import { match, P } from "ts-pattern";
import { useEffect, useState } from "react";
import { AppToolbar, KeymapStyle } from "./components/AppToolbar";
import { WelcomeScreen } from "./components/WelcomeScreen";
import { quantumTranslations } from "./locales/translations";
import { UiLanguageContext } from "./locales/UiLanguageContext";
import { QuantumSettingsEditor } from "./components/QuantumSettingsEditor";
import { ViaMenuItem } from "./components/ViaMenuItem";
import { isSlaveDeviceType } from "./services/vialKeyboad";
import { isTauri, useAppController, via } from "./useAppController";

function App() {
  const [keymapStyle, setKeymapStyle] = useState<KeymapStyle>("classic");
  const [lightTheme, setLightTheme] = useState(true);
  const [showWelcome, setShowWelcome] = useState(true);

  useEffect(() => {
    document.body.classList.toggle("theme-light", lightTheme);
    return () => document.body.classList.remove("theme-light");
  }, [lightTheme]);

  const {
    vialJson,
    dynamicEntryCount,
    customMenus,
    activeMenu,
    customValues,
    setCustomValues,
    connected,
    loadedDeviceIndex,
    loading,
    setLoading,
    customEraseDialogOpen,
    clearBondsDialogOpen,
    quantumEraseDialogOpen,
    setQuantumEraseDialogOpen,
    vialFileInputRef,
    deviceList,
    setDeviceList,
    deviceIndex,
    setDeviceIndex,
    keymapLanguage,
    setKeymapLanguage,
    uiLanguage,
    setUiLanguage,
    batteryLevel,
    setBatteryLevel,
    batteryLevels,
    setBatteryLevels,
    currentLayer,
    setCurrentLayer,
    shortcutHelpAnchor,
    setShortcutHelpAnchor,
    shortcutHelp,
    updateDeviceList,
    openKeyboard,
    onVialSaveClick,
    onVialUploadJsonClick,
    onDfuClick,
    onResetClick,
    onClearBondsClick,
    onClearBondsDialogClose,
    onClearBondsDialogOkClick,
    onVialJsonUploaded,
    onQuantumSaveClick,
    onCustomSaveClick,
    onCustomEraseClick,
    onDialogClose,
    onDialogOkClick,
    handleFileChange,
    setQuantumValues,
    setActiveMenu,
  } = useAppController();

  const isSlaveDevice = isSlaveDeviceType(vialJson?.deviceType);

  const changeLanguage = (selectedLanguage: string) => {
    setKeymapLanguage(selectedLanguage);
    setUiLanguage(
      selectedLanguage === "zh" || selectedLanguage === "ja" || selectedLanguage === "it" ||
      selectedLanguage === "es" || selectedLanguage === "de" ? selectedLanguage : "en",
    );
  };

  const discoverKeyboards = async () => {
    try {
      let devices = await updateDeviceList();
      if (!isTauri && navigator.hid && devices.length === 0) {
        const selectedDevices = await navigator.hid.requestDevice({
          filters: [{ usagePage: 0xff60, usage: 0x61 }],
        });
        if (selectedDevices.length === 0) return;
        devices = await updateDeviceList();
      }
      setDeviceList(devices);
      if (devices.length === 1) {
        setDeviceIndex(devices[0].index);
        if (await openKeyboard(devices[0].index)) setShowWelcome(false);
      }
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError")) {
        console.error("Failed to discover keyboards:", error);
      }
    }
  };

  return (
    <UiLanguageContext.Provider value={uiLanguage}>
    <>
      {showWelcome ? (
        <WelcomeScreen
          language={uiLanguage}
          keymapLanguage={keymapLanguage}
          onLanguageChange={changeLanguage}
          connected={connected}
          loading={loading}
          devices={deviceList}
          onConnect={() => {
            if (connected) setShowWelcome(false);
            else void discoverKeyboards();
          }}
          onSelectDevice={async (index) => {
            setDeviceIndex(index);
            if (await openKeyboard(index)) setShowWelcome(false);
          }}
        />
      ) : (
      <Grid
        container
        spacing={2}
        id="menu"
        className={`app-shell keymap-style-${keymapStyle} ${lightTheme ? "theme-light" : ""}`}
        sx={{ pl: 1 }}
        style={{ position: "relative", minWidth: "100vw" }}
      >
        <Grid item xs={12} md={12} className="app-main-panel" sx={{ pl: 0 }}>
          <AppToolbar
            onWelcome={() => setShowWelcome(true)}
            keymapStyle={keymapStyle}
            onKeymapStyleChange={setKeymapStyle}
            lightTheme={lightTheme}
            onThemeToggle={() => setLightTheme((isLight) => !isLight)}
            deviceIndex={deviceIndex}
            deviceList={deviceList}
            onDeviceChange={(index) => {
              if (index === undefined) return;
              setDeviceIndex(index);
              window.dispatchEvent(new CustomEvent("vial-clear-focused-key"));
              if (connected && loadedDeviceIndex === index) {
                window.dispatchEvent(new Event("vial-reload-keymap"));
              } else {
                void openKeyboard(index);
              }
            }}
            onDeviceSelectorOpen={async () => {
              const devices = await updateDeviceList();
              setDeviceList(devices);
            }}
            loading={loading}
            connected={connected}
            loadedDeviceIndex={loadedDeviceIndex}
            currentLayer={currentLayer}
            onReconnectKeyboard={() => {
              if (loadedDeviceIndex !== undefined) void openKeyboard(loadedDeviceIndex);
            }}
            onRefreshLayer={() => {
              void via
                .GetCurrentLayer()
                .then((layer) => {
                  if (layer !== null) setCurrentLayer(layer);
                })
                .catch((error) => {
                  console.warn("Could not read current layer", error);
                });
            }}
            shortcutHelpAnchor={shortcutHelpAnchor}
            onShortcutHelpOpen={(event) => {
              window.dispatchEvent(new Event("vial-shortcut-help-request"));
              setShortcutHelpAnchor(event.currentTarget);
            }}
            onShortcutHelpClose={() => setShortcutHelpAnchor(null)}
            shortcutHelp={shortcutHelp}
            onDfu={onDfuClick}
            onReset={onResetClick}
            onClearBonds={onClearBondsClick}
            batteryLevel={batteryLevel}
            batteryLevels={batteryLevels}
            onRefreshBattery={() => {
              void via
                .GetBatteryLevel()
                .then((level) => {
                  if (Array.isArray(level)) {
                    setBatteryLevels(level);
                    setBatteryLevel(level[0]);
                  } else if (level !== null) {
                    setBatteryLevels(null);
                    setBatteryLevel(level);
                  } else {
                    setBatteryLevels(null);
                    setBatteryLevel(null);
                  }
                })
                .catch((error) => {
                  console.warn("Could not read Bluetooth battery level", error);
                });
            }}
            language={uiLanguage}
            connectedSettingsVisible={connected}
            onDownloadSettings={onVialSaveClick}
            onUploadSettings={onVialUploadJsonClick}
            vialFileInputRef={vialFileInputRef}
            onFileChange={(event) => handleFileChange(event, onVialJsonUploaded)}
            deviceType={vialJson?.deviceType}
          />
          {!isSlaveDevice && (
            <>
              {match(activeMenu)
                .with(undefined, () => <></>)
                .with({ menuType: "customMenu" }, (menu) => (
                  <ViaMenuItem
                    {...menu.menu}
                    customValues={customValues}
                    onChange={async (id, value) => {
                      setCustomValues({ ...customValues, [id[0]]: value });
                      await via.SetCustomValue(id.slice(1) as number[], value);
                    }}
                  ></ViaMenuItem>
                ))
                .with({ menuType: "quantum" }, () => (
                  <QuantumSettingsEditor
                    via={via}
                    language={uiLanguage}
                    onLanguageChange={setUiLanguage}
                    macroCount={dynamicEntryCount.macro}
                    customKeycodes={vialJson?.customKeycodes}
                    keymap={vialJson}
                    dynamicEntryCount={dynamicEntryCount}
                    keymapLanguage={keymapLanguage}
                    onSave={onQuantumSaveClick}
                    onErase={() => setQuantumEraseDialogOpen(true)}
                    customMenus={customMenus}
                    onCustomSave={onCustomSaveClick}
                    onCustomErase={onCustomEraseClick}
                    onChange={setQuantumValues}
                  />
                ))
                .with(P._, () => <></>)
                .exhaustive()}
              {vialJson === undefined && <p></p>}
            </>
          )}
        </Grid>
      </Grid>
      )}
      <Dialog open={customEraseDialogOpen} onClose={onDialogClose}>
        <DialogContent>{quantumTranslations[uiLanguage].dialog.eraseCustom}</DialogContent>
        <DialogActions>
          <Button color="error" onClick={onDialogClose}>
            {quantumTranslations[uiLanguage].common.cancel}
          </Button>
          <Button color="primary" onClick={onDialogOkClick}>
            {quantumTranslations[uiLanguage].common.ok}
          </Button>
        </DialogActions>
      </Dialog>
      <Dialog
        open={quantumEraseDialogOpen}
        onClose={() => setQuantumEraseDialogOpen(false)}
      >
        <DialogContent>{quantumTranslations[uiLanguage].dialog.eraseQuantum}</DialogContent>
        <DialogActions>
          <Button color="error" onClick={() => setQuantumEraseDialogOpen(false)}>
            {quantumTranslations[uiLanguage].common.cancel}
          </Button>
          <Button
            color="primary"
            onClick={async () => {
              setQuantumEraseDialogOpen(false);
              setLoading(true);
              try {
                await via.EraseQuantumSettingsValue();
              } finally {
                setLoading(false);
              }
              setActiveMenu(undefined);
            }}
          >
            OK
          </Button>
        </DialogActions>
      </Dialog>
      <Dialog open={clearBondsDialogOpen} onClose={onClearBondsDialogClose}>
        <DialogContent>{quantumTranslations[uiLanguage].dialog.clearBonds}</DialogContent>
        <DialogActions>
          <Button color="error" onClick={onClearBondsDialogClose}>
            {quantumTranslations[uiLanguage].common.cancel}
          </Button>
          <Button color="primary" onClick={onClearBondsDialogOkClick}>
            {quantumTranslations[uiLanguage].common.ok}
          </Button>
        </DialogActions>
      </Dialog>
    </>
    </UiLanguageContext.Provider>
  );
}

export default App;
