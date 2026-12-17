; EK-2 Hekim Paneli v1.2.2 — Inno Setup Kurulum Sihirbazı Betiği
; Yönetici yetkisi gerektirmeden kullanıcı klasörüne kurar (PrivilegesRequired=lowest).
; Güncelleme ve kaldırmada SQLite veritabanı ve PDF arşivlerine DOKUNMAZ.

#define MyAppName "EK-2 Hekim Paneli"
#define MyAppVersion "1.2.2"
#define MyAppPublisher "EK-2 İşyeri Hekimliği Paneli"
#define MyAppExeName "EK2_Hekim_Paneli.exe"

[Setup]
AppId={{8E9B3C42-2F41-4A98-B6D3-19E2A8F41210}
AppName={#MyAppName}
AppVersion={#MyAppVersion}
AppPublisher={#MyAppPublisher}
DefaultDirName={localappdata}\EK2_Hekim_Paneli
DefaultGroupName={#MyAppName}
DisableProgramGroupPage=yes
PrivilegesRequired=lowest
OutputDir=dist
OutputBaseFilename=EK2_Hekim_Paneli_Kurulum_v{#MyAppVersion}
Compression=lzma2/normal
SolidCompression=yes
WizardStyle=modern
CloseApplications=yes
UninstallDisplayIcon={app}\{#MyAppExeName}

[Languages]
Name: "turkish"; MessagesFile: "compiler:Languages\Turkish.isl"

[Tasks]
Name: "desktopicon"; Description: "Masaüstüne kısayol oluştur"; GroupDescription: "Ek Kısayollar:"

[Files]
Source: "dist\{#MyAppExeName}"; DestDir: "{app}"; Flags: ignoreversion
Source: "Index.html"; DestDir: "{app}"; Flags: ignoreversion
Source: "version.json"; DestDir: "{app}"; Flags: ignoreversion
Source: "02_PDF_SABLONLARI\*.pdf"; DestDir: "{app}\02_PDF_SABLONLARI"; Flags: ignoreversion skipifsourcedoesntexist onlyifdoesntexist

[Dirs]
Name: "{app}\00_OTO_YEDEK"
Name: "{app}\01_PDF_ARSIVI"
Name: "{app}\02_PDF_SABLONLARI"
Name: "{app}\03_KASE_IMZA"

[Icons]
Name: "{group}\{#MyAppName}"; Filename: "{app}\{#MyAppExeName}"
Name: "{autodesktop}\{#MyAppName}"; Filename: "{app}\{#MyAppExeName}"; Tasks: desktopicon

[Run]
Filename: "{app}\{#MyAppExeName}"; Description: "{#MyAppName} uygulamasını şimdi başlat"; Flags: nowait postinstall skipifsilent
