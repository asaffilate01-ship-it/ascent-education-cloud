"""Run once per minute on a Linux host with one policy-routed interface per carrier."""
import concurrent.futures
import ipaddress
import os
import re
import subprocess
import statistics

CARRIERS = {"STORM": "StormFiber", "PTCL": "PTCL Flash Fiber", "LTE": "LTE"}


def measure(interface, target):
    if not re.fullmatch(r"[a-zA-Z0-9][a-zA-Z0-9_.-]{0,14}", interface):
        raise ValueError("Invalid network interface")
    address = ipaddress.IPv4Address(target)
    if not address.is_global or address.is_multicast:
        raise ValueError("Use an approved external health endpoint")
    response = subprocess.run(
        ["ping", "-n", "-I", interface, "-c", "5", "-W", "2", str(address)],
        capture_output=True, text=True, env={**os.environ, "LC_ALL": "C"}, timeout=15,
    )
    if response.returncode not in [0, 1] or "5 packets transmitted" not in response.stdout:
        raise RuntimeError("Probe failed to run")
    times = [float(t) for t in re.findall(r"time[=<]([0-9.]+) ms", response.stdout)]
    if len(times) > 5 or (response.returncode == 0 and not times):
        raise RuntimeError("Invalid ping output")
    return round(statistics.median(times)) if times else None, 100 - 20 * len(times)


def report(key):
    interface = os.environ.get(key + "_IFACE")
    if not interface:
        return
    latency, loss = measure(interface, os.environ[key + "_TARGET"])
    # SQL contains only the fixed carrier name and parsed integers. The login selects the centre.
    command = f"select public.uni_report_link('{CARRIERS[key]}',{latency if latency is not None else 'NULL'},{loss})"
    subprocess.run(["psql", "-X", "-w", "-q", "-v", "ON_ERROR_STOP=1", "-c", command],
                   check=True, timeout=15, env={**os.environ, "PGSSLMODE": "verify-full"})


if __name__ == "__main__":
    interfaces = [os.environ[key+"_IFACE"] for key in CARRIERS if os.environ.get(key+"_IFACE")]
    if not interfaces or len(set(interfaces)) != len(interfaces):
        raise ValueError("Provide distinct policy-routed interfaces")
    with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:
        list(pool.map(report, CARRIERS))
