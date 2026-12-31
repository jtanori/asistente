import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Briefcase,
  Building2,
  CheckCircle2,
  ChevronDown,
  Clock,
  Home,
  Map as MapIcon,
  MessageCircle,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { buildWhatsAppLink } from "@/lib/marketing-demo";

const demoMessage = "Hola, quiero conocer Wasistant.";
const pricingMessage = "Hola, quiero información sobre precios de Wasistant.";
const teamMessage = "Hola, quiero hablar con el equipo de Wasistant.";

const benefits = [
  {
    icon: Clock,
    title: "Tus clientes reciben atención incluso cuando tu equipo está ocupado",
    body: "Cada consulta sobre horarios, ubicación o menú recibe respuesta clara al instante, durante el servicio o fuera de horario.",
  },
  {
    icon: BookOpen,
    title: "Responde utilizando la información real de tu negocio",
    body: "Utiliza únicamente los precios, servicios y políticas que aprobaste, evitando promesas falsas o respuestas genéricas.",
  },
  {
    icon: Users,
    title: "Cuando hace falta una persona, sabe cuándo involucrarla",
    body: "Solicitudes de reserva, alergias o casos especiales pasan directo a tu bandeja para que una persona atienda y confirme.",
  },
] as const;

const industries = [
  {
    title: "Hoteles y hospitalidad",
    body: "Información de check-in, amenidades, políticas del hotel, cómo llegar y dudas frecuentes de huéspedes.",
    icon: Building2,
    image: "/marketing/hotel-reception.jpg",
    alt: "Recepción de hotel boutique",
  },
  {
    title: "Rentas vacacionales",
    body: "Detalles de la propiedad, instrucciones de llegada, amenidades y solicitudes de huéspedes en español o inglés.",
    icon: Home,
    image: "/marketing/vacation-rental-terrace.jpg",
    alt: "Terraza de renta vacacional frente al mar",
  },
  {
    title: "Tours y experiencias",
    body: "Información de recorridos, horarios de salida, requisitos y captura de solicitudes para grupos.",
    icon: MapIcon,
    image: "/marketing/tour-boat.jpg",
    alt: "Excursión en lancha al atardecer",
  },
  {
    title: "Agencias y servicios",
    body: "Información de servicios, consultas de clientes y captura estructurada de nuevos proyectos.",
    icon: Briefcase,
    image: "/marketing/services-studio.jpg",
    alt: "Estudio de servicios profesionales",
  },
] as const;

const steps = [
  {
    number: "01.",
    title: "Conocemos tu negocio",
    body: "Reunimos tu información, servicios, horarios, políticas y preferencias de atención.",
  },
  {
    number: "02.",
    title: "Configuramos y probamos",
    body: "Personalizamos Wasistant y revisamos contigo cómo responde a tus clientes.",
  },
  {
    number: "03.",
    title: "Empieza a atender",
    body: "Una vez listo, Wasistant comienza a atender conversaciones y apoyar a tu equipo.",
  },
] as const;

const activeRules = [
  {
    title: "Alergias y temas médicos",
    detail: "Traspaso obligatorio a persona",
    tone: "text-primary",
  },
  {
    title: "Cambios o cancelaciones",
    detail: "Escala al equipo del negocio",
    tone: "text-primary",
  },
  {
    title: "Reservaciones",
    detail: "Registra solicitud, no confirma solo",
    tone: "text-brand-terracotta-soft-foreground",
  },
] as const;

const faqs = [
  {
    question: "¿Puedo conectar mi número actual de WhatsApp Business?",
    answer:
      "Sí. Revisamos contigo tu número actual y te acompañamos en todo el proceso para conectarlo correctamente con WhatsApp Business y Meta.",
  },
  {
    question: "¿Cómo es el acompañamiento durante la implementación?",
    answer:
      "Nuestro equipo hace la configuración contigo: recopilamos tu información oficial, definimos reglas de escalación y probamos conversaciones en el simulador antes de activar.",
  },
  {
    question: "¿Wasistant confirma reservaciones por sí solo?",
    answer:
      "No. Registra la solicitud con todos los detalles y la entrega a tu equipo para que tú confirmes manualmente según tu disponibilidad real.",
  },
  {
    question: "¿Qué pasa si no sabe una respuesta?",
    answer:
      "No inventa datos ni precios. Lo comunica con claridad y escala la conversación a una persona de tu equipo.",
  },
  {
    question: "¿Puedo tomar una conversación manualmente?",
    answer:
      "Sí. Desde la bandeja del negocio puedes intervenir en cualquier chat, responder directamente y devolverlo al asistente cuando termines.",
  },
  {
    question: "¿Cómo atiende en español e inglés?",
    answer:
      "Detecta el idioma automáticamente en cada mensaje y puede cambiar entre español e inglés dentro de la misma conversación manteniendo el contexto.",
  },
  {
    question: "¿Cómo funciona el cobro de Wasistant?",
    answer:
      "Es una sola solución compuesta por una implementación inicial de pago único más una suscripción mensual por el servicio continuo. Solicita información de precios con nuestro equipo.",
  },
] as const;

