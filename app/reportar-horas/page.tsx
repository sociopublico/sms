import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { BrandMark } from "@/components/BrandMark";
import { buttonClass } from "@/components/ui/Button";

export const metadata: Metadata = {
  title: "Reportar horas en Toggl · Socio Público",
  description: "Cómo bajar el reporte de horas de Toggl y mandarlo para cargarlo en el SMS.",
};

const MAIL =
  "mailto:enrique@sociopublico.com?cc=sonia@sociopublico.com,ignacio@sociopublico.com&subject=Horas%20Toggl%20%E2%80%94%20tu%20nombre%20%E2%80%94%20mes%20y%20a%C3%B1o&body=Hola%20Enrique%2C%0A%0AAdjunto%20el%20CSV%20de%20Toggl.%20El%20mail%20no%20adjunta%20el%20archivo%20solo%3A%20hay%20que%20sumarlo%20a%20mano.%0A";

const problems: { title: string; body: string }[] = [
  {
    title: "No veo Download CSV, solo PDF, o el botón no hace nada",
    body: "Toggl esconde el CSV cuando tu usuario está en más de una organización. No es un error tuyo. Seguí la parte de la extensión de Chrome, más abajo.",
  },
  {
    title: "Bajé un Summary, un Weekly, un PDF o un Excel",
    body: "Eso no se puede cargar. Tiene que ser el reporte Detailed, en CSV. Volvé a Reports, elegí Detailed y Download → CSV.",
  },
  {
    title: "El archivo no tiene columna Project o Duration",
    body: "En Detailed, abrí Columns y dejá marcadas Project, Duration, Client y Start date. Sin Project y Duration el SMS lo marca como no compatible.",
  },
  {
    title: "Hay horas pero el proyecto está vacío",
    body: "En Toggl, cada entrada tiene que tener proyecto antes de exportar. Las filas sin Project se saltean. Si la extensión avisa que quedaron horas sin proyecto, asignales uno y bajá el archivo de nuevo.",
  },
  {
    title: "Dejé un timer corriendo",
    body: "Esa hora no entra al archivo. Parala en Toggl y volvé a exportar el mes.",
  },
  {
    title: "No aparece el botón rosa Export CSV",
    body: "Tenés que estar en https://track.toggl.com, con la sesión iniciada, y la extensión encendida en chrome://extensions. Recargá la página y esperá un segundo. Si Chrome está en español, Load unpacked se llama Cargar descomprimida. En Edge la dirección es edge://extensions. En Firefox no funciona.",
  },
  {
    title: "Elegí el zip y Chrome no la carga",
    body: "Load unpacked pide una carpeta, no el archivo .zip. Descomprimí primero. Adentro tiene que verse manifest.json al lado de content.js. Si hay otra carpeta adentro, elegí esa.",
  },
  {
    title: "Ya tenía la extensión y sigue fallando",
    body: "La de esta página es la versión 1.1. En el video se ve la 1.0. En chrome://extensions, Remove sobre Toggl CSV Exporter y volvé a cargar la carpeta nueva. Después recargá track.toggl.com.",
  },
  {
    title: "Dice que no hay horas de Sociopúblico",
    body: "El archivo solo incluye el workspace que se llama Sociopúblico o Sociopublico. Arriba a la izquierda tiene que estar ese workspace. Las horas cargadas en otra organización no salen. Si el aviso lista otros nombres y vos sí cargaste en Sociopúblico, reenviá ese texto a Enrique.",
  },
  {
    title: "Dice que la sesión no está activa",
    body: "Recargá track.toggl.com, entrá de nuevo y tocá Export CSV otra vez. No cierres la pestaña de Toggl antes de que baje el archivo.",
  },
  {
    title: "El mes del archivo no es el que trabajé",
    body: "Este mes es el mes calendario de tu computadora. Mes pasado es el anterior. No renombres el CSV: el nombre trae from_MM_DD_AAAA_to_MM_DD_AAAA y con eso se sabe el mes.",
  },
  {
    title: "Lo abrí con Excel y lo guardé",
    body: "Excel cambia comas, fechas y tildes. Mandá el CSV tal como lo bajó Toggl o la extensión, sin volver a guardarlo.",
  },
  {
    title: "Mandé el mail y no llegué a adjuntar el archivo",
    body: "El botón de mail abre el mensaje con los destinatarios y el asunto. El CSV hay que adjuntarlo a mano.",
  },
  {
    title: "Toggl me abrió otra aplicación, no track.toggl.com",
    body: "La extensión y este instructivo son para Toggl Track, en https://track.toggl.com. Si entrás a otro producto de Toggl, el botón no va a estar.",
  },
];

