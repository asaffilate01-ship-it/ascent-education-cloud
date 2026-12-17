#!/bin/bash
# Ubuntu, systemd, Node 24. Stage only. Never starts services or changes the network.
set -euo pipefail
plan=""
if [[ $# -gt 1 ]]; then
  [[ $# == 3 ]] || exit 2
  plan=$(realpath -- "$2")
fi
cd "$(dirname "$0")"
case "${1:---check}" in
 --check) ;;
 --install) [[ $EUID == 0 ]] || { echo 'Use sudo for installation'; exit 1; } ;;
 *) echo 'Choose --check or --install'; exit 1 ;;
esac
node -e 'if (Number(process.versions.node.split(".")[0]) < 24) throw Error("Node 24 required")'
units_selected="monitor radius video"
if [[ -n "$plan" ]]; then
  node plan.mjs "$plan" "$3"
  units_selected=$(node plan.mjs "$plan" "$3" --units)
  if [[ -z "$units_selected" ]]; then echo 'No connector for this host. Review manual tasks above.'; exit 0; fi
fi
selected() { [[ " $units_selected " == *" $1 "* ]]; }
for script in bridge video radius-hook plan preflight; do node --check "$script.mjs"; done
if [[ ${1:---check} == --check ]]; then
  tools=(npm systemctl)
  if selected video; then tools+=(ffmpeg); fi
  if selected radius; then tools+=(freeradius); fi
  for tool in "${tools[@]}"; do command -v "$tool" || echo "Missing $tool"; done
  echo 'Source syntax OK. Hardware, credentials and system services need separate testing.'
  exit 0
fi
export PATH=/usr/sbin:/usr/bin:/sbin:/bin
/usr/bin/node -e 'if (parseInt(process.versions.node)<24) process.exit(1)'
if selected video; then test -x /usr/bin/ffmpeg; fi
if selected radius; then getent group freerad >/dev/null; fi
dest=/opt/unipathway
cfg=/etc/unipathway
units=/etc/systemd/system
for path in "$dest" "$cfg" "$units"/unipathway-{monitor.service,video.service,monitor.timer}; do
  if [[ -e "$path" || -L "$path" ]]; then echo "Existing $path, stop for review"; exit 1; fi
done
# npm ci was run as the technician. Verify version before staging the trusted installation.
(cd runtime && /usr/bin/node -e 'if(require("./node_modules/postgres/package.json").version !== require("./package.json").dependencies.postgres) process.exit(1)')
install -d -m755 "$dest" "$dest/node_modules" "$cfg"
install -m644 bridge.mjs preflight.mjs "$dest/"
if selected video; then install -m644 video.mjs "$dest/"; fi
if selected radius; then install -m644 radius-hook.mjs "$dest/"; fi
cp -R runtime/node_modules/postgres "$dest/node_modules/"
chown -R root:root "$dest"
chmod -R u=rwX,go=rX "$dest"
if selected radius; then
install -m640 -g freerad /dev/null "$cfg/radius.env"
printf 'CAMPUS_DATABASE_URL=\nSTATION_KEY=\n' > "$cfg/radius.env"
fi
for svc in monitor video; do
  selected "$svc" || continue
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
if selected monitor; then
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
fi
systemctl daemon-reload
echo 'Staged only. Configure the selected protected environment files and follow commissioning instructions.'
