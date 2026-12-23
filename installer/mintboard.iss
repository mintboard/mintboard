; Installer di Mintboard per Windows (Inno Setup 6). Compila: ISCC.exe /DCodiceSha=<sha256> installer\mintboard.iss
; Scarica al momento dell'installazione Node, il codice di Mintboard (tag v{#Versione}) e, se scelto, Godot.
#define Versione "0.1.1"
#define NodeVer "24.24.0"
#define NodeSha "97cde0e6f2bfc44422cdb37ea507ca06f257b8bd70852ee532d44684e46561fc"
#define GodotUrl "https://github.com/godotengine/godot/releases/download/4.7.2-stable/Godot_v4.7.2-stable_win64.exe.zip"
; SHA-256 del file ufficiale, verificato con SHA512-SUMS.txt della stessa release
#define GodotSha "731980f9608d61333e5baf54a2ef17210acc7a538446c0cb9969f002aca1e953"
; L'hash del codice esiste solo dopo il tag: si passa alla compilazione, ISCC.exe /DCodiceSha=<sha256 dello zip del tag> installer\mintboard.iss
#ifndef CodiceSha
  #error Manca /DCodiceSha=<sha256 di archive/refs/tags/v{#Versione}.zip>
#endif

[Setup]
AppId={{6C1F3D2A-8E4B-4F7A-9B21-4D0A7E5C9B11}
AppName=Mintboard
AppVersion={#Versione}
AppPublisher=Mintboard
AppPublisherURL=https://mintboard.co
AppSupportURL=https://mintboard.co
DefaultDirName={localappdata}\Programs\Mintboard
PrivilegesRequired=lowest
DisableProgramGroupPage=yes
OutputDir=..\installer\dist
OutputBaseFilename=Mintboard-Setup
SetupIconFile=..\marchio\icona-windows.ico
UninstallDisplayIcon={app}\mintboard.ico
UninstallDisplayName=Mintboard
LicenseFile=..\LICENSE.md
WizardStyle=modern
Compression=lzma2
SolidCompression=yes
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
MinVersion=10.0.17763

[Languages]
Name: "it"; MessagesFile: "compiler:Languages\Italian.isl"
Name: "en"; MessagesFile: "compiler:Default.isl"

[CustomMessages]
it.Godot=Scarica anche Godot 4.7.2 (circa 60 MB), serve per la versione digitale del gioco
en.Godot=Also download Godot 4.7.2 (about 60 MB), needed for the digital version of the game
it.Apri=Apri Mintboard
en.Apri=Open Mintboard
it.Claude=Apri la pagina di Claude Code (serve per le funzioni AI)
en.Claude=Open the Claude Code page (needed for the AI features)
it.Estraggo=Estraggo i file di Mintboard (qualche minuto)...
en.Estraggo=Extracting the Mintboard files (a few minutes)...
it.Errore=Estrazione non riuscita: %1. Riprova l'installazione.
en.Errore=Extraction failed: %1. Please run the installer again.

[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"; GroupDescription: "{cm:AdditionalIcons}"
Name: "godot"; Description: "{cm:Godot}"

[Files]
Source: "..\marchio\icona-windows.ico"; DestDir: "{app}"; DestName: "mintboard.ico"; Flags: ignoreversion
Source: "avvia-mintboard.cmd"; DestDir: "{app}"; Flags: ignoreversion

[Icons]
Name: "{autoprograms}\Mintboard"; Filename: "{app}\avvia-mintboard.cmd"; WorkingDir: "{app}"; IconFilename: "{app}\mintboard.ico"; Flags: runminimized
Name: "{autodesktop}\Mintboard"; Filename: "{app}\avvia-mintboard.cmd"; WorkingDir: "{app}"; IconFilename: "{app}\mintboard.ico"; Flags: runminimized; Tasks: desktopicon

[Run]
Filename: "{app}\avvia-mintboard.cmd"; Description: "{cm:Apri}"; Flags: postinstall nowait runminimized skipifsilent
Filename: "https://claude.com/claude-code"; Description: "{cm:Claude}"; Flags: postinstall shellexec nowait unchecked skipifsilent

[UninstallRun]
; ferma lo studio se è acceso (il Node di questa cartella), altrimenti i file restano bloccati
Filename: "powershell.exe"; Parameters: "-NoProfile -Command ""Get-Process node -ErrorAction SilentlyContinue | Where-Object {{ $_.Path -like '{app}\*' } | Stop-Process -Force"""; Flags: runhidden; RunOnceId: "FermaStudio"

[UninstallDelete]
; il codice e Node si tolgono; i giochi (giochi\) e le impostazioni personali restano
Type: filesandordirs; Name: "{app}\node"
Type: filesandordirs; Name: "{app}\cli"
Type: filesandordirs; Name: "{app}\conoscenza"
Type: filesandordirs; Name: "{app}\digital"
Type: filesandordirs; Name: "{app}\marchio"
Type: filesandordirs; Name: "{app}\meccaniche"
Type: filesandordirs; Name: "{app}\strumenti"
Type: filesandordirs; Name: "{app}\template-giochi"
Type: filesandordirs; Name: "{app}\dashboard\public"
Type: files; Name: "{app}\*.md"

[Code]
var
  Scarica: TDownloadWizardPage;

function UrlCodice: String;
begin
  { /ZIPURL=... solo per provare l'installer con un archivio piccolo }
  Result := ExpandConstant('{param:ZIPURL}');
  if Result = '' then
    Result := 'https://github.com/mintboard/mintboard/archive/refs/tags/v{#Versione}.zip';
end;

procedure InitializeWizard;
begin
  Scarica := CreateDownloadPage(SetupMessage(msgWizardPreparing), SetupMessage(msgPreparingDesc), nil);
end;

function NextButtonClick(CurPageID: Integer): Boolean;
begin
  Result := True;
  if CurPageID = wpReady then begin
    Scarica.Clear;
    Scarica.Add('https://nodejs.org/dist/v{#NodeVer}/node-v{#NodeVer}-win-x64.zip', 'node.zip', '{#NodeSha}');
    { con /ZIPURL (solo prove) l'archivio è un altro: niente hash }
    if ExpandConstant('{param:ZIPURL}') = '' then
      Scarica.Add(UrlCodice, 'mintboard.zip', '{#CodiceSha}')
    else
      Scarica.Add(UrlCodice, 'mintboard.zip', '');
    if WizardIsTaskSelected('godot') then
      Scarica.Add('{#GodotUrl}', 'godot.zip', '{#GodotSha}');
    Scarica.Show;
    try
      try
        Scarica.Download;
      except
        if Scarica.AbortedByUser then Log('Download annullato') else SuppressibleMsgBox(AddPeriod(GetExceptionMessage), mbCriticalError, MB_OK, IDOK);
        Result := False;
      end;
    finally
      Scarica.Hide;
    end;
  end;
end;

{ tar.exe di Windows legge anche gli zip; --strip-components toglie la cartella in cima all'archivio }
procedure Estrai(Zip, Dest: String; Togli: Integer);
var
  Codice: Integer;
begin
  ForceDirectories(Dest);
  if not Exec(ExpandConstant('{sys}\tar.exe'), Format('-xf "%s" --strip-components=%d -C "%s"', [ExpandConstant('{tmp}\') + Zip, Togli, Dest]), '', SW_HIDE, ewWaitUntilTerminated, Codice) or (Codice <> 0) then
    RaiseException(FmtMessage(CustomMessage('Errore'), [Zip]));
end;

procedure CurStepChanged(CurStep: TSetupStep);
begin
  if CurStep = ssPostInstall then begin
    WizardForm.StatusLabel.Caption := CustomMessage('Estraggo');
    Estrai('node.zip', ExpandConstant('{app}\node'), 1);
    Estrai('mintboard.zip', ExpandConstant('{app}'), 1);
    if WizardIsTaskSelected('godot') then
      Estrai('godot.zip', ExpandConstant('{localappdata}\Programs\Godot'), 0);
  end;
end;
