const { execFile } = require('node:child_process');
const { promisify } = require('node:util');

const exec = promisify(execFile);

async function inspectWindowsMsi(msiPath) {
  const encoded = Buffer.from(msiPath, 'utf8').toString('base64');
  const script = `$ErrorActionPreference='Stop'
$path=[Text.Encoding]::UTF8.GetString([Convert]::FromBase64String('${encoded}'))
$i=New-Object -ComObject WindowsInstaller.Installer
$d=$i.OpenDatabase($path,0)
function Rows($sql,$columns){$v=$d.OpenView($sql);$v.Execute();$r=@();while($x=$v.Fetch()){$o=[ordered]@{};for($n=0;$n -lt $columns.Length;$n++){$o[$columns[$n]]=$x.StringData($n+1)};$r+=,[pscustomobject]$o};return ,$r}
$versionView=$d.OpenView("SELECT Value FROM Property WHERE Property='ProductVersion'");$versionView.Execute();$versionRow=$versionView.Fetch();if(-not $versionRow){throw 'MSI ProductVersion property is missing'};$version=$versionRow.StringData(1)
$summary=$d.SummaryInformation(0);$template=[string]$summary.Property(7);$arch=if($template -match '^x64;'){ 'x64' } elseif($template -match '^Intel;'){ 'x86' } else { throw "Unknown MSI platform template: $template" }
$files=Rows 'SELECT FileName FROM File' @('name') | ForEach-Object { ($_.name -split '\\|')[-1] }
$shortcuts=Rows 'SELECT Shortcut,Directory_,Target,Component_ FROM Shortcut' @('name','directory','target','component')
$components=Rows 'SELECT Component,Directory_ FROM Component' @('component','directory')
$directories=Rows 'SELECT Directory,Directory_Parent,DefaultDir FROM Directory' @('directory','parent','defaultDir')
try{$services=Rows 'SELECT Name FROM ServiceInstall' @('name') | ForEach-Object name}catch{$services=@()}
try{$actions=Rows 'SELECT Action FROM CustomAction' @('name') | ForEach-Object name}catch{$actions=@()}
try{$iconRows=Rows 'SELECT Name FROM Icon' @('name') | ForEach-Object name}catch{$iconRows=@()}
$extract=Join-Path $env:TEMP ('cloudmeet-msi-extract-' + [guid]::NewGuid().ToString('N'))
$msiLog=Join-Path $env:TEMP ('cloudmeet-msi-extract-' + [guid]::NewGuid().ToString('N') + '.log')
$path=(Resolve-Path -LiteralPath $path -ErrorAction Stop).Path
New-Item -ItemType Directory -Path $extract | Out-Null
try {
  $msiArgs=@('/a', ('"' + $path + '"'), ('TARGETDIR="' + $extract + '"'), '/qn', '/norestart', '/L*V', ('"' + $msiLog + '"'))
  $proc=Start-Process -FilePath (Join-Path $env:SystemRoot 'System32/msiexec.exe') -ArgumentList $msiArgs -Wait -PassThru
  if($proc.ExitCode -ne 0){$tail=if(Test-Path $msiLog){(Get-Content -LiteralPath $msiLog -Tail 30) -join ' ';}else{'No Windows Installer log was created.'};throw ('MSI administrative extraction failed: ' + $proc.ExitCode + '. Log: ' + $msiLog + ' ' + $tail)}
  $exe=Get-ChildItem -LiteralPath $extract -Filter 'cloudmeet.exe' -File -Recurse | Select-Object -First 1
  $asar=Get-ChildItem -LiteralPath $extract -Filter 'app.asar' -File -Recurse | Select-Object -First 1
  $icon=$false
  if($exe){$stream=[IO.File]::OpenRead($exe.FullName);try{$reader=New-Object IO.BinaryReader($stream);$icon=($reader.ReadUInt16() -eq 0x5A4D)}finally{$stream.Dispose()}}
  $payload=@(); if($extract){$payload=Get-ChildItem -LiteralPath $extract -File -Recurse | ForEach-Object { $_.FullName.Substring($extract.Length).TrimStart('\\','/') -replace '\\\\','/' }}
} finally { Remove-Item -LiteralPath $extract -Recurse -Force -ErrorAction SilentlyContinue }
Remove-Item -LiteralPath $msiLog -Force -ErrorAction SilentlyContinue
@{version=$version;architecture=$arch;files=@($files);shortcuts=@($shortcuts);components=@($components);directories=@($directories);services=@($services);customActions=@($actions);icons=@($iconRows);iconResource=$icon;payload=@($payload)} | ConvertTo-Json -Depth 6 -Compress`;
  const { stdout } = await exec('powershell.exe', ['-NoProfile', '-NonInteractive', '-EncodedCommand',
    Buffer.from(script, 'utf16le').toString('base64')], { windowsHide: true, maxBuffer: 4 * 1024 * 1024 });
  return JSON.parse(stdout.trim());
}