function Shot({ src, alt, caption }: { src: string; alt: string; caption: string }) {
  return (
    <figure className="overflow-hidden rounded-2xl border border-line bg-paper">
      <img src={src} alt={alt} className="w-full bg-canvas" />
      <figcaption className="px-4 py-3 text-xs leading-relaxed text-muted">{caption}</figcaption>
    </figure>
  );
}

function Step({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-paper text-xs font-medium tabular-nums text-ink">
        {n}
      </span>
      <div className="min-w-0 space-y-2">
        <p className="text-sm font-medium text-ink">{title}</p>
        <div className="space-y-3 text-sm leading-relaxed text-navy">{children}</div>
      </div>
    </li>
  );
}

export default function ReportarHorasPage() {
  return (
    <div className="mx-auto min-h-full max-w-3xl px-6 py-10">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <Link href="/" className="inline-flex items-center gap-3 text-sm text-ink">
          <BrandMark className="h-8 w-8" />
          Socio Management System
        </Link>
        <Link href="/" className="text-sm font-medium text-cyan hover:underline">
          Ir al SMS
        </Link>
      </header>

      <article className="mt-10 space-y-12">
        <header className="space-y-3">
          <p className="text-sm text-muted">Horas</p>
          <h1 className="text-[1.75rem] leading-tight font-medium tracking-tight text-ink">
            Cómo reportar las horas en Toggl
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-muted">
            Esta página se puede leer sin entrar al sitio. El circuito es el mismo para todo el equipo:
            completar el mes en Toggl, bajar un CSV y mandarlo por mail.
          </p>
        </header>

        <nav aria-label="En esta página" className="text-sm text-navy">
          <a className="font-medium text-cyan hover:underline" href="#circuito">
            El circuito
          </a>
          {" · "}
          <a className="font-medium text-cyan hover:underline" href="#csv">
            Bajar el CSV
          </a>
          {" · "}
          <a className="font-medium text-cyan hover:underline" href="#extension">
            Más de una organización
          </a>
          {" · "}
          <a className="font-medium text-cyan hover:underline" href="#mail">
            El mail
          </a>
          {" · "}
          <a className="font-medium text-cyan hover:underline" href="#problemas">
            Errores frecuentes
          </a>
        </nav>

        <section id="circuito" className="space-y-3">
          <h2 className="text-lg font-medium tracking-tight text-ink">El circuito</h2>
          <ol className="space-y-4">
            <Step n={1} title="Cargá las horas en Toggl Track">
              <p>
                Entrá a{" "}
                <a className="font-medium text-cyan hover:underline" href="https://track.toggl.com">
                  track.toggl.com
                </a>{" "}
                con tu usuario. Arriba a la izquierda, el workspace tiene que ser{" "}
                <strong className="font-medium text-ink">Sociopúblico</strong>. Cada hora lleva proyecto.
                Si el timer sigue corriendo, paraló antes de exportar.
              </p>
            </Step>
            <Step n={2} title="Bajá el reporte del mes">
              <p>
                Si Toggl te deja, el camino es Reports → Detailed → columnas → Download CSV. Si estás en
                más de una organización, Toggl no te deja bajar el CSV: usá la extensión de Chrome.
              </p>
            </Step>
            <Step n={3} title="Mandaló por mail">
              <p>
                Para{" "}
                <a className="font-medium text-cyan hover:underline" href="mailto:enrique@sociopublico.com">
                  enrique@sociopublico.com
                </a>
                , con copia a{" "}
                <a className="font-medium text-cyan hover:underline" href="mailto:sonia@sociopublico.com">
                  sonia@sociopublico.com
                </a>{" "}
                y{" "}
                <a className="font-medium text-cyan hover:underline" href="mailto:ignacio@sociopublico.com">
                  ignacio@sociopublico.com
                </a>
                . Un archivo por mes. Asunto: “Horas Toggl — tu nombre — mes y año”.
              </p>
            </Step>
          </ol>
        </section>

        <section id="csv" className="space-y-4">
          <h2 className="text-lg font-medium tracking-tight text-ink">Bajar el CSV desde Reports</h2>
          <p className="text-sm leading-relaxed text-navy">
            Sirve cuando Toggl te muestra Download y, entre los formatos, está CSV. Los nombres de la
            pantalla están en inglés.
          </p>
          <ol className="space-y-4">
            <Step n={1} title="Abrí Reports y quedate en Detailed">
              <p>
                Menú izquierdo, Reports. Arriba de la pantalla, la pestaña es <strong className="font-medium text-ink">Detailed</strong>.
                Summary y Weekly no sirven.
              </p>
              <Shot
                src="/reportar-horas/paso-detailed.svg"
                alt="Menú Reports con la pestaña Detailed marcada y un rango de un mes."
                caption="Reports, pestaña Detailed, y un rango de un solo mes."
              />
            </Step>
            <Step n={2} title="Elegí el mes">
              <p>
                El selector de fechas tiene que cubrir ese mes y nada más: del 1 al último día. Un archivo
                de todo el año mezcla meses. Mandá diciembre en un CSV y noviembre en otro.
              </p>
            </Step>
            <Step n={3} title="Dejá estas columnas">
              <p>
                En la tabla del reporte, abrí Columns. Tienen que estar marcadas, como mínimo:
              </p>
              <ul className="list-disc space-y-1 pl-5">
                <li>
                  <strong className="font-medium text-ink">Project</strong>. Sin esto la hora no se carga.
                </li>
                <li>
                  <strong className="font-medium text-ink">Duration</strong>. Aceptamos 1:30:00 y también 1.5.
                </li>
                <li>
                  <strong className="font-medium text-ink">Client</strong>. Si la columna está, mejor.
                </li>
                <li>
                  <strong className="font-medium text-ink">Start date</strong>. Con la fecha se sabe el mes.
                </li>
              </ul>
              <p>Description, User, Email y Tags pueden quedar. No hace falta borrarlas.</p>
              <Shot
                src="/reportar-horas/paso-columnas.svg"
                alt="Lista de columnas con Project, Duration, Client y Start date marcadas."
                caption="Project y Duration son obligatorias. Client y Start date también tienen que viajar en el archivo."
              />
            </Step>
            <Step n={4} title="Download y CSV">
              <p>
                Arriba a la derecha, Download (a veces dice Export). Elegí <strong className="font-medium text-ink">CSV</strong>.
                PDF y Excel no se cargan. El archivo se llama parecido a{" "}
                <span className="font-mono text-xs">TogglTrack_Report_Detailed_report_from_12_01_2026_to_12_31_2026.csv</span>.
                No lo renombres y no lo vuelvas a guardar desde Excel.
              </p>
              <Shot
                src="/reportar-horas/paso-csv.svg"
                alt="Menú Download con CSV marcado y PDF y Excel sin elegir."
                caption="El formato es CSV. El nombre del archivo deja el rango del mes."
              />
            </Step>
          </ol>
        </section>

        <section id="extension" className="space-y-4">
          <h2 className="text-lg font-medium tracking-tight text-ink">
            Si estás en más de una organización
          </h2>
          <p className="text-sm leading-relaxed text-navy">
            Toggl no deja exportar el CSV a quien pertenece a más de una organización. La extensión agrega,
            en track.toggl.com, un botón rosa <strong className="font-medium text-ink">Export CSV</strong>.
            Baja solo las horas del workspace Sociopúblico, con las mismas columnas: Description, Duration,
            Project, Client, Tags y Start date.
          </p>
          <p className="text-sm leading-relaxed text-navy">
            Funciona en Chrome, Edge y Brave. Hay que instalarla una vez, desde una carpeta. No está en la
            Chrome Web Store.
          </p>

          <div className="flex flex-wrap items-center gap-3">
            <a className={buttonClass("primary")} href="/reportar-horas/toggl-csv-exporter.zip" download>
              Descargar la extensión
            </a>
            <span className="text-sm text-muted">Versión 1.1 · toggl-csv-exporter.zip</span>
          </div>

          <h3 className="pt-2 text-sm font-medium text-ink">Instalarla</h3>
          <ol className="space-y-4">
            <Step n={1} title="Descargá el zip y descomprimilo">
              <p>
                Queda una carpeta <span className="font-mono text-xs">toggl-csv-exporter</span>. Adentro
                están <span className="font-mono text-xs">manifest.json</span> y{" "}
                <span className="font-mono text-xs">content.js</span>. No muevas esos archivos a otro lado.
              </p>
            </Step>
            <Step n={2} title="Abrí la página de extensiones">
              <p>
                En la barra de Chrome escribí <span className="font-mono text-xs">chrome://extensions</span> y
                enter. También se llega con el menú de Chrome → Extensions → Manage Extensions. En Edge es{" "}
                <span className="font-mono text-xs">edge://extensions</span>.
              </p>
            </Step>
            <Step n={3} title="Activá el modo desarrollador">
              <p>
                Arriba a la derecha, <strong className="font-medium text-ink">Developer mode</strong> (Modo
                de desarrollador). Al prenderlo aparecen Load unpacked, Pack extension y Update.
              </p>
              <Shot
                src="/reportar-horas/extensiones.jpg"
                alt="Página chrome://extensions con Developer mode activado y el botón Load unpacked."
                caption="Developer mode arriba a la derecha. Después, Load unpacked."
              />
            </Step>
            <Step n={4} title="Cargá la carpeta, no el zip">
              <p>
                Load unpacked (Cargar descomprimida). En el selector, entrá a la carpeta descomprimida hasta
                ver <span className="font-mono text-xs">toggl-csv-exporter</span> y elegí esa. Es la que
                contiene manifest.json. Select Folder / Abrir.
              </p>
              <Shot
                src="/reportar-horas/elegir-carpeta.jpg"
                alt="Selector de carpeta de Chrome con la carpeta toggl-csv-exporter marcada."
                caption="La carpeta a elegir se llama toggl-csv-exporter. No elijas el .zip."
              />
            </Step>
            <Step n={5} title="Confirmá que quedó encendida">
              <p>
                En la lista tiene que aparecer <strong className="font-medium text-ink">Toggl CSV Exporter</strong>,
                versión 1.1, con el interruptor en azul. Si ves la 1.0, es la copia vieja: Remove y repetí
                el paso anterior con la carpeta nueva. El video de abajo se grabó con la 1.0; los botones
                son los mismos.
              </p>
              <Shot
                src="/reportar-horas/instalada.jpg"
                alt="Tarjeta Toggl CSV Exporter en chrome://extensions, con el interruptor encendido."
                caption="Así se ve cuando Chrome ya la tomó. La de esta página dice 1.1; en el video figura 1.0."
              />
            </Step>
            <Step n={6} title="Entrá a Toggl, en Sociopúblico">
              <p>
                Abrí{" "}
                <a className="font-medium text-cyan hover:underline" href="https://track.toggl.com/timer">
                  track.toggl.com/timer
                </a>
                . Arriba a la izquierda, abrí el selector y dejá el workspace Sociopúblico. Si tenés otra
                organización, no la uses para estas horas: la extensión las ignora.
              </p>
              <Shot
                src="/reportar-horas/organizacion.jpg"
                alt="Selector de organizaciones de Toggl con el workspace Sociopúblico marcado."
                caption="Captura del video. El workspace de las horas es Sociopúblico, aunque tu usuario tenga otra organización."
              />
            </Step>
            <Step n={7} title="Export CSV, Este mes o Mes pasado">
              <p>
                Abajo a la derecha aparece el botón rosa. Al tocarlo se abren dos opciones:{" "}
                <strong className="font-medium text-ink">Este mes</strong> (verde) y{" "}
                <strong className="font-medium text-ink">Mes pasado</strong> (azul). El botón pasa a decir
                “Bajando…” y Chrome descarga un CSV. El nombre es{" "}
                <span className="font-mono text-xs">
                  TogglTrack_Report_Detailed_report__from_12_01_2026_to_12_31_2026_.csv
                </span>
                , con el mes que elegiste.
              </p>
              <Shot
                src="/reportar-horas/boton.jpg"
                alt="Toggl Track con el botón rosa Export y las opciones Este mes y Mes pasado."
                caption="El botón rosa queda fijo abajo a la derecha. Este mes o Mes pasado."
              />
            </Step>
          </ol>

          <div className="space-y-2">
            <h3 className="text-sm font-medium text-ink">Video de la instalación</h3>
            <p className="text-sm leading-relaxed text-navy">
              El video baja la carpeta desde Drive. Ahora la carpeta se baja desde el botón de esta página.
              El resto —modo desarrollador, Load unpacked, la carpeta y el botón en Toggl— es igual.
            </p>
            <video
              controls
              preload="metadata"
              className="w-full rounded-2xl border border-line bg-ink"
              src="/reportar-horas/instrucciones.mp4"
            >
              Tu navegador no muestra el video. Los pasos de arriba alcanzan para instalarla.
            </video>
          </div>
        </section>

        <section id="mail" className="space-y-3">
          <h2 className="text-lg font-medium tracking-tight text-ink">El mail</h2>
          <p className="text-sm leading-relaxed text-navy">
            Cuando el CSV ya está en Descargas, mandalo. El enlace abre el mensaje con los destinatarios y
            un asunto para completar. El archivo no se adjunta solo.
          </p>
          <p>
            <a className={buttonClass("ink")} href={MAIL}>
              Escribir el mail
            </a>
          </p>
          <ul className="list-disc space-y-1 pl-5 text-sm leading-relaxed text-navy">
            <li>
              Para: <span className="font-medium text-ink">enrique@sociopublico.com</span>
            </li>
            <li>
              Copia: <span className="font-medium text-ink">sonia@sociopublico.com</span> y{" "}
              <span className="font-medium text-ink">ignacio@sociopublico.com</span>
            </li>
            <li>Asunto: Horas Toggl — tu nombre — mes y año</li>
            <li>Adjunto: el CSV, sin renombrar</li>
          </ul>
        </section>

        <section id="problemas" className="space-y-3">
          <h2 className="text-lg font-medium tracking-tight text-ink">Errores frecuentes</h2>
          <ul className="space-y-3">
            {problems.map((item) => (
              <li key={item.title}>
                <details className="rounded-2xl border border-line bg-paper px-4 py-3">
                  <summary className="cursor-pointer list-none text-sm font-medium text-ink [&::-webkit-details-marker]:hidden">
                    {item.title}
                  </summary>
                  <p className="mt-2 text-sm leading-relaxed text-navy">{item.body}</p>
                </details>
              </li>
            ))}
          </ul>
        </section>
      </article>
    </div>
  );
}
