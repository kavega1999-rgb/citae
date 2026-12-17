import { createFileRoute } from "@tanstack/react-router";
import { PlatformAdmin } from "@/features/platform/platform-admin";

export const Route = createFileRoute("/superadmin")({
  head: () => ({ meta: [{ title: "Panel de control · Agendo" }, { name: "description", content: "Control de cuentas, negocios y acceso a Agendo." }, { name: "robots", content: "noindex" }, { property: "og:title", content: "Panel de control · Agendo" }, { property: "og:description", content: "Control de cuentas, negocios y acceso a Agendo." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: PlatformAdmin,
});
