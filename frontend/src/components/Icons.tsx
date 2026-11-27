import {
  Binary,
  BookOpen,
  Brain,
  Code,
  Cpu,
  Database,
  GitBranch,
  Globe,
  Infinity as InfinityIcon,
  Network,
  Sigma,
  Sparkles,
} from "lucide-react";

const map = {
  Binary,
  BookOpen,
  Brain,
  Code,
  Cpu,
  Database,
  GitBranch,
  Globe,
  Infinity: InfinityIcon,
  Microchip: Cpu,
  Network,
  Sigma,
  Sparkles,
} as const;

export function SubjectIcon({ name, className }: { name?: string; className?: string }) {
  const Icon = (name && name in map ? map[name as keyof typeof map] : BookOpen) as typeof BookOpen;
  return <Icon className={className} />;
}
