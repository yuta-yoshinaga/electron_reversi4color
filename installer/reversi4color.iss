#ifndef AppVersion
  #error AppVersion must be supplied with /DAppVersion
#endif

[Setup]
; Keep this ID stable so updates find the existing installation.
AppId={{B840889D-5C6C-466F-8801-39BE75BC8FD4}
AppName=Reversi4Color
AppVersion={#AppVersion}
AppVerName=Reversi4Color {#AppVersion}
UninstallDisplayName=Reversi4Color
AppPublisher=Y.Y Magic
AppPublisherURL=https://github.com/yuta-yoshinaga/electron_reversi4color
AppSupportURL=https://github.com/yuta-yoshinaga/electron_reversi4color
VersionInfoVersion={#AppVersion}
DefaultDirName={autopf}\Reversi4Color
; Updates delete resources and locales, so keep the install folder fixed.
DisableDirPage=yes
DisableProgramGroupPage=yes
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
SetupIconFile=..\docs\local\icon.ico
UninstallDisplayIcon={app}\Reversi4Color.exe
OutputDir=..\windows_installer
OutputBaseFilename=Reversi4Color-Setup-{#AppVersion}
Compression=lzma2
SolidCompression=yes
WizardStyle=modern

[Languages]
Name: "japanese"; MessagesFile: "compiler:Languages\Japanese.isl"
Name: "english"; MessagesFile: "compiler:Default.isl"

[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"

[InstallDelete]
Type: filesandordirs; Name: "{app}\resources"
Type: filesandordirs; Name: "{app}\locales"

[Files]
Source: "..\Reversi4Color-win32-x64\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
Name: "{autoprograms}\Reversi4Color"; Filename: "{app}\Reversi4Color.exe"
Name: "{autodesktop}\Reversi4Color"; Filename: "{app}\Reversi4Color.exe"; Tasks: desktopicon

[Run]
Filename: "{app}\Reversi4Color.exe"; Description: "{cm:LaunchProgram,Reversi4Color}"; Flags: nowait postinstall skipifsilent

[Code]
// Prevent uninstall from removing files while the app is running.
function InitializeUninstall(): Boolean;
var
  AppPath: string;
  LockFile: TFileStream;
  AppRunning: Boolean;
  Attempt: Integer;
begin
  Result := True;
  AppPath := ExpandConstant('{app}\Reversi4Color.exe');
  if not FileExists(AppPath) then
    Exit;

  repeat
    // Windows can hold the file for a moment after the app has ended.
    for Attempt := 1 to 10 do
    begin
      AppRunning := False;
      try
        LockFile := TFileStream.Create(AppPath, fmOpenReadWrite or fmShareExclusive);
        try
        finally
          LockFile.Free;
        end;
      except
        AppRunning := True;
      end;
      if not AppRunning then
        Break;
      Sleep(300);
    end;

    if AppRunning then
      if SuppressibleMsgBox(FmtMessage(SetupMessage(msgUninstallAppRunningError), ['Reversi4Color']), mbError, MB_OKCANCEL, IDCANCEL) = IDCANCEL then
      begin
        Result := False;
        Exit;
      end;
  until not AppRunning;
end;
