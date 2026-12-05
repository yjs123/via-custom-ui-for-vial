import { Box, Button, IconButton, Menu, MenuItem, Popover, Stack, Tab, Tabs, TextField } from "@mui/material";
import { ChevronRight, EditOutlined, StopCircleOutlined } from "@mui/icons-material";
import { useEffect, useState } from "react";
import { QuantumSettingDefinition } from "../services/quantumSettings";
import { ViaKeyboard } from "../services/vialKeyboad";
import { MenuItemProperties, MenuSectionProperties, ViaMenuItem } from "./ViaMenuItem";
import { quantumTranslations, type UiLanguage } from "../locales/translations";
import { KeycodeConverter } from "./keycodes/keycodeConverter";
import { MacroEditor } from "./MacroEditor";
import { LightingEditor } from "./LightingEditor";
import { AltRepeatKeySelector, ComboOverrideEditor, KeymapEditor, KeymapProperties, KeyOverrideSelector, TapDanceSelector } from "./KeymapEditor";
import { MatrixTester } from "./MatrixTester";
import { DynamicEntryCount } from "../services/vialKeyboad";
import {
  decodeMacroLoopSettings,
  DEFAULT_MACRO_LOOP_SETTINGS,
  encodeMacroLoopSettings,
  loadMacroNames,
  saveMacroNames,
  type MacroLoopMode,
  type MacroLoopSettings,
} from "../services/macroSettings";

