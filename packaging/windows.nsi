; Per-user installer, so it needs no administrator rights.
; makensis -DVERSION=1.0.0 packaging/windows.nsi, after npm run build:desktop -- win32
Unicode true
!include MUI2.nsh
!define UNINST "Software\Microsoft\Windows\CurrentVersion\Uninstall\LCycle"

Name "LCycle"
OutFile "..\dist\LCycle-Setup.exe"
InstallDir "$LOCALAPPDATA\Programs\LCycle"
RequestExecutionLevel user
SetCompressor /SOLID lzma
VIProductVersion "${VERSION}.0"
VIAddVersionKey ProductName "LCycle"
VIAddVersionKey FileDescription "LCycle installer"
VIAddVersionKey FileVersion "${VERSION}"
VIAddVersionKey LegalCopyright ""

!define MUI_ICON "..\desktop\icon.ico"
!define MUI_UNICON "..\desktop\icon.ico"
!define MUI_FINISHPAGE_RUN "$INSTDIR\LCycle.exe"
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"

; The folder is always this one, even if /D= says otherwise, so removing it whole is safe.
Section "Install"
  StrCpy $INSTDIR "$LOCALAPPDATA\Programs\LCycle"
  RMDir /r "$INSTDIR"
  SetOutPath "$INSTDIR"
  File /r "..\dist\LCycle-win32-x64\*"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  CreateShortcut "$SMPROGRAMS\LCycle.lnk" "$INSTDIR\LCycle.exe"
  WriteRegStr HKCU "${UNINST}" DisplayName "LCycle"
  WriteRegStr HKCU "${UNINST}" DisplayVersion "${VERSION}"
  WriteRegStr HKCU "${UNINST}" DisplayIcon "$INSTDIR\LCycle.exe"
  WriteRegStr HKCU "${UNINST}" UninstallString '"$INSTDIR\Uninstall.exe"'
  WriteRegStr HKCU "${UNINST}" QuietUninstallString '"$INSTDIR\Uninstall.exe" /S'
  WriteRegDWORD HKCU "${UNINST}" NoModify 1
  WriteRegDWORD HKCU "${UNINST}" NoRepair 1
SectionEnd

Section "Uninstall"
  RMDir /r "$LOCALAPPDATA\Programs\LCycle"
  Delete "$SMPROGRAMS\LCycle.lnk"
  DeleteRegKey HKCU "${UNINST}"
SectionEnd
