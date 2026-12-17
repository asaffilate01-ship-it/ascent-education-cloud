# UniPathway Jhelum technician kit

Use the matching PR 531 application and review JHELUM-CAMPUS-ACCESS.md first. The kit has no credentials, student records or live settings. The dashboard and labs run in the browser. Choose local, hybrid or cloud placement below before installing. Use only trusted copies and inspect the scripts before privileged installation.

## Prepare one station

On Windows 11 with App Installer, run PowerShell under the intended account. Start with the audit. Add -Install to install missing applications and create role-specific links. Follow local signing policy. Repeat for Trading, Tech or Language on the corresponding PCs.

```powershell
.\Setup-Classroom.ps1 -Station Tutor
.\Setup-Classroom.ps1 -Station Tutor -Install
```

Use one computer for each independent touchscreen unless it has a suitable Windows module. Connect HDMI and USB touch, camera, audio and Ethernet. Calibrate each display. Test the correct display in OBS with the UniPathway profile, UniPathway scene collection and Lesson scene. Set a private destination. Run Start-Lesson.ps1 only after checking the recording notice and preview. Stop in OBS and verify audio, picture and restricted file access. No automatic upload. Use demo accounts for the trading floor. Do not share teacher credentials. Remote learners use the same authorised browser routes and do not need access to the centre LAN.

## Stage each selected Ubuntu server

Use systemd, /usr/bin/node 24 LTS and npm. Add FFmpeg on video hosts and FreeRADIUS 3 with group freerad on authentication hosts. Run these commands from the directory containing install-server.sh. Keep the source and runtime directory private to the installer. A managed database must allow isolated direct TLS logins. If unavailable, leave the connectors offline. Never substitute a privileged project key.

```bash
bash install-server.sh --check
npm ci --prefix runtime --ignore-scripts --no-audit --no-fund
sudo bash install-server.sh --install
```

Installation stages only selected connectors and empty configuration under /etc/unipathway. Install and configure OPNsense on its own firewall, Omada Controller and MediaMTX separately. Keep DVR, controller and management interfaces private. Use a trusted TLS proxy for video. Do not expose RTSP on the internet.

Have the database operator review the forward SQL in the repository. After installation of the campus schemas, inspect inherited PUBLIC grants across the database and reject any unwanted access. Provision three new direct logins and review scripts/activation/bind-jhelum-connectors.sql with the approved centre UUID. Confirm session_user and verify negative permissions for each login before setting CAMPUS_DATABASE_URL in its own environment file. Use a DNS hostname and percent-encoded credentials. Keep environment files outside source control. Do not copy them into support tickets.

- monitor.env uses jhelum_monitor. Use read-only credentials and single-quote the OMADA_MACS JSON. Compare gateway names and AP identifiers with the controller. After acceptance enable unipathway-monitor.timer and check dashboard freshness.
- video.env uses jhelum_media. Set the tenant UUID, HTTPS media origin and a random gateway token shared only with the approved edge function. Restrict /issue to the trusted issuer. Verify live view, expiry, denial and revocation before enabling unipathway-video.service. Playback needs a separate provider.
- radius.env uses jhelum_radius and a persistent random STATION_KEY of at least 32 bytes. Keep access limited to root and freerad. Rotating the key invalidates station matching. Plan for lease expiry.

## Wi-Fi integration boundary

For the pilot, have the network administrator configure separate FreeRADIUS 3 exec instances using the following pattern. This fragment alone does not authenticate devices.

```
exec campus_certificate {
  wait = yes
  program = "/usr/bin/node /opt/unipathway/radius-hook.mjs certificate"
  input_pairs = request
  output_pairs = reply
  shell_escape = no
  timeout = 8
}
```

Only call this instance in the final successful EAP-TLS post-auth path. Validate the client chain, revocation and unique institutional email SAN. Clear request Tmp-String-0 and set it exclusively from that verified SAN. Reject resumed sessions without equivalent verified identity. Never map User-Name to that field. Require a trusted NAS and Calling-Station-Id. Reject every failure, timeout or incomplete reply, with no default VLAN fallback.

For a dedicated protected guest portal use a separate instance with fixed action guest and server-side User-Name and User-Password. Disable password and request logging. Handle retries before consuming a pass. For accounting use action stop only on authenticated Accounting-Stop with the original Class and station ID. Omit output_pairs for stop. Confirm attribute encoding and the controller's accounting support on site. Use freeradius -XC before a pilot. Test real-time latency, reauthentication, disconnection and stale lease recovery before relying on the device limit.