async function verifyNativeMsi(msiPath, expectedVersion, tools = {}) {
  if (!msiPath || !expectedVersion) throw new TypeError('MSI path and expected version are required');
  const inspect = tools.inspect || inspectWindowsMsi;
  const info = await inspect(msiPath);
  const actualVersion = String(info.version || '').replace(/\.0$/, '');
  if (actualVersion !== expectedVersion) throw new Error(`MSI version mismatch: expected ${expectedVersion}, got ${info.version}`);
  if (info.architecture !== 'x64') throw new Error(`MSI architecture must be x64, got ${info.architecture}`);

  const files = new Set((info.files || []).map(file => String(file).replaceAll('\\', '/').toLowerCase()));
  for (const required of ['cloudmeet.exe', 'app.asar']) {
    if (![...files].some(file => file === required || file.endsWith(`/${required}`))) {
      throw new Error(`MSI required client resource is missing: ${required}`);
    }
  }
  if (info.iconResource !== true) throw new Error('MSI required executable icon resource is missing');
  const payload = new Set((info.payload || []).map(file => String(file).replaceAll('\\', '/').toLowerCase()));
  for (const required of ['cloudmeet.exe', 'resources/app.asar']) {
    if (![...payload].some(file => file === required || file.endsWith(`/${required}`))) {
      throw new Error(`MSI extracted client payload is missing: ${required}`);
    }
  }
  const forbiddenVpnFile = /(^|\/)(?:openvpn[^/]*|[^/]*wintun[^/]*|tapinstall(?:\.exe)?|ovpn[^/]*|libcrypto-3-x64\.dll|libssl-3-x64\.dll)$/i;
  const vpnFiles = [...new Set([...files, ...payload])].filter(file => forbiddenVpnFile.test(file));
  const vpnServices = info.services || [];
  const vpnActions = (info.customActions || []).filter(name => /openvpn|vpnruntime|protectinstallroot|checkinstallversion/i.test(name));
  if (vpnFiles.length || vpnServices.length || vpnActions.length) {
    throw new Error(`MSI contains forbidden VPN installer payload: ${[...vpnFiles, ...vpnServices, ...vpnActions].join(', ')}`);
  }
  const directoryMap = new Map((info.directories || []).map(item => [item.directory, item]));
  const componentMap = new Map((info.components || []).map(item => [item.component, item.directory]));
  const startDirectory = (directoryId, ancestors = []) => {
    if (!directoryId || ancestors.includes(directoryId)) return '';
    const item = directoryMap.get(directoryId);
    if (!item) return directoryId;
    const leaf = String(item.defaultDir || '').split('|').at(-1).split(':').at(-1);
    return `${startDirectory(item.parent, [...ancestors, directoryId])}/${leaf}`;
  };
  const expectedShortcuts = [
    { directory: 'DesktopFolder', folder: 'desktop' },
    { directory: 'ProgramMenuFolder', folder: 'programs' },
  ];
  for (const { directory, folder } of expectedShortcuts) {
    const item = (info.shortcuts || []).find(shortcut => {
      if (!/cloudmeet/i.test(shortcut.name || '')) return false;
      const actualDirectory = shortcut.directory || componentMap.get(shortcut.component);
      const destination = startDirectory(actualDirectory).toLowerCase();
      const targetIsApp = /\[APPLICATIONROOTDIRECTORY\]cloudmeet\.exe/i.test(shortcut.target || '');
      return targetIsApp && (actualDirectory === directory || destination.includes(`/${folder}/`));
    });
    if (!item) {
      throw new Error(`MSI shortcut missing or has wrong target: ${directory}`);
    }
  }
  return { version: info.version, architecture: info.architecture, files: [...files],
    shortcuts: info.shortcuts, vpnPayloadAbsent: true };
}

module.exports = { verifyNativeMsi, inspectWindowsMsi };

if (require.main === module) {
  const [msiPath, version] = process.argv.slice(2);
  verifyNativeMsi(msiPath, version)
    .then(result => console.log(JSON.stringify(result)))
    .catch(error => { console.error(error.message); process.exitCode = 1; });
}
