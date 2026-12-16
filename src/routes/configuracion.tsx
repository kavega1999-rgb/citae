import { createFileRoute } from "@tanstack/react-router";
import { AdminPage, pageHead } from "@/components/citae-shell";
export const Route = createFileRoute("/configuracion")({ validateSearch: (search: Record<string, unknown>): { tema?: string } => typeof search['tema'] === 'string' ? { tema: search['tema'] } : {}, head: () => pageHead("Negocio", "Identidad e información de tu negocio en Agendo."), component: Configuracion });
function Configuracion() { const { tema } = Route.useSearch(); return <AdminPage view="Configuración" businessTab={tema} />; }