export function QuantumSettingsEditor(props: {
  via: ViaKeyboard;
  onChange: (value: { [id: string]: number }) => void;
  language: UiLanguage;
  onLanguageChange: (language: UiLanguage) => void;
  macroCount?: number;
  customKeycodes?: { name: string; title: string; shortName: string }[];
  keymap?: KeymapProperties;
  dynamicEntryCount?: DynamicEntryCount;
  keymapLanguage: string;
  onSave?: () => void;
  onErase?: () => void;
  customMenus?: MenuItemProperties[];
  onCustomSave?: () => void;
  onCustomErase?: () => void;
}) {
  const [tabValue, setTabValue] = useState("Keymap");
  const [quantumTabValue, setQuantumTabValue] = useState(0);
  const [quantumValue, setQuantumValue] = useState<{ [id: string]: number }>({});
  const [savedQuantumValue, setSavedQuantumValue] = useState<{ [id: string]: number }>({});
  const [selectedMacroIndex, setSelectedMacroIndex] = useState(0);
  const [keycodeConverter, setKeycodeConverter] = useState<KeycodeConverter>();
  const [mouseKeysSupported, setMouseKeysSupported] = useState<boolean | null>(null);
  const [macroNames, setMacroNames] = useState<string[]>([]);
  const [macroLoopSettings, setMacroLoopSettings] = useState<MacroLoopSettings[]>([]);
  const [macroUid, setMacroUid] = useState<string | null>(null);
  const [macroRevision, setMacroRevision] = useState(0);
  const [macroEditorAnchor, setMacroEditorAnchor] = useState<HTMLElement | null>(null);
  const [macroLoopAnchor, setMacroLoopAnchor] = useState<HTMLElement | null>(null);
  const [editingMacroIndex, setEditingMacroIndex] = useState<number | null>(null);
  const [draftMacroName, setDraftMacroName] = useState("");
  const [draftMacroLoopSettings, setDraftMacroLoopSettings] = useState<MacroLoopSettings>(DEFAULT_MACRO_LOOP_SETTINGS);
  const [savingMacroOptions, setSavingMacroOptions] = useState(false);
  const [stoppingMacros, setStoppingMacros] = useState(false);

  const t = quantumTranslations[props.language ?? "en"];
  const layoutLanguageTabs = quantumTranslations.layoutLanguageTabs as Record<
    string,
    (typeof quantumTranslations.layoutLanguageTabs)[keyof typeof quantumTranslations.layoutLanguageTabs]
  >;
  const tabTranslations =
    layoutLanguageTabs[props.keymapLanguage]?.tabs ?? t.tabs;
  const visibleQuantumTabs = QuantumSettingDefinition.filter(
    (quantumTab) => quantumTab.label !== "Mouse Keys" || mouseKeysSupported !== false,
  );

  const isDirty = Object.keys(quantumValue).some(
    (key) => savedQuantumValue[key] !== undefined && quantumValue[key] !== savedQuantumValue[key]
  );

  const tabs = [
    { id: "Keymap", label: "Keymap" },
    { id: "Macro", label: "Macro" },
    { id: "Lighting", label: "Lighting" },
    { id: "TapDance", label: "TapDance" },
    { id: "Combos", label: "Combos" },
    { id: "KeyOverride", label: "Key Overrides" },
    { id: "AltRepeatKey", label: "Alt Repeat Key" },
    { id: "Quantum", label: "QMK Settings" },
    { id: "MatrixTester", label: "Matrix tester" },
    ...(props.customMenus?.length
      ? [{ id: "Custom", label: "Custom" }]
      : []),
  ];
  const visibleTabs = tabs.filter(
    (menu) =>
      !["Lighting", "KeyOverride", "AltRepeatKey", "Quantum"].includes(menu.id) &&
      (menu.id !== "TapDance" || (props.dynamicEntryCount?.tapdance ?? 0) > 0) &&
      (menu.id !== "Combos" || (props.dynamicEntryCount?.combo ?? 0) > 0),
  );
  const selectedTabValue = visibleTabs.some((menu) => menu.id === tabValue)
    ? tabValue
    : "Keymap";

  const openMacroEditor = (event: React.MouseEvent<HTMLElement>, index: number) => {
    event.stopPropagation();
    setEditingMacroIndex(index);
    setDraftMacroName(macroNames[index] || `M${index}`);
    setDraftMacroLoopSettings(macroLoopSettings[index] ?? DEFAULT_MACRO_LOOP_SETTINGS);
    setMacroEditorAnchor(event.currentTarget);
  };

  const saveMacroOptions = async () => {
    if (editingMacroIndex === null || !props.macroCount || macroUid === null) return;
    const count = props.macroCount;
    const macroIndex = editingMacroIndex;
    setSavingMacroOptions(true);
    try {
      await navigator.locks.request("macro-buffer-write", async () => {
      const macros = (await props.via.GetMacros(count - 1)).slice(0, count);
      while (macros.length < count) macros.push([]);
      macros[macroIndex] = encodeMacroLoopSettings(
        macros[macroIndex],
        draftMacroLoopSettings,
      );

      const writeOffset = macros
        .slice(0, macroIndex)
        .reduce((offset, macro) => offset + macro.length + 1, 0);
      const writeData = macros
        .slice(macroIndex)
        .flatMap((macro) => [...macro, 0]);
      const bufferLength = await props.via.GetMacroBufferLen();
      if (writeOffset + writeData.length > bufferLength) {
        throw new Error(t.macro.noSpace);
      }
      await props.via.SetMacroBuffer(writeOffset, writeData);

      const nextNames = [...macroNames];
      nextNames[macroIndex] = draftMacroName.trim() === `M${macroIndex}`
        ? ""
        : draftMacroName.trim();
      if (macroUid !== null) saveMacroNames(macroUid, nextNames);
      setMacroNames(nextNames);
      setMacroLoopSettings((current) => {
        const next = [...current];
        next[macroIndex] = {
          ...draftMacroLoopSettings,
          count: Math.min(255, Math.max(1, Math.round(draftMacroLoopSettings.count))),
        };
        return next;
      });
      setMacroRevision((revision) => revision + 1);
      setMacroEditorAnchor(null);
      setEditingMacroIndex(null);
      });
    } catch (error) {
      alert(error instanceof Error ? error.message : t.macro.saveFailed);
    } finally {
      setSavingMacroOptions(false);
    }
  };

  const stopAllMacros = async () => {
    setStoppingMacros(true);
    try {
      await props.via.StopMacroPlayback();
    } catch (error) {
      alert(error instanceof Error ? error.message : t.macro.stopFailed);
    } finally {
      setStoppingMacros(false);
    }
  };

  useEffect(() => {
    if (props.macroCount === undefined) return;

    KeycodeConverter.Create(
      props.dynamicEntryCount?.layer ?? 0,
      props.customKeycodes,
      props.macroCount,
      props.dynamicEntryCount?.tapdance ?? 0,
      props.keymapLanguage,
      "0.0.3",
      props.language,
    ).then((k) => setKeycodeConverter(k));
  }, [
    props.customKeycodes,
    props.dynamicEntryCount?.layer,
    props.dynamicEntryCount?.tapdance,
    props.keymapLanguage,
    props.language,
    props.macroCount,
  ]);

  useEffect(() => {
    if (mouseKeysSupported === false && QuantumSettingDefinition[quantumTabValue]?.label === "Mouse Keys") {
      setQuantumTabValue(0);
    }
  }, [mouseKeysSupported, quantumTabValue]);

  useEffect(() => {
    let cancelled = false;

    const loadMouseKeysCapability = async () => {
      try {
        const value = await props.via.GetQuantumSettingsValue([9, 10, 11, 12, 13, 14, 15, 16, 17]);
        if (!cancelled) {
          setMouseKeysSupported(Object.keys(value).length > 0);
        }
      } catch {
        if (!cancelled) {
          setMouseKeysSupported(false);
        }
      }
    };

    void loadMouseKeysCapability();

    return () => {
      cancelled = true;
    };
  }, [props.via]);

  useEffect(() => {
    let cancelled = false;
    const count = props.macroCount ?? 0;
    if (count <= 0) return;

    const loadMacroOptions = async () => {
      try {
        const [keyboardId, macros] = await Promise.all([
          props.via.GetVialKeyboardId(),
          props.via.GetMacros(count - 1),
        ]);
        if (cancelled) return;
        setMacroUid(keyboardId.uid.toString());
        setMacroNames(loadMacroNames(keyboardId.uid, count));
        setMacroLoopSettings(Array.from({ length: count }, (_, index) =>
          decodeMacroLoopSettings(macros[index] ?? []).settings,
        ));
      } catch (error) {
        console.error("Failed to load macro options:", error);
      }
    };
    void loadMacroOptions();

    return () => {
      cancelled = true;
    };
  }, [props.via, props.macroCount, macroRevision]);

  useEffect(() => {
    const refreshMacroOptions = (event: Event) => {
      const detail = (event as CustomEvent<string>).detail;
      if (detail === macroUid) setMacroRevision((revision) => revision + 1);
    };
    window.addEventListener("cmkb-macro-options-updated", refreshMacroOptions);
    return () => window.removeEventListener("cmkb-macro-options-updated", refreshMacroOptions);
  }, [macroUid]);

  useEffect(() => {
    console.log("read quantum values");

    const currentTab = visibleQuantumTabs[quantumTabValue] ?? visibleQuantumTabs[0] ?? QuantumSettingDefinition[0];
    const uniqueIds = Array.from(new Set(currentTab.content.map((v) => v.content[1] as number)));
    const undefinedIds = uniqueIds.filter((id) => {
      const entry = currentTab.content.find((v) => v.content[1] === id);
      return entry && quantumValue[entry.content[0]] === undefined;
    });
    const newValue = { ...quantumValue };
    const newSaved = { ...savedQuantumValue };
    undefinedIds.forEach((id) => {
      const entry = currentTab.content.find((v) => v.content[1] === id);
      if (entry) {
        newValue[entry.content[0]] = 0;
        if (newSaved[entry.content[0]] === undefined) {
          newSaved[entry.content[0]] = 0;
        }
      }
    });
    props.onChange(newValue);
    setQuantumValue(newValue);
    setSavedQuantumValue(newSaved);

    if (undefinedIds.length === 0) return;

    const loadQuantumSettings = async () => {
      const value = await props.via.GetQuantumSettingsValue(undefinedIds);
      const loadedUpdates: { [id: string]: number } = {};
      Object.entries(value).forEach((v) => {
        const id = currentTab.content.find((c) => {
          return c.content[1].toString() === v[0];
        });
        if (id) {
          const width = (id.content[2] as number) ?? 2;
          const mask = width === 4 ? 0xffffffff : (1 << (8 * width)) - 1;
          loadedUpdates[id.content[0]] = (v[1] & mask) >>> 0;
        }
      });
      setQuantumValue((prev) => ({ ...prev, ...loadedUpdates }));
      setSavedQuantumValue((prev) => ({ ...prev, ...loadedUpdates }));
      props.onChange({ ...newValue, ...loadedUpdates });
      console.log(loadedUpdates);
    };

    if (navigator.locks?.request) {
      void navigator.locks.request("load-quantum-settings", loadQuantumSettings);
    } else {
      void loadQuantumSettings();
    }
  }, [props.via, quantumTabValue]);

  return (
    <>
      <Tabs
        className="quantum-main-tabs"
        value={selectedTabValue}
        onChange={(_event, value) => setTabValue(value)}
        variant="scrollable"
        scrollButtons={false}
        sx={{
          py: 0,
        }}
      >
        {visibleTabs.map((menu) => (
          <Tab
            key={menu.id}
            value={menu.id}
            className={menu.id === "Keymap" ? "keymap-main-tab" : undefined}
            label={
              (tabTranslations as Record<string, string>)[menu.id] ?? menu.label
            }
            sx={{
              color: "#b8c7dc",
              fontWeight: 600,
              textTransform: "none",
              border: "1px solid #334155",
              borderRadius: "8px 8px 0 0",
              backgroundColor: "rgba(30, 41, 59, 0.7)",
              "&.Mui-selected": {
                color: "#f8fafc",
                borderColor: "#475569",
                backgroundColor: "#334155",
              },
            }}
          />
        ))}
      </Tabs>

      {tabs.map((menu) => (
        <Box
          key={menu.id}
          className={`quantum-tab-panel${menu.id === "Keymap" ? " keymap-tab-panel" : ""}${menu.id === "Quantum" ? " quantum-settings-tab-panel" : ""}${menu.id === "Macro" ? " macro-tab-panel" : ""}`}
          sx={{
            display: selectedTabValue === menu.id ? "block" : "none",
          }}
        >
          {menu.id === "Keymap" && props.keymap && props.dynamicEntryCount ? (
            <KeymapEditor
              keymap={props.keymap}
              via={props.via}
              language={props.language}
              onLanguageChange={props.onLanguageChange}
              keymapLanguage={props.keymapLanguage}
              macroNames={macroNames}
              dynamicEntryCount={props.dynamicEntryCount}
            />
          ) : menu.id === "Combos" && props.dynamicEntryCount ? (
            <ComboOverrideEditor
              via={props.via}
              language={props.language}
              keymapLanguage={props.keymapLanguage}
              dynamicEntryCount={props.dynamicEntryCount}
            />
          ) : menu.id === "TapDance" && props.dynamicEntryCount ? (
            <TapDanceSelector
              via={props.via}
              language={props.language}
              keymapLanguage={props.keymapLanguage}
              dynamicEntryCount={props.dynamicEntryCount}
            />
          ) : menu.id === "KeyOverride" && props.dynamicEntryCount ? (
            <KeyOverrideSelector
              via={props.via}
              language={props.language}
              keymapLanguage={props.keymapLanguage}
              dynamicEntryCount={props.dynamicEntryCount}
            />
          ) : menu.id === "AltRepeatKey" && props.dynamicEntryCount ? (
            <AltRepeatKeySelector
              via={props.via}
              language={props.language}
              keymapLanguage={props.keymapLanguage}
              dynamicEntryCount={props.dynamicEntryCount}
            />
          ) : menu.id === "Quantum" ? (
            <Box
              sx={{
                width: "100%",
                minHeight: "calc(100vh - 100px)",
                p: 1,
                display: "flex",
                flexDirection: "column",
              }}
            >
              <Tabs
                className="entry-tabs quantum-settings-tabs"
                value={quantumTabValue}
                onChange={(_event, value) => setQuantumTabValue(value)}
                variant="scrollable"
                scrollButtons={false}
                sx={{
                  py: 0,
                  "& .MuiTabs-flexContainer": {
                    justifyContent: "flex-start",
                    "&::after": {
                      content: '""',
                      flex: "1 1 auto",
                      minWidth: 28,
                      height: 26,
                      marginRight: 10,
                      borderBottom: "1px solid rgba(148, 163, 184, 0.28)",
                      pointerEvents: "none",
                    },
                  },
                }}
              >
                {visibleQuantumTabs.map((quantumTab) => (
                  <Tab
                    key={quantumTab.label}
                    className="quantum-settings-tab"
                    label={
                      (tabTranslations as Record<string, string>)[quantumTab.label] ?? quantumTab.label
                    }
                    sx={{
                      color: "#b8c7dc",
                      fontWeight: 600,
                      textTransform: "none",
                      border: "1px solid #334155",
                      borderRadius: "8px 8px 0 0",
                      backgroundColor: "rgba(30, 41, 59, 0.7)",
                      "&:not(.Mui-selected)": {
                        borderBottomColor: "#334155",
                      },
                      "&.Mui-selected": {
                        color: "#f8fafc",
                        borderColor: "#475569",
                        borderBottomColor: "transparent",
                        backgroundColor: "#334155",
                      },
                    }}
                  />
                ))}
              </Tabs>
              <Box
                className="entry-content-panel key-override-content-panel quantum-settings-content-panel"
                sx={{
                  width: "100%",
                  flex: 1,
                  mt: 0,
                  display: "flex",
                  p: 0,
                }}
              >
                <Box
                  className="entry-editor-panel quantum-settings-editor-panel"
                  sx={{
                    width: "100%",
                    flex: 1,
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    justifyContent: "flex-start",
                    p: 2,
                  }}
                >
                  <Box
                    sx={{
                      width: "100%",
                      flex: 1,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <ViaMenuItem
                      {...((visibleQuantumTabs[quantumTabValue] ?? visibleQuantumTabs[0] ?? QuantumSettingDefinition[0]) as MenuSectionProperties)}
                      customValues={quantumValue}
                      language={props.language}
                      onChange={(id, value) => {
                        console.log(`update ${id} to ${value}`);
                        const newValues = { ...quantumValue, [id[0]]: value };
                        setQuantumValue(newValues);
                        props.onChange(newValues);
                      }}
                    />
                  </Box>
                <Box
                  sx={{
                    display: "flex",
                    justifyContent: "flex-end",
                    gap: 1,
                    width: "100%",
                    mt: "auto",
                  }}
                >
                  <Button
                    variant="outlined"
                    disabled={!isDirty}
                    onClick={async () => {
                      await props.onSave?.();
                      setSavedQuantumValue({ ...quantumValue });
                    }}
                    sx={{
                      minWidth: 68,
                      px: 2,
                      py: 0.4,
                      fontSize: "0.85rem",
                      textTransform: "none",
                      borderRadius: "4px",
                      border: "1px solid #475569",
                      color: isDirty ? "#f8fafc" : "#64748b",
                      backgroundColor: isDirty ? "#243042" : "rgba(30, 41, 59, 0.4)",
                      "&:hover": {
                        borderColor: isDirty ? "#64748b" : "#475569",
                        backgroundColor: isDirty ? "#334155" : "rgba(30, 41, 59, 0.4)",
                      },
                      "&.Mui-disabled": {
                        color: "#64748b",
                        borderColor: "#334155",
                        backgroundColor: "rgba(30, 41, 59, 0.3)",
                      },
                    }}
                  >
                    {t.common.save}
                  </Button>
                  <Button
                    variant="outlined"
                    disabled={!isDirty}
                    onClick={() => {
                      setQuantumValue({ ...savedQuantumValue });
                      props.onChange({ ...savedQuantumValue });
                    }}
                    sx={{
                      minWidth: 68,
                      px: 2,
                      py: 0.4,
                      fontSize: "0.85rem",
                      textTransform: "none",
                      borderRadius: "4px",
                      border: "1px solid #475569",
                      color: isDirty ? "#f8fafc" : "#64748b",
                      backgroundColor: isDirty ? "#243042" : "rgba(30, 41, 59, 0.4)",
                      "&:hover": {
                        borderColor: isDirty ? "#64748b" : "#475569",
                        backgroundColor: isDirty ? "#334155" : "rgba(30, 41, 59, 0.4)",
                      },
                      "&.Mui-disabled": {
                        color: "#64748b",
                        borderColor: "#334155",
                        backgroundColor: "rgba(30, 41, 59, 0.3)",
                      },
                    }}
                  >
                    {t.common.undo}
                  </Button>
                  <Button
                    variant="outlined"
                    onClick={props.onErase}
                    sx={{
                      minWidth: 68,
                      px: 2,
                      py: 0.4,
                      fontSize: "0.85rem",
                      textTransform: "none",
                      borderRadius: "4px",
                      border: "1px solid #475569",
                      color: "#f8fafc",
                      backgroundColor: "#243042",
                      "&:hover": {
                        borderColor: "#64748b",
                        backgroundColor: "#334155",
                      },
                    }}
                  >
                    {t.common.reset}
                  </Button>
                </Box>
                </Box>
              </Box>
            </Box>
          ) : menu.id === "Macro" ? (
            <Box sx={{ p: 2 }}>
              {keycodeConverter && (props.macroCount ?? 0) > 0 ? (
                <>
                  <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" sx={{ mb: 2 }}>
                    <Box
                      sx={{
                        display: "grid",
                        gridTemplateColumns: "repeat(auto-fit, 72px)",
                        justifyContent: "start",
                        gap: 0.75,
                        flex: "1 1 540px",
                      }}
                    >
                      {Array.from({ length: props.macroCount ?? 0 }, (_, index) => {
                        const name = macroNames[index] || `M${index}`;
                        return (
                          <Box key={index} sx={{ position: "relative", width: 72, height: 44 }}>
                            <Button
                              title={name}
                              variant={selectedMacroIndex === index ? "contained" : "outlined"}
                              color={selectedMacroIndex === index ? "primary" : "inherit"}
                              onClick={() => setSelectedMacroIndex(index)}
                              sx={{
                                width: 72,
                                minWidth: 72,
                                minHeight: 44,
                                px: 0.75,
                                pr: 3,
                                overflow: "hidden",
                                textOverflow: "ellipsis",
                                whiteSpace: "nowrap",
                                color: selectedMacroIndex === index ? "#f8fafc" : "#cbd5e1",
                                borderColor: "rgba(148, 163, 184, 0.5)",
                                backgroundColor:
                                  selectedMacroIndex === index ? "rgba(59, 130, 246, 0.32)" : "transparent",
                              }}
                            >
                              {name}
                            </Button>
                            <IconButton
                              aria-label={`${t.macro.edit} ${name}`}
                              title={t.macro.edit}
                              size="small"
                              disabled={macroUid === null || macroLoopSettings[index] === undefined}
                              onClick={(event) => openMacroEditor(event, index)}
                              sx={{
                                position: "absolute",
                                top: -5,
                                right: -5,
                                width: 20,
                                height: 20,
                                p: 0,
                                color: "text.secondary",
                                bgcolor: "background.paper",
                                border: "1px solid",
                                borderColor: "divider",
                                "&:hover": { color: "primary.main", bgcolor: "background.paper" },
                              }}
                            >
                              <EditOutlined sx={{ fontSize: 13 }} />
                            </IconButton>
                          </Box>
                        );
                      })}
                    </Box>
                    <Button
                      color="error"
                      variant="outlined"
                      startIcon={<StopCircleOutlined />}
                      disabled={stoppingMacros}
                      onClick={() => void stopAllMacros()}
                      sx={{ minHeight: 40, flex: "0 0 auto" }}
                    >
                      {t.macro.emergencyStop}
                    </Button>
                  </Stack>
                  <MacroEditor
                    key={`${selectedMacroIndex}-${macroRevision}`}
                    via={props.via}
                    keycodeConverter={keycodeConverter}
                    macroIndex={selectedMacroIndex}
                    macroCount={props.macroCount ?? 0}
                    macroName={macroNames[selectedMacroIndex] || `M${selectedMacroIndex}`}
                    macroLoopSettings={macroLoopSettings[selectedMacroIndex] ?? DEFAULT_MACRO_LOOP_SETTINGS}
                    language={props.language}
                  />
                  <Popover
                    open={editingMacroIndex !== null && macroEditorAnchor !== null}
                    anchorEl={macroEditorAnchor}
                    onClose={() => {
                      setMacroEditorAnchor(null);
                      setEditingMacroIndex(null);
                    }}
                    anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
                    transformOrigin={{ vertical: "top", horizontal: "right" }}
                  >
                    <Stack spacing={1.5} sx={{ p: 2, width: 280, maxWidth: "calc(100vw - 32px)" }}>
                      <TextField
                        autoFocus
                        size="small"
                        label={t.macro.name}
                        value={draftMacroName}
                        onChange={(event) => setDraftMacroName(event.target.value)}
                        inputProps={{ maxLength: 40 }}
                      />
                      <Button
                        variant="outlined"
                        endIcon={<ChevronRight />}
                        onClick={(event) => setMacroLoopAnchor(event.currentTarget)}
                      >
                        {t.macro.loop}: {t.macro.loopModes[draftMacroLoopSettings.mode]}
                      </Button>
                      {draftMacroLoopSettings.mode === "count" && (
                        <TextField
                          size="small"
                          type="number"
                          label={t.macro.loopCount}
                          value={draftMacroLoopSettings.count}
                          inputProps={{ min: 1, max: 255 }}
                          onChange={(event) => setDraftMacroLoopSettings((current) => ({
                            ...current,
                            count: Math.min(255, Math.max(1, Number(event.target.value) || 1)),
                          }))}
                        />
                      )}
                      <Stack direction="row" justifyContent="flex-end" spacing={1}>
                        <Button
                          onClick={() => {
                            setMacroEditorAnchor(null);
                            setEditingMacroIndex(null);
                          }}
                        >
                          {t.common.cancel}
                        </Button>
                        <Button
                          variant="contained"
                          disabled={savingMacroOptions}
                          onClick={() => void saveMacroOptions()}
                        >
                          {t.common.save}
                        </Button>
                      </Stack>
                      <Menu
                        anchorEl={macroLoopAnchor}
                        open={macroLoopAnchor !== null}
                        onClose={() => setMacroLoopAnchor(null)}
                      >
                        {(["hold", "toggle", "count", "none"] as MacroLoopMode[]).map((mode) => (
                          <MenuItem
                            key={mode}
                            selected={draftMacroLoopSettings.mode === mode}
                            onClick={() => {
                              setDraftMacroLoopSettings((current) => ({ ...current, mode }));
                              setMacroLoopAnchor(null);
                            }}
                          >
                            {t.macro.loopModes[mode]}
                          </MenuItem>
                        ))}
                      </Menu>
                    </Stack>
                  </Popover>
                </>
              ) : (
                <Box sx={{ color: "#cbd5e1" }}>
                  {quantumTranslations[props.language].macro.none}
                </Box>
              )}
            </Box>
          ) : menu.id === "Lighting" ? (
            <Box
              sx={{
                width: "100%",
                minHeight: "calc(100vh - 100px)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <LightingEditor via={props.via} lighting={props.keymap?.lighting} language={props.language} />
            </Box>
          ) : menu.id === "MatrixTester" && props.keymap ? (
            tabValue === menu.id ? (
              <MatrixTester
                keymap={props.keymap}
                via={props.via}
                language={props.language}
                keymapLanguage={props.keymapLanguage}
                dynamicEntryCount={props.dynamicEntryCount}
                isActive={true}
              />
            ) : null
          ) : menu.id === "Custom" ? (
            <Box sx={{ p: 2 }}>
              {props.customMenus?.map((customMenu) => (
                <Box key={customMenu.label} sx={{ mb: 2 }}>
                  {customMenu.content.map((section) => (
                    <ViaMenuItem
                      key={section.label}
                      {...section}
                      customValues={quantumValue}
                      onChange={async (id, value) => {
                        setQuantumValue({ ...quantumValue, [id[0]]: value });
                        await props.via.SetCustomValue(id.slice(1) as number[], value);
                      }}
                    />
                  ))}
                </Box>
              ))}
              <Box sx={{ display: "flex", gap: 1 }}>
                <Button className="quantum-setting-save" variant="contained" onClick={props.onCustomSave}>
                  Save
                </Button>
                <Button className="quantum-setting-erase" variant="contained" color="error" onClick={props.onCustomErase}>
                  Erase
                </Button>
              </Box>
            </Box>
          ) : null}
        </Box>
      ))}
    </>
  );
}
