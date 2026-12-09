import {
  Baby, Bike, Dumbbell, Factory, Gem, Laptop, PawPrint, Shirt, ShoppingBasket,
  Smartphone, Sofa, Sparkles, Sprout, Ticket, Tag, type LucideIcon,
} from "lucide-react";

/** Lucide stand-ins until each category gets its low-poly 3D icon (Phase 4). */
const ICONS: Record<string, LucideIcon> = {
  Baby, Bike, Dumbbell, Factory, Gem, Laptop, PawPrint, Shirt, ShoppingBasket,
  Smartphone, Sofa, Sparkles, Sprout, Ticket,
};

export function CategoryIcon({ name, className }: { name?: string | null; className?: string }) {
  const Icon = (name && ICONS[name]) || Tag;
  return <Icon className={className} />;
}
