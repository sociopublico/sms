import {
  HelpArticle,
  HelpLink,
  HelpProblems,
  HelpSection,
  HelpSeeAlso,
  HelpSteps,
} from "@/components/ayuda/HelpBits";

export default function ProyectoNuevoPage() {
  return (
    <HelpArticle
      kicker="Guía"
      title="Cargar un proyecto"
      lede={
        <>
          Este trámite lo hace Ale, que es PMom. Staff y Admin también ven el botón, porque el permiso es el
          mismo. Si en Proyectos no aparece Nuevo proyecto, sos PM o Lector: pedile el alta a Ale.
        </>
      }
    >
      <HelpSteps
        steps={[
          {
            title: "Abrí Nuevo proyecto",
            body: (
              <>
                Está en Proyectos →{" "}
                <HelpLink href="/proyectos/nuevo">Nuevo proyecto</HelpLink>. Lo ven PMom, Staff y Admin.
              </>
            ),
          },
          {
            title: "Completá la ficha mínima",
            body: (
              <>
                Nombre, tipo (cliente o interno), cliente (podés crear uno nuevo), fecha de firma e ID de
                contrato. El ID se sugiere con el cliente, el nombre y la fecha de firma, y se puede editar.
                Elegí el estado y tocá Crear proyecto.
              </>
            ),
          },
          {
            title: "Agregá un workstream",
            body: (
              <>
                En la ficha, sección Workstreams, tocá Agregar workstream. El equipo y los entregables viven
                ahí. Si el proyecto dice “todavía no tiene workstreams”, falta este paso.
              </>
            ),
          },
          {
            title: "Asigná persona y rol",
            body: (
              <>
                Abrí el workstream y tocá Asignar persona. La persona tiene que existir en Personas →{" "}
                <HelpLink href="/personas">Lista de personas</HelpLink> (PMom, Staff y Admin). El PM no llega
                a esa pantalla: si falta alguien, se lo pide a Ale.
              </>
            ),
          },
          {
            title: "Confirmá cuando el equipo está",
            body: (
              <>
                En la ficha, pasá Confirmado a On. Eso crea la fila del proyecto y una fila por cada persona
                del equipo en la planilla de horas. No se puede deshacer. Si después sumás a alguien, se
                agrega su fila. Si lo sacás del equipo, la fila de horas queda.
              </>
            ),
          },
        ]}
      />

      <HelpSection title="Quién más toca el equipo">
        <p>
          Un PM también puede confirmar o cambiar el equipo de un proyecto que ya existe. Eso escribe las
          mismas filas de horas, y no le abre la{" "}
          <HelpLink href="/horas">tabla</HelpLink> ni el{" "}
          <HelpLink href="/horas/sync">sync</HelpLink>.
        </p>
        <p>
          La lista de proyectos marca la ficha incompleta cuando falta alguno de estos datos: nombre, ID de
          contrato, cliente, fecha de firma, propuesta, carpeta, duración prevista, fin de contrato, agenda
          de pagos o punto de cobro.
        </p>
      </HelpSection>

      <HelpProblems
        items={[
          {
            title: "No aparece Nuevo proyecto",
            body: "Sos PM o Lector. El alta la hace Ale.",
          },
          {
            title: "Ese ID de contrato ya está usado",
            body: "Cada proyecto tiene un ID único. Editá el que se sugirió, o buscá el proyecto en la lista: puede que ya exista.",
          },
          {
            title: "La persona no está para asignar",
            body: "Primero se da de alta en Lista de personas. El nombre tiene que ser el que usa el equipo, el apodo.",
          },
          {
            title: "Confirmé y en horas no está el equipo",
            body: "Confirmar antes de asignar crea la fila del proyecto sin gente. Asigná a las personas y sus filas aparecen después.",
          },
          {
            title: "Saqué a alguien del equipo y sigue en horas",
            body: "La fila de horas queda. Confirmado suma gente; no la borra.",
          },
        ]}
      />

      <HelpSeeAlso
        links={[
          { href: "/ayuda/ale", label: "Para Ale" },
          { href: "/ayuda/horas-proyecto-nuevo", label: "Horas de un proyecto nuevo" },
        ]}
      />
    </HelpArticle>
  );
}
