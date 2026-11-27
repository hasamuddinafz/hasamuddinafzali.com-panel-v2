import {
  ArrowRightLeft,
  BriefcaseBusiness,
  FileText,
  Image,
  Inbox,
  LayoutDashboard,
  ListTree,
  NotebookPen,
  ScrollText,
  Settings,
  ShieldCheck,
  Trash2,
  UserRound,
  Users,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import type { LinkProps } from "@tanstack/react-router";

export type NavEntry = {
  label: string;
  icon: LucideIcon;
  link: Pick<LinkProps, "to" | "params">;
  ownerOnly?: boolean;
};

export const navigation: { title: string; items: NavEntry[] }[] = [
  {
    title: "Overview",
    items: [
      { label: "Dashboard", icon: LayoutDashboard, link: { to: "/" } },
      { label: "Messages", icon: Inbox, link: { to: "/messages" } },
    ],
  },
  {
    title: "Content",
    items: [
      { label: "Posts", icon: NotebookPen, link: { to: "/posts" } },
      { label: "Projects", icon: BriefcaseBusiness, link: { to: "/projects" } },
      { label: "Media", icon: Image, link: { to: "/media" } },
      { label: "CV", icon: UserRound, link: { to: "/cv" } },
      { label: "Now page", icon: FileText, link: { to: "/pages/$key", params: { key: "now" } } },
      { label: "Uses page", icon: Wrench, link: { to: "/pages/$key", params: { key: "uses" } } },
      { label: "About page", icon: FileText, link: { to: "/pages/$key", params: { key: "about" } } },
    ],
  },
  {
    title: "Settings",
    items: [
      { label: "Site settings", icon: Settings, link: { to: "/settings" }, ownerOnly: true },
      { label: "Navigation", icon: ListTree, link: { to: "/settings/navigation" }, ownerOnly: true },
      { label: "Redirects", icon: ArrowRightLeft, link: { to: "/settings/redirects" }, ownerOnly: true },
      { label: "Users", icon: Users, link: { to: "/settings/users" }, ownerOnly: true },
      { label: "Security", icon: ShieldCheck, link: { to: "/settings/security" } },
      { label: "Audit log", icon: ScrollText, link: { to: "/audit-log" }, ownerOnly: true },
      { label: "Trash", icon: Trash2, link: { to: "/trash" } },
    ],
  },
];
