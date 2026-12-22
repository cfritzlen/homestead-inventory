# Builds the Porchlight test shell into out\porchlight-test.apk.
# Needs under %USERPROFILE%\android-build: jdk\ (a JDK 17) and sdk\ (Android build-tools and one platform).
# Install on the frame with: adb install -r out\porchlight-test.apk
# then: adb shell pm grant com.porchlight.shell android.permission.RECORD_AUDIO
#       adb shell pm grant com.porchlight.shell android.permission.ACCESS_COARSE_LOCATION
#       adb shell am start -n com.porchlight.shell/.MainActivity
# The porch page is taken from the repo as it is (porch.html + porch\), so there is one copy of the scene.
$ErrorActionPreference = 'Stop'
$here  = Split-Path -Parent $MyInvocation.MyCommand.Path
$repo  = Resolve-Path "$here\..\.."
$tools = "$env:USERPROFILE\android-build"
$jdk   = (Get-ChildItem "$tools\jdk" -Directory | Select-Object -First 1).FullName
$sdk   = "$tools\sdk"
$bt    = (Get-ChildItem "$sdk\build-tools" -Directory | Sort-Object Name | Select-Object -Last 1).FullName
$jar   = (Get-ChildItem "$sdk\platforms" -Directory | Sort-Object Name | Select-Object -Last 1).FullName + "\android.jar"
$out   = "$here\out"
function Run($exe, $argv) { & $exe @argv; if ($LASTEXITCODE -ne 0) { throw "$exe failed ($LASTEXITCODE)" } }

if (Test-Path $out) { Remove-Item $out -Recurse -Force -Confirm:$false }
$www = "$out\assets\www"
New-Item -ItemType Directory -Force $www, "$out\classes", "$out\dex" | Out-Null

# 1. The page: porch.html without the sign-in gate and the database, plus the scene files.
$html = Get-Content "$repo\porch.html" -Raw -Encoding UTF8
$html = [regex]::Replace($html, '(?s)<!-- AUTH_GATE -->.*?<script>Auth\.requireAuth\(\);</script>', '<!-- test build: no sign-in -->')
$html = $html.Replace('<script src="assets/voice.js"></script>', '<script src="frame-calm.js"></script><script src="frame-sound.js"></script><script src="frame-data.js"></script><script src="shell-stub.js"></script>').Replace('<script src="assets/porch-data.js"></script>', '')
if ($html -match 'Auth\.requireAuth|src="assets/') { throw 'porch.html changed shape: the test page still has the sign-in or database in it' }
[IO.File]::WriteAllText("$www\index.html", $html, (New-Object Text.UTF8Encoding $false))
Copy-Item "$here\www\shell-stub.js", "$here\www\frame-calm.js", "$here\www\frame-sound.js", "$here\www\frame-data.js" $www
foreach ($d in 'css', 'js', 'art', 'sample') { Copy-Item "$repo\porch\$d" "$www\porch\$d" -Recurse }
Get-ChildItem "$www\porch" -Recurse -Include '*.py', '__pycache__' -Force | Remove-Item -Recurse -Force -Confirm:$false

# 2. Package the manifest and the page.
Run "$bt\aapt2.exe" @('link', '-o', "$out\base.apk", '--manifest', "$here\AndroidManifest.xml", '-I', $jar,
    '--min-sdk-version', '23', '--target-sdk-version', '27', '--version-code', '1', '--version-name', 'test-0.1')

# 3. Compile the Java and turn it into Android's format.
$src = (Get-ChildItem "$here\src" -Recurse -Filter *.java).FullName
Run "$jdk\bin\javac.exe" (@('-source', '8', '-target', '8', '-Xlint:-options', '-cp', $jar, '-d', "$out\classes") + $src)
$classes = (Get-ChildItem "$out\classes" -Recurse -Filter *.class).FullName
Run "$jdk\bin\java.exe" (@('-cp', "$bt\lib\d8.jar", 'com.android.tools.r8.D8', '--lib', $jar, '--min-api', '23', '--output', "$out\dex") + $classes)

# 4. Add the code to the package, align and sign it (a throwaway test key kept outside the repo).
Add-Type -AssemblyName System.IO.Compression.FileSystem
$zip = [IO.Compression.ZipFile]::Open("$out\base.apk", 'Update')
[IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, "$out\dex\classes.dex", 'classes.dex') | Out-Null
# The page goes in here, not through aapt2: on Windows aapt2 names the files with backslashes and Android then cannot find them.
foreach ($f in Get-ChildItem "$out\assets" -Recurse -File) {
    $name = 'assets/' + $f.FullName.Substring("$out\assets\".Length).Replace('\', '/')
    [IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, $f.FullName, $name, 'NoCompression') | Out-Null
}
$zip.Dispose()
Run "$bt\zipalign.exe" @('-f', '4', "$out\base.apk", "$out\aligned.apk")
$ks = "$tools\porchlight-test.keystore"
if (-not (Test-Path $ks)) {
    Run "$jdk\bin\keytool.exe" @('-genkeypair', '-keystore', $ks, '-storepass', 'android', '-keypass', 'android', '-alias', 'test',
        '-keyalg', 'RSA', '-keysize', '2048', '-validity', '10000', '-dname', 'CN=Porchlight test')
}
Run "$jdk\bin\java.exe" @('-jar', "$bt\lib\apksigner.jar", 'sign', '--ks', $ks, '--ks-pass', 'pass:android', '--key-pass', 'pass:android',
    '--out', "$out\porchlight-test.apk", "$out\aligned.apk")
"built: $out\porchlight-test.apk ({0:N1} MB)" -f ((Get-Item "$out\porchlight-test.apk").Length / 1MB)
