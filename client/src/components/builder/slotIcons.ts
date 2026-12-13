import {
  Armchair, BatteryCharging, Box, CircuitBoard, Cpu, Disc3, Fan, Gamepad2, HardDrive,
  Headphones, Keyboard, MemoryStick, Monitor, Zap, type LucideIcon,
} from 'lucide-react';

// The picture on an empty slot, so the loadout reads at a glance
export const SLOT_ICONS: Record<string, LucideIcon> = {
  console: Gamepad2,
  controller: Gamepad2,
  game: Disc3,
  headset: Headphones,
  storage: HardDrive,
  charger: BatteryCharging,
  cpu: Cpu,
  motherboard: CircuitBoard,
  memory: MemoryStick,
  gpu: Fan,
  ssd: HardDrive,
  psu: Zap,
  case: Box,
  monitor: Monitor,
  keyboard: Keyboard,
  chair: Armchair,
};
