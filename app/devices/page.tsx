import {
  getCommandHistory,
  getDevices,
  getFirmwareList,
  getTelemetryFeed,
} from "@/lib/api";
import { requireSessionOrRedirect } from "@/lib/auth";
import { DevicesClient } from "./devices-client";
import type { DeviceCommand, FirmwareRelease, IoTDevice, TelemetryItem } from "@/lib/types";

export default async function DevicesPage() {
  const session = await requireSessionOrRedirect();

  let devices: IoTDevice[] = [];
  let firmware: FirmwareRelease[] = [];
  let commands: DeviceCommand[] = [];
  let telemetry: TelemetryItem[] = [];

  try {
    devices = await getDevices(session.accessToken);
  } catch {
    devices = [];
  }
  try {
    firmware = await getFirmwareList(session.accessToken);
  } catch {
    firmware = [];
  }
  try {
    const data = await getCommandHistory(session.accessToken);
    commands = data.items;
  } catch {
    commands = [];
  }
  try {
    const data = await getTelemetryFeed(session.accessToken);
    telemetry = data.items;
  } catch {
    telemetry = [];
  }

  return (
    <DevicesClient
      initialDevices={devices}
      firmware={firmware}
      initialCommands={commands}
      telemetry={telemetry}
    />
  );
}