Keep both ISP routers on separate WAN ports and wire each additional AP to a managed PoE trunk. Test isolation on the same AP, across APs and against wired devices over IPv4 and IPv6. Check the third login fails, guests expire at 90 minutes and a revoked guard loses the stream. Keep a separate local management path during cutover. Stop the timer and video service and disable the pilot SSID if any test fails.

## Choose a deployment

Use one plan on both hosts. The owner can export campus-plan.json from /security once the centre permissions and interface are active. The same choices are available now in the three examples. Never store credentials in the plan.

| File | Centre | Cloud VPS |
|---|---|---|
| local.json | Monitor, RADIUS, Omada and video | No server connectors |
| hybrid.json | RADIUS and video | Monitor and Omada |
| cloud.json | Firewall and DVR only, plus classroom equipment | Monitor, RADIUS, Omada and video |

The application and permission database remain hosted in every profile. Local RADIUS needs database connectivity for new admissions. There is no offline authorisation cache. A direct isolated PostgreSQL login must be available for each connector. Verify support with the hosted database provider before purchasing hosting.

Run both previews before installation. On a clean target install only the selected host. Commands without a plan retain the original local installation. The monitor, radius hook and relay are staged by the script. Follow the printed manual tasks for separately supplied packages and network commissioning. No service starts automatically.

```bash
bash install-server.sh --check hybrid.json centre
bash install-server.sh --check hybrid.json cloud
npm ci --prefix runtime --ignore-scripts --no-audit --no-fund
sudo bash install-server.sh --install hybrid.json cloud
```

1. Terminate a private WireGuard tunnel between OPNsense and the VPS. Restrict routes to the required hosts. Keep student and guest traffic off the tunnel. Test both ISPs and confirm the VPN reconnects after failover. Follow https://docs.opnsense.org/manual/how-tos/wireguard-s2s.html for peer and route setup.
2. Use private firewall API and Omada endpoints with trusted certificates. Adopt devices over the VPN using the controller version's supported discovery method. Keep a controller backup and one controller per device. Allow only known NAS addresses to the RADIUS host over the private path. Test accounting, expiry, latency and certificate failure.
3. Run MediaMTX on the selected video host. Bind its RTSP listener to loopback and configure the 16 private recorder sources dvr1_ch01 through dvr1_ch16 with sourceOnDemand enabled. Use the DVR's verified H.264 substream paths and a restricted viewer login. See https://mediamtx.org/docs/features/proxy. For cloud relay, route only the permitted source traffic via VPN. Keep recording on the DVR. Test concurrent streams against measured upload speeds. No DVR port forwarding.
4. To change sites, back up configuration and stage a clean replacement with the same plan. Disable the old timer, issuer and hook before switching. Keep one active writer per service. Test a single VLAN, camera and AP. Roll back to the isolated old service if validation fails. Never allow connections on a failed policy check.

## Trading tutor wall

Six independent room PCs plus one tutor workstation drive nine TCL displays. Add a separate firewall appliance. Require the supplier to demonstrate three simultaneous 3840 × 2160 outputs at 60 Hz, three independent USB touch returns and OBS capture under load. A fourth private monitor requires a fourth supported output. The kit assumes the three displays work as one Windows extended desktop. A splitter duplicates the picture. Confirm all frames can map separately before ordering the remaining equipment.

```powershell
.\Setup-Classroom.ps1 -Station Tutor -Plan .\hybrid.json -TradingWall
.\Setup-Classroom.ps1 -Station Tutor -Plan .\hybrid.json -TradingWall -Install
```

Use Win+P and Extend. Arrange screens left to right and identify them. In Tablet PC Settings use Setup, touch the requested screen and skip the others with Enter. Verify each corner and test after restart. Open /classroom-screen for tutors or /student/trading-lab for learners. Open the three practice windows, drag them into place and maximise. The windows share one in-memory exercise on this PC. Other PCs have independent exercises. Keep the source tab open. Closing all views leaves the exercise in that tab. Stop recording before returning to an administrative view. Use a private device for any roster or marks. Never record the full desktop with private data visible. On a phone or restricted browser use the single-page simulation.

Browser board and language options use existing UniPathway routes. Web documents and uploading recorded lessons require separate approved providers. OBS remains local. The Windows script never publishes recordings.
