import { HelpArticle, HelpLink, HelpSection, HelpSeeAlso } from "@/components/ayuda/HelpBits";

export default function AyudaHomePage() {
  return (
    <HelpArticle
      kicker="Ayuda"
      title="Cómo funciona el sitio"
      lede="El SMS es donde vive el trabajo de Socio Público: proyectos, equipo, entregables y horas. Esta página es el mapa. Las otras explican un trámite por vez."
    >
      <HelpSection title="De un cliente a la semana">
        <p>
          Un cliente tiene uno o más proyectos. El proyecto tiene un nombre para leerlo y un ID de contrato.
          Adentro hay workstreams. En cada workstream están el equipo y los entregables.
        </p>
        <p>
          El equipo es una persona del catálogo más un rol de trabajo (diseño, investigación, PM). El timeline
          muestra las tareas de esos workstreams, semana a semana.
        </p>
        <p>
          La persona del catálogo (Ale, Kike, Juli) es distinta de la cuenta con la que entrás. La cuenta es tu
          mail @sociopublico.com. Alguien puede estar en un proyecto y no haber entrado nunca al sitio.
        </p>
      </HelpSection>

      <HelpSection title="Las horas llegan por otro lado">
        <p>
          Las horas de cada mes vienen del CSV de Toggl que está en Drive. El archivo trae el nombre del
          proyecto tal como está en Toggl. Si ese nombre es el mismo que en el SMS, las horas caen solas. Si
          es distinto, se unifica una vez y después queda recordado.
        </p>
        <p>
          <HelpLink href="/ayuda/horas-proyecto-nuevo">Horas de un proyecto nuevo</HelpLink>
          {" · "}
          <HelpLink href="/ayuda/sync-csv">Sync de un CSV</HelpLink>
          {" · "}
          <HelpLink href="/reportar-horas">Cómo reportar las horas en Toggl</HelpLink>
        </p>
      </HelpSection>

      <HelpSection title="Quién hace qué">
        <p>
          <HelpLink href="/ayuda/ale">Ale</HelpLink> es PMom. Al entrar ve el Timeline. Crea el proyecto,
          completa quién trabaja y da de alta personas en el catálogo.
        </p>
        <p>
          <HelpLink href="/ayuda/kike">Enrique (Kike)</HelpLink> es Staff. Al entrar ve Entregables. Importa la
          ficha del spreadsheet y carga las horas desde el CSV.
        </p>
        <p>
          <HelpLink href="/ayuda/pms">Mer, Jose, Mich y Glori</HelpLink> son PM. Cargan entregables y pueden
          retocar la ficha, el equipo, el timeline y los entregables de un proyecto que ya existe.
        </p>
      </HelpSection>

      <HelpSection title="Qué ves en el menú">
        <div className="overflow-x-auto rounded-2xl border border-line bg-paper">
          <table className="w-full min-w-[36rem] border-collapse text-sm">
            <caption className="sr-only">Qué menú ve cada rol</caption>
            <thead>
              <tr className="border-b border-line text-left text-muted">
                <th className="px-3 py-2 font-medium">Rol</th>
                <th className="px-3 py-2 font-medium">Timeline, lista y entregables</th>
                <th className="px-3 py-2 font-medium">Nuevo proyecto</th>
                <th className="px-3 py-2 font-medium">Personas (horas y sync)</th>
                <th className="px-3 py-2 font-medium">Usuarios y logs</th>
              </tr>
            </thead>
            <tbody className="text-navy">
              <tr className="border-b border-line">
                <th className="px-3 py-2 text-left font-medium text-ink">PMom (Ale)</th>
                <td className="px-3 py-2">Sí</td>
                <td className="px-3 py-2">Sí</td>
                <td className="px-3 py-2">Sí</td>
                <td className="px-3 py-2">No</td>
              </tr>
              <tr className="border-b border-line">
                <th className="px-3 py-2 text-left font-medium text-ink">Staff (Kike)</th>
                <td className="px-3 py-2">Sí</td>
                <td className="px-3 py-2">Sí</td>
                <td className="px-3 py-2">Sí</td>
                <td className="px-3 py-2">No</td>
              </tr>
              <tr className="border-b border-line">
                <th className="px-3 py-2 text-left font-medium text-ink">PM</th>
                <td className="px-3 py-2">Sí</td>
                <td className="px-3 py-2">No</td>
                <td className="px-3 py-2">No</td>
                <td className="px-3 py-2">No</td>
              </tr>
              <tr className="border-b border-line">
                <th className="px-3 py-2 text-left font-medium text-ink">Admin</th>
                <td className="px-3 py-2">Sí</td>
                <td className="px-3 py-2">Sí</td>
                <td className="px-3 py-2">Sí</td>
                <td className="px-3 py-2">Sí</td>
              </tr>
              <tr>
                <th className="px-3 py-2 text-left font-medium text-ink">Lector</th>
                <td className="px-3 py-2">Sí, sin editar</td>
                <td className="px-3 py-2">No</td>
                <td className="px-3 py-2">No</td>
                <td className="px-3 py-2">No</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p>
          PMom abre el Timeline. Staff abre{" "}
          <HelpLink href="/staff">Entregables</HelpLink>. PM, Admin y Lector abren el Timeline.
        </p>
        <p>
          El ítem Roles, dentro de Personas, es la lista de roles de trabajo. El permiso con el que entrás
          (PMom, Staff, PM, Admin o Lector) lo asigna un Admin en Usuarios.
        </p>
      </HelpSection>

      <HelpSeeAlso
        links={[
          { href: "/ayuda/proyecto-nuevo", label: "Proyecto nuevo" },
          { href: "/ayuda/horas-proyecto-nuevo", label: "Horas de un proyecto nuevo" },
          { href: "/ayuda/sync-csv", label: "Sync de un CSV" },
        ]}
      />
    </HelpArticle>
  );
}
