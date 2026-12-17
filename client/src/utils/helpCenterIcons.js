import {
  BookOpen,
  CircleHelp,
  CreditCard,
  FileText,
  Headphones,
  RotateCcw,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Store,
  TicketPercent,
  Truck,
  UserCheck,
} from "lucide-react";

export const HELP_ICON_MAP = {
  UserCheck,
  ShoppingBag,
  TicketPercent,
  CreditCard,
  Truck,
  RotateCcw,
  Store,
  ShieldCheck,
  CircleHelp,
  BookOpen,
  FileText,
  Headphones,
  Sparkles,
};

export const HELP_ICON_OPTIONS = Object.keys(HELP_ICON_MAP);

export function resolveHelpCategoryIcon(iconName) {
  return HELP_ICON_MAP[iconName] || CircleHelp;
}
