import {
  HelpArticle,
  HelpLink,
  HelpProblems,
  HelpSeeAlso,
  HelpSteps,
} from "@/components/ayuda/HelpBits";

export default function AlePage() {
  return (
    <HelpArticle
      kicker="PMom"
      title="Para Ale"
      lede="Sos PMom. Al entrar ves el Timeline. Tu trabajo es crear el proyecto y completar quién trabaja. Las horas las carga Kike."
    >
      <HelpSteps
        steps={[
          {
            title: "Creá el proyecto",
            body: (
              <>
                Proyectos → <HelpLink href="/proyectos/nuevo">Nuevo proyecto</HelpLink>. El paso a paso está
                en <HelpLink href="/ayuda/proyecto-nuevo">Cargar un proyecto</HelpLink>.
              </>
            ),
          },
          {
            title: "Sumá el workstream y el equipo",
            body: "Agregar workstream, y en el workstream Asignar persona con su rol de trabajo.",
          },
          {
            title: "Si falta alguien en el catálogo",
            body: (
              <>
                La das de alta en Personas → <HelpLink href="/personas">Lista de personas</HelpLink>. El
                nombre tiene que coincidir con el que va a venir en la ficha, el apodo.
              </>
            ),
          },
          {
            title: "Confirmá con el equipo ya cargado",
            body: "Confirmado en On crea las filas de horas del proyecto y de cada persona. No se deshace.",
          },
        ]}
      />

      <HelpProblems
        items={[
          {
            title: "No veo Nuevo proyecto",
            body: "El rol en Usuarios no es PMom. Se lo pedís a un Admin.",
          },
          {
            title: "Ese ID de contrato ya está usado",
            body: "Otro proyecto tiene ese ID. Cambialo, o abrí el que ya existe en la lista.",
          },
          {
            title: "Confirmé antes de asignar",
            body: "Queda la fila del proyecto sin gente. Asigná a las personas y sus filas aparecen después.",
          },
          {
            title: "Saqué a alguien del equipo",
            body: "Su fila de horas queda. Confirmado no la borra.",
          },
          {
            title: "Toggl llama al proyecto de otra forma",
            body: (
              <>
                Se lo decís a Kike. Él lo unifica en la tabla. La guía está en{" "}
                <HelpLink href="/ayuda/horas-proyecto-nuevo">Horas de un proyecto nuevo</HelpLink>.
              </>
            ),
          },
          {
            title: "Toqué Roles y no cambió mi permiso",
            body: "Ese menú es el catálogo de trabajo (diseño, investigación). Tu permiso de entrada lo cambia un Admin en Usuarios.",
          },
        ]}
      />

      <p className="text-sm leading-relaxed text-navy">
        Kike es Staff y ve los mismos botones. Vos entrás al Timeline y el alta del proyecto es tuya. Él
        entra a Entregables y carga fichas y horas.
      </p>

      <HelpSeeAlso
        links={[
          { href: "/ayuda/proyecto-nuevo", label: "Cargar un proyecto" },
          { href: "/ayuda/kike", label: "Para Kike" },
        ]}
      />
    </HelpArticle>
  );
}
