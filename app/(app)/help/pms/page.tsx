import {
  HelpArticle,
  HelpLink,
  HelpProblems,
  HelpSection,
  HelpSeeAlso,
  HelpSteps,
} from "@/components/ayuda/HelpBits";

export default function PmsPage() {
  return (
    <HelpArticle
      kicker="PM"
      title="Para Mer, Jose, Mich y Glori"
      lede="Son PM. Ven Timeline, Lista de proyectos y Entregables. En un proyecto que ya existe pueden retocar la ficha, el equipo, las semanas del timeline y los entregables."
    >
      <HelpSteps
        steps={[
          {
            title: "Entrá al workstream",
            body: (
              <>
                <HelpLink href="/proyectos">Lista de proyectos</HelpLink>, el proyecto, y el workstream. Los
                entregables también se ven en <HelpLink href="/staff">Entregables</HelpLink>.
              </>
            ),
          },
          {
            title: "Agregá el entregable",
            body: "Tipo Producto u Horas, descripción, si dispara factura y el porcentaje, fecha de entrega, link y si ya está facturado.",
          },
          {
            title: "Editá la ficha si hace falta",
            body: "En el proyecto, Editar. Desde ahí también se puede crear un cliente nuevo. Importar de ficha spreadsheet trae los datos del spreadsheet.",
          },
          {
            title: "El equipo y el timeline",
            body: "En el workstream, Asignar persona. En el timeline, las tareas de cada semana. Confirmar el proyecto o cambiar el equipo puede crear filas en la planilla de horas. Eso no abre la tabla ni el sync.",
          },
        ]}
      />

      <HelpSection title="Retención de archivos">
        <p>
          Cuando pasaron 90 días de la finalización real, aparece el aviso Retención pendiente. Ya ordené
          los archivos cierra el aviso. No aplica lo cierra cuando el proyecto no entra en la política.
        </p>
      </HelpSection>

      <HelpProblems
        items={[
          {
            title: "No veo Nuevo proyecto, Personas, Sync ni Usuarios",
            body: "El rol PM ve Timeline, Lista de proyectos y Entregables. Si una de esas otras direcciones te devuelve al inicio, el permiso está bien. El alta del proyecto es de Ale. Las horas son de Kike.",
          },
          {
            title: "La importación dice que alguien no está en Personas o en Roles",
            body: "Ese nombre se saltea. Se lo pedís a Ale, que da de alta a la persona con el mismo apodo.",
          },
          {
            title: "Toggl llama al proyecto de otra forma",
            body: (
              <>
                Se lo decís a Kike para que unifique. También podés vincular el nombre en la ficha, en Ver
                vínculos. El detalle está en{" "}
                <HelpLink href="/ayuda/horas-proyecto-nuevo">Horas de un proyecto nuevo</HelpLink>.
              </>
            ),
          },
          {
            title: "Volví a importar la ficha y no se duplicó un entregable",
            body: "Uno con la misma descripción no se carga de nuevo. Uno nuevo entra en el primer workstream. Si hay varios, el aviso lo dice.",
          },
          {
            title: "Archivé un entregable",
            body: "Deja de verse en la ficha y deja de contar para facturación.",
          },
          {
            title: "Un entregable sin fecha, o con la fecha vencida",
            body: "Se ve en Entregables, en los grupos de sin fecha y de vencidos pendientes de facturar.",
          },
          {
            title: "Cambié el fin de contrato y se completó el fin real",
            body: "Si el fin real estaba vacío, toma la misma fecha. Después se puede editar aparte.",
          },
        ]}
      />

      <HelpSeeAlso
        links={[
          { href: "/ayuda/proyecto-nuevo", label: "Cargar un proyecto" },
          { href: "/ayuda/ale", label: "Para Ale" },
          { href: "/ayuda/kike", label: "Para Kike" },
        ]}
      />
    </HelpArticle>
  );
}
