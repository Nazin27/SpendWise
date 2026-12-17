import React from 'react';
import {
  Utensils,
  ShoppingBag,
  Car,
  GraduationCap,
  Film,
  Receipt,
  HeartPulse,
  CircleEllipsis,
  Coffee,
  Plane,
  Home,
  Gift,
  Smartphone,
  BookOpen,
  Dumbbell,
  Tag,
  LucideIcon,
} from 'lucide-react';

const iconMap: Record<string, LucideIcon> = {
  Utensils,
  ShoppingBag,
  Car,
  GraduationCap,
  Film,
  Receipt,
  HeartPulse,
  CircleEllipsis,
  Coffee,
  Plane,
  Home,
  Gift,
  Smartphone,
  BookOpen,
  Dumbbell,
  Tag,
};

interface CategoryIconProps {
  iconName: string;
  className?: string;
}

export const CategoryIcon: React.FC<CategoryIconProps> = ({ iconName, className = 'w-4 h-4' }) => {
  const IconComponent = iconMap[iconName] || Tag;
  return <IconComponent className={className} />;
};

export const AVAILABLE_ICONS = [
  { name: 'Utensils', label: 'Food & Dining' },
  { name: 'ShoppingBag', label: 'Shopping' },
  { name: 'Car', label: 'Transport' },
  { name: 'GraduationCap', label: 'Education' },
  { name: 'Film', label: 'Entertainment' },
  { name: 'Receipt', label: 'Bills' },
  { name: 'HeartPulse', label: 'Healthcare' },
  { name: 'Coffee', label: 'Café & Snacks' },
  { name: 'Plane', label: 'Travel' },
  { name: 'Home', label: 'Home' },
  { name: 'Gift', label: 'Gifts' },
  { name: 'Smartphone', label: 'Electronics' },
  { name: 'BookOpen', label: 'Books' },
  { name: 'Dumbbell', label: 'Fitness' },
  { name: 'CircleEllipsis', label: 'Other' },
];
