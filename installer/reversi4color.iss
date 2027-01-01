; Only tests use "no": on a CI machine, closing another program can freeze the machine.
#ifndef CloseApps
  #define CloseApps "yes"
#endif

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
CloseApplications={#CloseApps}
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
Filename: "{app}\Reversi4Color.exe"; Description: "{cm:LaunchProgram,Reversi4Color}"; Flags: nowait postinstall skipifsilent; Check: not IsUpdate
Filename: "{app}\Reversi4Color.exe"; Flags: nowait; Check: IsUpdate

[Code]
// The app starts the installer of a new version with /UPDATE=1 (docs/local/updater.js).
function IsUpdate(): Boolean;
begin
  Result := ExpandConstant('{param:UPDATE|0}') = '1';
end;

function AppIsLocked(AppPath: string): Boolean;
var
  LockFile: TFileStream;
  Attempt: Integer;
begin
  // Windows can hold the file for a moment after the app has ended.
  for Attempt := 1 to 10 do
  begin
    Result := False;
    try
      LockFile := TFileStream.Create(AppPath, fmOpenReadWrite or fmShareExclusive);
      try
      finally
        LockFile.Free;
      end;
    except
      Result := True;
    end;
    if not Result then
      Break;
    Sleep(300);
  end;
end;

// Prevent uninstall from removing files while the app is running.
function InitializeUninstall(): Boolean;
var
  AppPath: string;
begin
  Result := True;
  AppPath := ExpandConstant('{app}\Reversi4Color.exe');
  if not FileExists(AppPath) then
    Exit;
  while AppIsLocked(AppPath) do
    if SuppressibleMsgBox(FmtMessage(SetupMessage(msgUninstallAppRunningError), ['Reversi4Color']), mbError, MB_OKCANCEL, IDCANCEL) = IDCANCEL then
    begin
      Result := False;
      Exit;
    end;
end;

// Runs before [InstallDelete], so an update that cannot go on leaves the old version whole.
function PrepareToInstall(var NeedsRestart: Boolean): String;
var
  AppPath: string;
  Attempt: Integer;
begin
  Result := '';
  if not IsUpdate() then
    Exit;
  AppPath := ExpandConstant('{app}\Reversi4Color.exe');
  if not FileExists(AppPath) then
    Exit;
  // Each attempt takes up to 3 seconds.
  for Attempt := 1 to 10 do
    if not AppIsLocked(AppPath) then
      Exit;
  Result := 'Reversi4Color is still running, so it was not updated. Close it and try again.';
end;
