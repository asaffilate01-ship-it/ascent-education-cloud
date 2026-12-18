import { NAV_CONFIG } from '@/components/layout/DashboardSidebar';
import { workspaceCatalog } from '@/lib/workspaceCatalog';
import { Grid2X2 } from 'lucide-react';
import type { UserRole } from '@/types/platform';

/** Combine the two existing navigation sources for the verified active role only. */
export function searchNavigation(role?: UserRole) {
  if (!role) return [];
  const pages = new Map<string, {path:string;label:string;section:string;icon:React.ElementType;keywords:string}>();
  for (const section of NAV_CONFIG[role] || []) {
    for (const item of section.items) {
      if (!pages.has(item.path)) pages.set(item.path, {...item,section:section.title || 'Workspace',keywords:''});
    }
  }
  for (const group of workspaceCatalog[role] || []) {
    for (const item of group.items) {
      const page = pages.get(item.to);
      if (page) page.keywords += ' ' + [item.label,group.title,item.description].join(' ');
      else pages.set(item.to,{path:item.to,label:item.label,section:group.title,icon:Grid2X2,keywords:item.description});
    }
  }
  return [...pages.values()];
}
