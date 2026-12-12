import {
  ArrowUpDown,
  Check,
  ChevronLeft,
  FolderGit2,
  Link,
  Lock,
  Package,
  RotateCcw,
  Snowflake,
  Vibrate,
  VibrateOff,
  Volume2,
  VolumeX,
} from 'lucide-react';

// Lucide icons with the game's defaults. Color comes from currentColor.
const base = { className: 'icon', strokeWidth: 2.4, 'aria-hidden': true } as const;

export const BackIcon = () => <ChevronLeft {...base} />;
export const RestartIcon = () => <RotateCcw {...base} />;
export const LockIcon = () => <Lock {...base} strokeWidth={2.2} />;
export const CheckIcon = () => <Check {...base} strokeWidth={3} />;
export const IceIcon = () => <Snowflake {...base} />;
export const LinkIcon = () => <Link {...base} />;
export const SwapIcon = () => <ArrowUpDown {...base} />;
export const CrateIcon = () => <Package {...base} />;
export const SoundIcon = ({ on }: { on: boolean }) => {
  const Icon = on ? Volume2 : VolumeX;
  return <Icon {...base} strokeWidth={2.2} />;
};
export const VibrateIcon = ({ on }: { on: boolean }) => {
  const Icon = on ? Vibrate : VibrateOff;
  return <Icon {...base} strokeWidth={2.2} />;
};

export const RepoIcon = () => <FolderGit2 size={18} strokeWidth={2.2} aria-hidden />;
