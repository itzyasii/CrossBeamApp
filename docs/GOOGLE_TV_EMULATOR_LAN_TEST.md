# Physical phone → Google TV emulator (Windows)

Android Emulator has its own virtual network (typically 10.0.2.x). A physical phone cannot dial the guest address merely because the phone and Windows host use the same router. Wireless ADB to a phone is independent of the CrossBeam TCP listener (53545).

Use the debug Android build from this repository. The debug emulator can explicitly advertise the Windows host's private LAN IPv4 address in its pairing QR code. This override is ignored on physical Android devices and non-debuggable builds; the normal same-subnet validation and expiring QR token handshake remain in place. This procedure is for QR pairing, not multicast/NSD discovery across NAT.

1. Rebuild/install the Android debug APK on the TV emulator. Confirm CrossBeam is open.
2. Identify your Windows Ethernet IPv4 address using `ipconfig`. Replace the example address below with the actual reachable host address. Run the following in an elevated PowerShell (administrator) with ADB on PATH:

```powershell
$TV = "emulator-5554"
$LAN = "192.168.100.9" # Replace with your PC's Ethernet IPv4
adb -s $TV emu redir add tcp:53545:53545
adb -s $TV emu redir list
netsh interface portproxy add v4tov4 listenaddress=$LAN listenport=53545 connectaddress=127.0.0.1 connectport=53545
New-NetFirewallRule -DisplayName "CrossBeam TV emulator test" -Direction Inbound -Action Allow -Protocol TCP -LocalAddress $LAN -LocalPort 53545 -RemoteAddress LocalSubnet -Profile Private
adb -s $TV shell "run-as com.crossbeam.app sh -c 'echo $LAN > files/debug-pairing-host'"
adb -s $TV shell run-as com.crossbeam.app cat files/debug-pairing-host
adb -s $TV shell am force-stop com.crossbeam.app
```

Reopen CrossBeam on TV, generate a fresh QR, scan from the physical phone, and accept the incoming transfer. Use a trusted private network only. The Android transport currently has an existing encryption backlog; do not expose the forwarding port to the internet. If the firewall rule does not apply, check that Ethernet is classified Private and the phone is not isolated on a guest Wi-Fi network. Do not disable Windows Firewall.

Verify `adb -s $TV emu redir list` and `netsh interface portproxy show all`. If emulator redirection already listens on the LAN address, an extra portproxy may be unnecessary; inspect `Get-NetTCPConnection -LocalPort 53545 -State Listen` before adding it. Windows portproxy requires the IP Helper service. A TCP probe only confirms reachability, not pairing or successful file transfer.

Cleanup after testing, using the same values for $TV and $LAN:

```powershell
adb -s $TV shell run-as com.crossbeam.app rm -f files/debug-pairing-host
adb -s $TV emu redir del tcp:53545
netsh interface portproxy delete v4tov4 listenaddress=$LAN listenport=53545
Remove-NetFirewallRule -DisplayName "CrossBeam TV emulator test"
```

If the emulator is restarted, check that its redirection is still present; refresh the override and portproxy if the host IPv4 address changes.
