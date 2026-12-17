#!/bin/bash
# Ubuntu, systemd, Node 24. Stage only. Never starts services or changes the network.
set -euo pipefail
cd "$(dirname "$0")"
case "${1:---check}" in
 --check) ;;
 --install) [[ $EUID == 0 ]] || { echo 'Use sudo for installation'; exit 1; } ;;
 *) echo 'Choose --check or --install'; exit 1 ;;
esac
node -e 'if (Number(process.versions.node.split(".")[0]) < 24) throw Error("Node 24 required")'
for script in bridge video radius-hook; do node --check "$script.mjs"; done
if [[ ${1:---check} == --check ]]; then
  for tool in npm ffmpeg freeradius systemctl; do command -v "$tool" || echo "Missing $tool"; done
  echo 'Source syntax OK. Hardware, credentials and system services need separate testing.'
  exit 0
fi
export PATH=/usr/sbin:/usr/bin:/sbin:/bin
/usr/bin/node -e 'if (parseInt(process.versions.node)<24) process.exit(1)'
test -x /usr/bin/ffmpeg
getent group freerad >/dev/null
dest=/opt/unipathway
cfg=/etc/unipathway
units=/etc/systemd/system
for path in "$dest" "$cfg" "$units"/unipathway-{monitor.service,video.service,monitor.timer}; do
  if [[ -e "$path" || -L "$path" ]]; then echo "Existing $path, stop for review"; exit 1; fi
done
# npm ci was run as the technician. Verify version before staging the trusted installation.
(cd runtime && /usr/bin/node -e 'if(require("./node_modules/postgres/package.json").version !== require("./package.json").dependencies.postgres) process.exit(1)')
install -d -m755 "$dest" "$dest/node_modules" "$cfg"
install -m644 bridge.mjs video.mjs radius-hook.mjs "$dest/"
cp -R runtime/node_modules/postgres "$dest/node_modules/"
chown -R root:root "$dest"
chmod -R u=rwX,go=rX "$dest"
install -m640 -g freerad /dev/null "$cfg/radius.env"
printf 'CAMPUS_DATABASE_URL=\nSTATION_KEY=\n' > "$cfg/radius.env"
for svc in monitor video; do
  install -m600 /dev/null "$cfg/$svc.env"
  echo CAMPUS_DATABASE_URL= > "$cfg/$svc.env"
  if [[ $svc == monitor ]]; then
    printf '%s=\n' OPN_ORIGIN OPN_KEY OPN_SECRET PTCL_GATEWAY STORM_GATEWAY OMADA_ORIGIN OMADA_ID OMADA_SITE OMADA_CLIENT OMADA_SECRET OMADA_MACS >> "$cfg/$svc.env"
    run='bridge.mjs monitor'
    kind=oneshot
    target=''
  else
    printf '%s=\n' CAMPUS_ID CCTV_GATEWAY_TOKEN MEDIA_ORIGIN >> "$cfg/$svc.env"
    run=video.mjs
    kind=simple
    target=$'[Install]\nWantedBy=multi-user.target'
  fi
  cat > "$units/unipathway-$svc.service" <<UNIT
[Unit]
Description=UniPathway $svc
After=network-online.target
[Service]
Type=$kind
DynamicUser=yes
NoNewPrivileges=yes
ProtectSystem=strict
ProtectHome=yes
PrivateTmp=yes
PrivateDevices=yes
CapabilityBoundingSet=
EnvironmentFile=$cfg/$svc.env
ExecStart=/usr/bin/node $dest/$run
$target
UNIT
done
cat > "$units/unipathway-monitor.timer" <<'UNIT'
[Unit]
Description=UniPathway health poll
[Timer]
OnActiveSec=10s
OnUnitActiveSec=60s
AccuracySec=2s
[Install]
WantedBy=timers.target
UNIT
systemctl daemon-reload
echo 'Staged only. Configure the three protected environment files and follow commissioning instructions.'