const sectionPad = "px-4 sm:px-8";
const sectionContainer = "mx-auto w-full max-w-7xl";
const sectionNarrow = "mx-auto w-full max-w-4xl";

function WhatsAppExternalLink({
  href,
  children,
  className,
  variant = "primary",
}: {
  href: string | null;
  children: React.ReactNode;
  className?: string;
  variant?: "primary" | "outline" | "light-outline";
}) {
  if (!href) return null;
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-lg px-6 py-3 text-base font-semibold transition-colors",
        variant === "primary" &&
          "bg-primary text-primary-foreground shadow-sm hover:bg-primary-hover",
        variant === "outline" &&
          "border border-border bg-card text-foreground hover:bg-muted",
        variant === "light-outline" &&
          "border border-background/40 bg-foreground/45 text-background hover:bg-foreground/65",
        className,
      )}
    >
      {children}
    </a>
  );
}

export function MarketingLandingPage({
  demoWhatsAppNumber,
}: {
  demoWhatsAppNumber?: string | null;
}) {
  const demoHref = buildWhatsAppLink(demoWhatsAppNumber, demoMessage);
  const pricingHref = buildWhatsAppLink(demoWhatsAppNumber, pricingMessage);
  const teamHref = buildWhatsAppLink(demoWhatsAppNumber, teamMessage);

  return (
    <div
      lang="es"
      data-slot="marketing-landing"
      className="min-h-screen bg-background text-foreground antialiased"
    >
      <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur">
        <div
          className={cn(
            "flex min-h-20 flex-wrap items-center justify-between gap-x-6 gap-y-3 py-3 lg:flex-nowrap",
            sectionContainer,
            sectionPad,
          )}
        >
          <Link
            href="/"
            className="inline-flex items-center gap-2.5 rounded-lg px-1 py-1 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
          >
            <span
              aria-hidden="true"
              className="flex size-8 items-center justify-center rounded-lg bg-primary text-base font-bold text-primary-foreground"
            >
              ✦
            </span>
            <span className="text-2xl font-bold tracking-tight text-foreground">
              Wasistant
            </span>
          </Link>

          <nav
            aria-label="Navegación principal"
            className="order-3 flex w-full items-center gap-5 overflow-x-auto text-sm font-medium text-muted-foreground lg:order-none lg:w-auto lg:justify-center"
          >
            <a href="#producto" className="whitespace-nowrap transition-colors hover:text-foreground">
              Producto
            </a>
            <a href="#tipos-de-negocio" className="whitespace-nowrap transition-colors hover:text-foreground">
              Tipos de negocio
            </a>
            <a href="#como-funciona" className="whitespace-nowrap transition-colors hover:text-foreground">
              Cómo funciona
            </a>
            <a href="#seguridad" className="whitespace-nowrap transition-colors hover:text-foreground">
              Seguridad
            </a>
            <a href="#preguntas" className="whitespace-nowrap transition-colors hover:text-foreground">
              Preguntas frecuentes
            </a>
          </nav>

          <div className="flex shrink-0 items-center gap-3">
            <Link
              href="/login"
              className="rounded-md px-2 py-2 text-sm font-medium text-foreground transition-colors hover:text-primary-hover"
            >
              Iniciar sesión
            </Link>
            <a
              href="#demo-whatsapp"
              className={buttonVariants({ size: "sm", className: "h-10 px-4" })}
            >
              Conoce a Wasistant
            </a>
          </div>
        </div>
      </header>

      <main>
        <section className="relative overflow-hidden bg-foreground py-20 text-background sm:py-24">
          <Image
            src="/marketing/restaurant-hero.jpg"
            alt="Restaurante boutique iluminado con luz natural"
            fill
            priority
            sizes="100vw"
            className="object-cover object-center opacity-85"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-linear-to-r from-foreground/90 via-foreground/65 to-foreground/25"
          />
          <div className={cn("relative z-10 grid items-center gap-12 lg:grid-cols-12", sectionContainer, sectionPad)}>
            <div className="flex flex-col items-start gap-6 lg:col-span-5">
              <span className="inline-flex items-center rounded-md bg-accent px-3.5 py-1.5 text-xs font-semibold tracking-wide text-foreground">
                Tu negocio, siempre bien atendido
              </span>
              <h1 className="max-w-xl text-4xl font-bold leading-tight tracking-tight text-background sm:text-5xl lg:text-6xl">
                Tu WhatsApp atiende. Tú te enfocas en tus clientes.
              </h1>
              <p className="max-w-xl text-lg leading-relaxed text-background/90">
                Wasistant es tu recepcionista bilingüe de WhatsApp: responde dudas con la información real de tu negocio y registra solicitudes para que tu equipo confirme.
              </p>
              <div className="flex flex-wrap items-center gap-4 pt-2">
                <a
                  href="#demo-whatsapp"
                  className={cn(
                    buttonVariants({
                      size: "lg",
                      className: "h-auto gap-2 px-6 py-3.5 text-base",
                    }),
                    "whitespace-normal text-center",
                  )}
                >
                  <span>Conoce a Wasistant por WhatsApp</span>
                  <ArrowRight className="size-5" aria-hidden="true" />
                </a>
                <a
                  href="#como-funciona"
                  className="inline-flex items-center gap-2 rounded-lg border border-background/40 bg-foreground/45 px-6 py-3.5 text-base font-medium text-background transition-colors hover:bg-foreground/65"
                >
                  Cómo funciona
                </a>
              </div>
              <p className="pt-2 text-xs font-medium uppercase tracking-wider text-background/80">
                Para restaurantes · Hoteles y hospitalidad · Rentas vacacionales · Tours · Agencias y servicios
              </p>
            </div>

            <div className="flex justify-end lg:col-span-7">
              <article className="w-full max-w-lg rounded-xl border border-border bg-background p-6 text-foreground shadow-lg">
                <header className="mb-5 flex items-center justify-between gap-3 border-b border-border pb-4">
                  <div className="flex items-center gap-3.5">
                    <div className="flex size-11 items-center justify-center rounded-xl bg-primary text-xl font-bold text-primary-foreground">
                      ✦
                    </div>
                    <div>
                      <p className="text-base font-semibold text-foreground">Wasistant</p>
                      <p className="text-xs font-medium text-primary">
                        Asistente de Restaurante · En línea
                      </p>
                    </div>
                  </div>
                  <Badge variant="secondary" className="bg-accent text-foreground">
                    WhatsApp
                  </Badge>
                </header>

                <div className="flex flex-col gap-3.5">
                  <div className="max-w-sm self-start rounded-xl border border-border bg-muted px-4 py-3">
                    <p className="text-sm leading-relaxed text-foreground">
                      Hola, ¿tienen opciones vegetarianas para cenar?
                    </p>
                  </div>
                  <div className="max-w-md self-end rounded-xl bg-accent px-4 py-3">
                    <p className="text-sm leading-relaxed text-foreground">
                      ¡Claro! Tenemos risotto de champiñones, pasta primavera y una ensalada mediterránea. ¿Te gustaría conocer los ingredientes?
                    </p>
                  </div>
                  <div className="max-w-sm self-start rounded-xl border border-border bg-muted px-4 py-3">
                    <p className="text-sm leading-relaxed text-foreground">
                      ¡Perfecto! ¿Puedo reservar para dos personas a las 8?
                    </p>
                  </div>
                  <div className="max-w-md self-end rounded-xl bg-accent px-4 py-3">
                    <p className="text-sm leading-relaxed text-foreground">
                      ¡Por supuesto! Puedo registrar tu solicitud para dos personas a las 8:00 PM. Nuestro equipo confirmará la disponibilidad.
                    </p>
                  </div>
                </div>

                <footer className="mt-5 flex items-center gap-3 border-t border-border pt-4">
                  <span aria-hidden="true" className="size-2.5 shrink-0 rounded-full bg-brand-terracotta" />
                  <span className="text-xs font-semibold text-brand-terracotta">
                    Solicitud registrada · Pendiente de confirmación del equipo
                  </span>
                </footer>
              </article>
            </div>
          </div>
        </section>

        <section className={cn("py-20 sm:py-24", sectionPad)}>
          <div className={sectionContainer}>
            <div className="mb-12 grid items-end gap-8 lg:grid-cols-12">
              <h2 className="text-3xl font-bold leading-tight tracking-tight text-foreground sm:text-4xl lg:col-span-7 lg:text-5xl">
                Más que respuestas automáticas. Una mejor forma de atender.
              </h2>
              <p className="text-base leading-relaxed text-muted-foreground lg:col-span-5">
                Diseñado para dar respuestas rápidas y confiables desde el primer mensaje, sin quitarle a tu equipo el control de las decisiones importantes.
              </p>
            </div>

            <div className="grid gap-8 border-t border-border pt-10 md:grid-cols-3">
              {benefits.map((benefit, index) => {
                const Icon = benefit.icon;
                return (
                  <div
                    key={benefit.title}
                    className={cn(
                      "flex flex-col gap-3",
                      index === 1 && "md:border-x md:border-border md:px-6",
                      index === 2 && "md:pl-6",
                    )}
                  >
                    <Icon className="size-8 text-primary" aria-hidden="true" />
                    <h3 className="text-xl font-bold leading-snug text-foreground">
                      {benefit.title}
                    </h3>
                    <p className="text-base leading-relaxed text-muted-foreground">
                      {benefit.body}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        <div id="producto" className="scroll-mt-24">
          <section className={cn("border-t border-border bg-card py-20 sm:py-24", sectionPad)}>
            <div className={sectionContainer}>
              <div className="mb-12 max-w-3xl">
                <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-primary">
                  Capacidades reales
                </p>
                <h2 className="text-3xl font-bold leading-tight tracking-tight text-foreground sm:text-4xl lg:text-5xl">
                  Un asistente que conoce tu negocio, no solamente tus mensajes.
                </h2>
              </div>

              <div className="grid items-center gap-10 lg:grid-cols-12">
                <div className="flex flex-col gap-4 lg:col-span-5">
                  <span className="text-sm font-semibold text-primary">01. Conoce tu negocio</span>
                  <h3 className="text-2xl font-bold text-foreground sm:text-3xl">
                    Tu información oficial, conectada a cada respuesta
                  </h3>
                  <p className="text-base leading-relaxed text-muted-foreground">
                    Organizamos tu menú, precios, horarios y políticas en una base aprobada. Wasistant consulta esa información real para responder con precisión sin improvisar.
                  </p>
                  <div className="flex flex-wrap gap-2 pt-2 text-xs font-semibold text-foreground">
                    <Badge variant="outline" className="bg-background">Menús y precios</Badge>
                    <Badge variant="outline" className="bg-background">Horarios y acceso</Badge>
                    <Badge variant="outline" className="bg-background">Políticas claras</Badge>
                  </div>
                </div>

                <div className="rounded-xl border border-border bg-muted p-5 sm:p-8 lg:col-span-7">
                  <div className="flex flex-col gap-5 rounded-xl border border-border bg-card p-5 shadow-sm sm:p-7">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
                      <div className="flex items-center gap-3">
                        <span className="flex size-9 items-center justify-center rounded-lg bg-primary text-base font-bold text-primary-foreground">
                          ✦
                        </span>
                        <div>
                          <p className="text-sm font-semibold text-foreground">
                            Base de conocimiento · Bistró Mar & Tierra
                          </p>
                          <p className="text-xs text-muted-foreground">
                            Contexto del negocio activo en WhatsApp
                          </p>
                        </div>
                      </div>
                      <Badge variant="secondary" className="bg-accent text-primary">
                        Publicado
                      </Badge>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-3">
                      <div className="rounded-xl border border-border bg-background p-4">
                        <p className="mb-1.5 text-xs font-semibold text-primary">Carta de cena</p>
                        <p className="text-sm font-medium text-foreground">
                          Risotto, pasta primavera y ensalada mediterránea
                        </p>
                      </div>
                      <div className="rounded-xl border border-border bg-background p-4">
                        <p className="mb-1.5 text-xs font-semibold text-primary">Horarios</p>
                        <p className="text-sm font-medium text-foreground">
                          Mar a Dom · 13:00 a 23:00 h
                        </p>
                      </div>
                      <div className="rounded-xl border border-border bg-background p-4">
                        <p className="mb-1.5 text-xs font-semibold text-primary">Grupos y alergias</p>
                        <p className="text-sm font-medium text-foreground">
                          Mesas +8 o alergias escalan a anfitrión
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-primary/20 bg-accent/55 p-4">
                      <div>
                        <p className="mb-1 text-xs font-semibold text-primary">
                          Respuesta verificada en el simulador
                        </p>
                        <p className="text-sm text-foreground">
                          “Abrimos de martes a domingo hasta las 11:00 p.m. y contamos con valet parking sin costo.”
                        </p>
                      </div>
                      <Badge variant="outline" className="shrink-0 bg-card text-primary">
                        Resuelta por Wasistant
                      </Badge>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>

          <section className={cn("border-t border-border bg-muted py-20 sm:py-24", sectionPad)}>
            <div className={cn("grid items-center gap-10 lg:grid-cols-12", sectionContainer)}>
              <div className="flex flex-col gap-4 lg:col-span-5">
                <span className="text-sm font-semibold text-primary">02. Entiende a tus clientes</span>
                <h3 className="text-2xl font-bold text-foreground sm:text-3xl">
                  Español e inglés con contexto en la misma conversación
                </h3>
                <p className="text-base leading-relaxed text-muted-foreground">
                  Detecta automáticamente el idioma de cada mensaje y responde con naturalidad aunque el cliente cambie del español al inglés a mitad del chat.
                </p>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  Ideal para restaurantes, hoteles y rentas vacacionales que atienden tanto visitantes locales como internacionales.
                </p>
              </div>

              <div className="rounded-xl border border-border bg-card p-5 shadow-sm sm:p-8 lg:col-span-7">
                <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
                  <div className="flex items-center gap-3">
                    <span className="flex size-9 items-center justify-center rounded-lg bg-primary text-base font-bold text-primary-foreground">
                      ✦
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-foreground">
                        Wasistant · Conversación bilingüe
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Detección automática ES / EN con memoria de contexto
                      </p>
                    </div>
                  </div>
                  <Badge variant="secondary" className="bg-accent text-primary">
                    ES ↔ EN activo
                  </Badge>
                </div>

                <div className="flex flex-col gap-3.5">
                  <div className="max-w-md self-start rounded-xl border border-border bg-muted px-4 py-3">
                    <p className="mb-1 text-xs font-semibold text-muted-foreground">
                      Cliente · Español
                    </p>
                    <p className="text-sm text-foreground">
                      “Hola, ¿tienen terraza disponible para cenar hoy?”
                    </p>
                  </div>
                  <div className="max-w-md self-end rounded-xl bg-accent px-4 py-3">
                    <p className="mb-1 text-xs font-semibold text-primary">
                      Wasistant · Español
                    </p>
                    <p className="text-sm text-foreground">
                      “¡Hola! Sí, contamos con terraza al aire libre. ¿Para cuántas personas te gustaría solicitar mesa?”
                    </p>
                  </div>
                  <div className="max-w-md self-start rounded-xl border border-border bg-muted px-4 py-3">
                    <p className="mb-1 text-xs font-semibold text-muted-foreground">
                      Cliente cambia a English
                    </p>
                    <p className="text-sm text-foreground">
                      “Great, are dogs allowed on the patio? Also table for 2 at 7pm.”
                    </p>
                  </div>
                  <div className="max-w-md self-end rounded-xl bg-accent px-4 py-3">
                    <p className="mb-1 text-xs font-semibold text-primary">
                      Wasistant · English
                    </p>
                    <p className="text-sm text-foreground">
                      “Yes, well-behaved dogs are welcome on our patio. I’ve noted your request for 2 at 7:00 p.m. and our team will confirm shortly.”
                    </p>
                  </div>
                </div>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4 text-xs">
                  <span className="text-muted-foreground">
                    Contexto del negocio: Terraza pet-friendly
                  </span>
                  <Badge variant="outline" className="border-brand-terracotta/30 bg-brand-terracotta-soft text-brand-terracotta-soft-foreground">
                    Solicitud registrada · Pendiente de confirmación
                  </Badge>
                </div>
              </div>
            </div>
          </section>

          <section className={cn("border-y border-border bg-accent/40 py-20 sm:py-24", sectionPad)}>
            <div className={cn("grid items-center gap-10 lg:grid-cols-12", sectionContainer)}>
              <div className="flex flex-col gap-4 lg:col-span-5">
                <span className="text-sm font-semibold text-primary">03. Involucra a tu equipo</span>
                <h3 className="text-2xl font-bold text-foreground sm:text-3xl">
                  Bandeja del negocio y traspaso humano en un clic
                </h3>
                <p className="text-base leading-relaxed text-muted-foreground">
                  Cuando llega una alergia, un cambio de reserva o una situación especial, Wasistant detiene la respuesta automática y pasa el chat a tu equipo con todo el historial.
                </p>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  Cualquier miembro puede responder manualmente y devolver la conversación al asistente cuando termine.
                </p>
              </div>

              <div className="rounded-xl border border-border bg-card p-5 shadow-sm sm:p-8 lg:col-span-7">
                <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
                  <div className="flex items-center gap-3">
                    <span className="flex size-9 items-center justify-center rounded-lg bg-brand-terracotta-soft text-sm font-semibold text-brand-terracotta-soft-foreground">
                      A
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-foreground">
                        Bandeja del negocio · Sofía Méndez
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Escalación automática por regla: Alergias alimentarias
                      </p>
                    </div>
                  </div>
                  <Badge variant="outline" className="border-brand-terracotta/30 bg-brand-terracotta-soft text-brand-terracotta-soft-foreground">
                    Atendida por Andrea (Equipo)
                  </Badge>
                </div>

                <div className="flex flex-col gap-3.5">
                  <div className="rounded-xl border border-border bg-muted p-4">
                    <p className="mb-1 text-xs font-semibold text-muted-foreground">
                      Mensaje del cliente
                    </p>
                    <p className="text-sm text-foreground">
                      “Somos 6 personas pero una tiene alergia severa a los mariscos, ¿podemos cenar seguros?”
                    </p>
                  </div>
                  <div className="flex items-center gap-2.5 rounded-xl border border-border bg-background p-3.5 text-xs font-semibold text-brand-terracotta-soft-foreground">
                    <Users className="size-4 shrink-0" aria-hidden="true" />
                    <span>Traspaso humano activado · El asistente pausó sus respuestas automáticas</span>
                  </div>
                  <div className="rounded-xl border border-primary/20 bg-accent/60 p-4">
                    <p className="mb-1 text-xs font-semibold text-primary">
                      Respuesta manual de Andrea (Anfitriona)
                    </p>
                    <p className="text-sm text-foreground">
                      “Hola Sofía, ya revisé con cocina. Podemos preparar sus platillos en área separada sin contacto con mariscos. ¿Te confirmo la mesa?”
                    </p>
                  </div>
                </div>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4">
                  <span className="text-xs text-muted-foreground">
                    Historial completo guardado en la conversación
                  </span>
                  <span className="rounded-lg border border-border bg-background px-4 py-2 text-xs font-semibold text-primary">
                    Devolver al asistente
                  </span>
                </div>
              </div>
            </div>
          </section>
        </div>

        <section id="tipos-de-negocio" className={cn("scroll-mt-24 py-20 sm:py-24", sectionPad)}>
          <div className={sectionContainer}>
            <div className="mb-12 max-w-3xl">
              <h2 className="text-3xl font-bold leading-tight tracking-tight text-foreground sm:text-4xl lg:text-5xl">
                Cada negocio es diferente. La atención también debería serlo.
              </h2>
            </div>

            <a
              href="#demo-whatsapp"
              className="group mb-10 block overflow-hidden rounded-xl border border-border bg-card shadow-sm outline-none transition-all hover:border-primary/50 hover:shadow-md focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            >
              <article className="grid lg:grid-cols-12">
                <div className="relative min-h-64 overflow-hidden lg:col-span-7 lg:min-h-[420px]">
                  <Image
                    src="/marketing/restaurant-hero.jpg"
                    alt="Restaurante independiente con mesas de madera y luz cálida"
                    fill
                    sizes="(min-width: 1024px) 60vw, 100vw"
                    className="object-cover transition-transform duration-500 group-hover:scale-105 motion-reduce:transform-none"
                  />
                </div>
                <div className="flex flex-col justify-between gap-6 p-6 sm:p-10 lg:col-span-5">
                  <div>
                    <Badge variant="outline" className="border-brand-terracotta/30 bg-brand-terracotta-soft text-brand-terracotta-soft-foreground">
                      Especialidad principal
                    </Badge>
                    <h3 className="mb-3 mt-4 text-3xl font-bold text-foreground sm:text-4xl">
                      Restaurantes
                    </h3>
                    <p className="mb-5 text-base leading-relaxed text-muted-foreground">
                      Atiende dudas de menú, precios, horarios, opciones dietéticas y registra solicitudes de mesa para que tu anfitrión confirme.
                    </p>
                    <div className="rounded-xl border border-border bg-muted p-4">
                      <p className="mb-1 text-xs font-semibold text-muted-foreground">
                        Mensaje frecuente de comensal
                      </p>
                      <p className="text-sm font-medium text-foreground">
                        “Hola, ¿tienen opciones vegetarianas y puedo reservar para 2 a las 8?”
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-col gap-4 border-t border-border pt-2">
                    <div className="flex flex-wrap gap-2 text-xs font-semibold text-foreground">
                      <Badge variant="outline" className="bg-background">Menú y precios</Badge>
                      <Badge variant="outline" className="bg-background">Alergias escaladas</Badge>
                      <Badge variant="outline" className="bg-background">Solicitudes de mesa</Badge>
                    </div>
                    <span className="inline-flex items-center gap-2 text-sm font-semibold text-primary transition-transform group-hover:translate-x-1 motion-reduce:transform-none">
                      <span>Descubre Wasistant para restaurantes</span>
                      <ArrowRight className="size-4" aria-hidden="true" />
                    </span>
                  </div>
                </div>
              </article>
            </a>

            <div className="grid gap-6 sm:grid-cols-2">
              {industries.map((industry) => {
                const Icon = industry.icon;
                return (
                  <article
                    key={industry.title}
                    className="flex flex-col overflow-hidden rounded-xl border border-border bg-card"
                  >
                    <div className="relative h-56 overflow-hidden sm:h-64">
                      <Image
                        src={industry.image}
                        alt={industry.alt}
                        fill
                        sizes="(min-width: 640px) 50vw, 100vw"
                        className="object-cover"
                      />
                    </div>
                    <div className="flex flex-col gap-3 p-6 sm:p-8">
                      <div className="flex items-center gap-2.5">
                        <Icon className="size-5 text-primary" aria-hidden="true" />
                        <h3 className="text-2xl font-bold text-foreground sm:text-3xl">
                          {industry.title}
                        </h3>
                      </div>
                      <p className="text-sm leading-relaxed text-muted-foreground">
                        {industry.body}
                      </p>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        <section
          id="como-funciona"
          className={cn("scroll-mt-24 border-y border-border bg-accent/45 py-20 sm:py-24", sectionPad)}
        >
          <div className={sectionContainer}>
            <div className="mb-12 max-w-2xl">
              <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-primary">
                Implementación acompañada
              </p>
              <h2 className="text-3xl font-bold leading-tight tracking-tight text-foreground sm:text-4xl lg:text-5xl">
                No te dejamos solo configurando tecnología.
              </h2>
            </div>

            <div className="grid gap-6 md:grid-cols-3">
              {steps.map((step) => (
                <article
                  key={step.number}
                  className="flex flex-col gap-4 rounded-xl border border-border bg-card p-6 sm:p-8"
                >
                  <span className="text-3xl font-bold text-primary">{step.number}</span>
                  <h3 className="text-xl font-bold text-foreground sm:text-2xl">{step.title}</h3>
                  <p className="text-base leading-relaxed text-muted-foreground">{step.body}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section
          id="seguridad"
          className={cn("scroll-mt-24 bg-brand-terracotta-soft py-20 sm:py-24", sectionPad)}
        >
          <div className={cn("grid items-center gap-10 lg:grid-cols-12", sectionContainer)}>
            <div className="flex flex-col gap-5 lg:col-span-5">
              <span className="text-xs font-semibold uppercase tracking-widest text-brand-terracotta-soft-foreground">
                Confianza y control operativo
              </span>
              <h2 className="text-3xl font-bold leading-tight tracking-tight text-foreground sm:text-4xl lg:text-5xl">
                Tu negocio tiene sus reglas. Wasistant las respeta.
              </h2>
              <ul className="flex flex-col gap-3 pt-2 text-base text-foreground">
                {[
                  "Las respuestas usan únicamente el conocimiento aprobado de tu negocio.",
                  "El asistente no inventa precios, políticas ni compromisos.",
                  "Las situaciones sensibles o inciertas se escalan a tu equipo.",
                  "Los cambios de configuración siguen un proceso de revisión y publicación.",
                ].map((item) => (
                  <li key={item} className="flex items-start gap-3">
                    <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="grid gap-6 rounded-xl border border-border bg-card p-5 shadow-sm sm:p-8 lg:col-span-7 md:grid-cols-2">
              <div className="flex flex-col gap-3 border-border md:border-r md:pr-6">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Reglas activas
                </p>
                {activeRules.map((rule) => (
                  <div key={rule.title} className="rounded-lg border border-border bg-background p-3.5">
                    <p className="text-sm font-semibold text-foreground">{rule.title}</p>
                    <p className={cn("mt-1 text-xs", rule.tone)}>{rule.detail}</p>
                  </div>
                ))}
              </div>
              <div className="flex flex-col justify-between gap-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Ejemplo de escalación
                </p>
                <div className="rounded-lg bg-muted p-3.5 text-sm text-foreground">
                  “Hola, soy alérgico a los mariscos, ¿qué me recomiendan?”
                </div>
                <div className="rounded-lg bg-accent p-3.5 text-sm text-foreground">
                  “Por seguridad alimentaria, paso tu mensaje con nuestro equipo para que te atiendan personalmente en un momento.”
                </div>
              </div>
            </div>
          </div>
        </section>

        <section
          id="demo-whatsapp"
          className={cn("scroll-mt-24 border-y border-border bg-card py-20 sm:py-24", sectionPad)}
        >
          <div className={cn("grid items-center gap-10 lg:grid-cols-12", sectionContainer)}>
            <div className="flex flex-col gap-5 lg:col-span-6">
              <Badge variant="secondary" className="w-fit bg-accent text-primary">
                Cuenta de demostración
              </Badge>
              <h2 className="text-3xl font-bold leading-tight tracking-tight text-foreground sm:text-4xl lg:text-5xl">
                {demoHref
                  ? "No tienes que imaginar cómo funciona. Puedes hablar con Wasistant."
                  : "No tienes que imaginar cómo funciona."}
              </h2>
              {demoHref ? (
                <p className="text-base leading-relaxed text-muted-foreground">
                  Escríbele directamente a nuestra cuenta de demostración en WhatsApp configurada como un negocio de hospitalidad real. Haz preguntas en español o inglés y prueba cómo registra una solicitud.
                </p>
              ) : null}
              <div className="pt-2">
                <WhatsAppExternalLink href={demoHref} className="gap-3 px-7 py-4">
                  <MessageCircle className="size-5" aria-hidden="true" />
                  <span>Hablar con Wasistant</span>
                </WhatsAppExternalLink>
                {!demoHref ? (
                  <p className="text-sm text-muted-foreground">
                    La cuenta de demostración de WhatsApp estará disponible próximamente.
                  </p>
                ) : null}
              </div>
              {demoHref ? (
                <p className="text-xs text-muted-foreground">
                  Estás hablando con una cuenta de demostración de Wasistant. Puedes probar preguntas en español o inglés.
                </p>
              ) : null}
            </div>

            <div className="lg:col-span-6">
              <div className="mx-auto max-w-md rounded-xl border border-border bg-background p-6 shadow-sm">
                <div className="mb-4 flex items-center gap-3 border-b border-border pb-4">
                  <div className="flex size-10 items-center justify-center rounded-full bg-primary text-lg font-bold text-primary-foreground">
                    ✦
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-foreground">
                      Wasistant Demo · Restaurante
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Cuenta de demostración en WhatsApp
                    </p>
                  </div>
                </div>
                <div className="flex flex-col gap-3">
                  <div className="max-w-xs self-start rounded-xl border border-border bg-card px-4 py-3 text-sm text-foreground">
                    What time do you close tonight?
                  </div>
                  <div className="max-w-sm self-end rounded-xl bg-accent px-4 py-3 text-sm text-foreground">
                    We’re open until 11:00 p.m. tonight. Would you like me to note a table request for our team to confirm?
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className={cn("py-20 sm:py-24", sectionPad)}>
          <div className="mx-auto w-full max-w-5xl">
            <div className="mb-12 text-center">
              <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-primary">
                Modelo comercial
              </p>
              <h2 className="mb-4 text-3xl font-bold tracking-tight text-foreground sm:text-4xl lg:text-5xl">
                Una solución. Dos componentes de inversión.
              </h2>
              <p className="mx-auto max-w-2xl text-base leading-relaxed text-muted-foreground">
                Todo negocio recibe el servicio completo de Wasistant con acompañamiento personalizado, estructurado de forma clara y transparente:
              </p>
            </div>

            <Card className="border-border bg-card p-6 shadow-sm sm:p-10">
              <div className="grid gap-8 border-b border-border pb-8 md:grid-cols-2 md:gap-10">
                <div className="flex flex-col gap-2 border-border md:border-r md:pr-10">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-foreground">
                      Implementación inicial
                    </span>
                    <Badge variant="secondary" className="bg-accent text-primary">
                      Pago único
                    </Badge>
                  </div>
                  <h3 className="pt-2 text-2xl font-bold text-foreground sm:text-3xl">
                    Configuración personalizada
                  </h3>
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    Conocimiento del negocio, configuración, personalización y pruebas iniciales.
                  </p>
                </div>

                <div className="flex flex-col gap-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-foreground">
                      Servicio Wasistant
                    </span>
                    <Badge variant="secondary" className="bg-accent text-primary">
                      Suscripción mensual
                    </Badge>
                  </div>
                  <h3 className="pt-2 text-2xl font-bold text-foreground sm:text-3xl">
                    Atención continua
                  </h3>
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    Acceso a Wasistant, funcionamiento continuo y servicio de acuerdo con el alcance contratado.
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-center pt-8">
                {pricingHref ? (
                  <WhatsAppExternalLink href={pricingHref} className="px-8 py-4">
                    Solicitar información de precios
                  </WhatsAppExternalLink>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    La información de precios estará disponible próximamente.
                  </p>
                )}
              </div>
            </Card>
          </div>
        </section>

        <section
          id="preguntas"
          className={cn("scroll-mt-24 border-t border-border bg-card py-20 sm:py-24", sectionPad)}
        >
          <div className={cn("grid gap-10 lg:grid-cols-12", sectionContainer)}>
            <div className="flex flex-col gap-4 lg:col-span-4">
              <p className="text-xs font-semibold uppercase tracking-widest text-primary">
                Dudas comunes
              </p>
              <h2 className="text-3xl font-bold leading-tight tracking-tight text-foreground sm:text-4xl lg:text-5xl">
                Preguntas frecuentes
              </h2>
              <p className="text-base leading-relaxed text-muted-foreground">
                Todo lo que necesitas saber sobre WhatsApp Business, control de respuestas, reservaciones y puesta en marcha.
              </p>
            </div>

            <div className="flex flex-col divide-y divide-border border-y border-border lg:col-span-8">
              {faqs.map((faq, index) => (
                <details key={faq.question} open={index === 0} className="group py-5">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-base font-medium text-foreground sm:text-lg [&::-webkit-details-marker]:hidden">
                    <span>{faq.question}</span>
                    <ChevronDown
                      className="size-5 shrink-0 text-primary transition-transform group-open:rotate-180 motion-reduce:transition-none"
                      aria-hidden="true"
                    />
                  </summary>
                  <p className="pt-3 text-base leading-relaxed text-muted-foreground">
                    {faq.answer}
                  </p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section id="acceso" className="relative scroll-mt-24 overflow-hidden bg-foreground py-20 text-background sm:py-28">
          <Image
            src="/marketing/restaurant-host.jpg"
            alt="Anfitrión de restaurante sonriendo en comedor luminoso"
            fill
            sizes="100vw"
            className="object-cover opacity-35"
          />
          <div
            className={cn(
              "relative z-10 flex flex-col items-center gap-6 px-4 text-center sm:px-8",
              sectionNarrow,
            )}
          >
            <h2 className="text-3xl font-bold leading-tight tracking-tight text-background sm:text-4xl lg:text-5xl">
              Tu negocio merece una atención extraordinaria.
            </h2>
            <p className="max-w-2xl text-lg leading-relaxed text-background/90">
              Deja que Wasistant te ayude a responder, atender y estar más cerca de tus clientes, incluso cuando tu equipo está ocupado.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
              <a
                href="#demo-whatsapp"
                className={buttonVariants({
                  size: "lg",
                  className: "h-auto px-7 py-3.5 text-base",
                })}
              >
                Conoce a Wasistant por WhatsApp
              </a>
              <WhatsAppExternalLink href={teamHref} variant="light-outline" className="px-7 py-3.5">
                Hablar con nuestro equipo
              </WhatsAppExternalLink>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-border bg-background py-12">
        <div
          className={cn(
            "flex flex-wrap items-center justify-between gap-8",
            sectionContainer,
            sectionPad,
          )}
        >
          <div className="flex flex-col gap-2">
            <span className="text-2xl font-bold text-foreground">Wasistant</span>
            <p className="text-sm text-muted-foreground">
              Recepcionista bilingüe de WhatsApp para negocios en México.
            </p>
          </div>
          <nav
            aria-label="Pie de página"
            className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground"
          >
            <a href="#producto" className="hover:text-foreground">Producto</a>
            <a href="#tipos-de-negocio" className="hover:text-foreground">Tipos de negocio</a>
            <a href="#como-funciona" className="hover:text-foreground">Cómo funciona</a>
            <a href="#preguntas" className="hover:text-foreground">Preguntas frecuentes</a>
            <Link href="/login" className="hover:text-foreground">Iniciar sesión</Link>
            {teamHref ? (
              <a
                href={teamHref}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-foreground"
              >
                Contacto
              </a>
            ) : null}
            <Link href="/privacy-policy" className="hover:text-foreground">Privacidad</Link>
            <Link href="/terms" className="hover:text-foreground">Términos</Link>
            <Link href="/data-rights" className="hover:text-foreground">Tus derechos</Link>
            <Link href="/open-source" className="hover:text-foreground">Código abierto</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
