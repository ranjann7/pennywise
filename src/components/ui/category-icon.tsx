import {
  Utensils,
  ShoppingBasket,
  Car,
  ShoppingBag,
  Film,
  Zap,
  GraduationCap,
  HeartPulse,
  Home,
  Plane,
  Repeat,
  Sparkles,
  TrendingUp,
  ArrowLeftRight,
  Wallet,
  CircleEllipsis,
  Tag,
} from 'lucide-react';

const ICON_MAP = {
  utensils: Utensils,
  'shopping-basket': ShoppingBasket,
  car: Car,
  'shopping-bag': ShoppingBag,
  film: Film,
  zap: Zap,
  'graduation-cap': GraduationCap,
  'heart-pulse': HeartPulse,
  home: Home,
  plane: Plane,
  repeat: Repeat,
  sparkles: Sparkles,
  'trending-up': TrendingUp,
  'arrow-left-right': ArrowLeftRight,
  wallet: Wallet,
  'circle-ellipsis': CircleEllipsis,
  tag: Tag,
} as const;

interface CategoryIconProps {
  icon: string;
  color?: string;
  className?: string;
  withContainer?: boolean;
}

export function CategoryIcon({
  icon,
  color = '#14b8a6',
  className = 'h-4 w-4',
  withContainer = false,
}: CategoryIconProps) {
  const IconComp = ICON_MAP[icon as keyof typeof ICON_MAP] ?? Tag;

  if (withContainer) {
    return (
      <span
        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border"
        style={{
          backgroundColor: `${color}1a`,
          borderColor: `${color}35`,
          color,
        }}
      >
        <IconComp className={className} />
      </span>
    );
  }

  return <IconComp className={className} style={{ color }} />;
}

