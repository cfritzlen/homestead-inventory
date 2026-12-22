# Test tool: runs a line of script in the porch page on the frame, waits, then reports
# processor use, temperature and the page's own frame-rate lines.
#   .\measure.ps1 -Label "no twinkle" -Js "document.head.insertAdjacentHTML('beforeend','<style>...</style>')"
param([string]$Label = 'baseline', [string]$Js = '', [int]$Settle = 6, [string]$Device = '192.168.1.44:5555')
$adb = "$env:USERPROFILE\android-platform-tools\platform-tools\adb.exe"
$p = 'com.porchlight.shell'
if ($Js) {
    $b64 = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($Js))
    & $adb -s $Device shell "am start -n $p/.MainActivity --es js64 $b64" | Out-Null
}
Start-Sleep -Seconds $Settle
& $adb -s $Device logcat -c
$top = (& $adb -s $Device shell "top -n 4 -d 3 -b | grep $p" 2>$null) | ForEach-Object { ($_ -split '\s+' | Where-Object { $_ })[8] }
$cpu = ($top | Select-Object -Skip 1 | ForEach-Object { [double]$_ } | Measure-Object -Average).Average
$temp = [int](& $adb -s $Device shell "cat /sys/class/thermal/thermal_zone0/temp") / 1000
$fps = (& $adb -s $Device logcat -d -s PorchConsole:V | Where-Object { $_ -match 'PORCHFPS ([\d.]+)' } | ForEach-Object { $Matches[1] }) -join ' '
"{0,-28} cpu {1,5:N0}% of 400   temp {2,4:N0} C   fps {3}" -f $Label, $cpu, $temp, $fps
