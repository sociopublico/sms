import {
  HelpArticle,
  HelpLink,
  HelpProblems,
  HelpSeeAlso,
  HelpSteps,
} from "@/components/ayuda/HelpBits";

export default function HorasProyectoNuevoPage() {
  return (
    <HelpArticle
      kicker="Guía"
      title="Horas de un proyecto nuevo"
      lede={
        <>
          La tabla está en Personas → <HelpLink href="/horas">Tabla de horas</HelpLink>. La ven PMom, Staff y
          Admin. Kike (Staff) es quien carga estas horas. El CSV no usa el nombre del SMS: usa el de Toggl.
        </>
      }
    >
      <HelpSteps
        steps={[
          {
            title: "El proyecto ya existe",
            body: "Si Ale lo confirmó con el equipo, la tabla ya tiene una fila del proyecto y una por cada persona.",
          },
          {
            title: "El CSV trae el nombre de Toggl",
            body: "Al cargar el archivo de alguien, cada línea busca un proyecto por ese nombre, no por el ID de contrato.",
          },
          {
            title: "Si el nombre coincide, entra solo",
            body: "Las horas de ese mes quedan en el proyecto.",
          },
          {
            title: "Si no coincide, aparece la i roja",
            body: "Pasá el mouse por la i. El tooltip dice: “Proyecto - cliente no reconocido, es necesario unificar con un proyecto existente”.",
          },
          {
            title: "Unificar",
            body: "Tocá Unificar, elegí el proyecto del SMS y confirmá. Las horas de las personas en común se suman. Quien solo estaba en el nombre de Toggl pasa al proyecto elegido. Ese nombre queda como vínculo para la próxima carga.",
          },
          {
            title: "O vincularlo desde la ficha",
            body: "En el proyecto, Ver vínculos, y elegí el nombre que trae Toggl. Pueden hacerlo quienes editan la ficha: PMom, Staff, PM y Admin. Unificar desde la tabla es de quien ve Personas.",
          },
        ]}
      />

      <HelpProblems
        items={[
          {
            title: "Hay una i roja en el nombre",
            body: "Unificá con el proyecto que ya existe. Crear otro proyecto para que “coincida” deja las horas partidas.",
          },
          {
            title: "La i es celeste",
            body: "El tooltip dice: “Es necesario vincular este proyecto desde la lista de proyectos”. Vinculalo en Ver vínculos, o unificalo desde la tabla.",
          },
          {
            title: "Soy PM y no veo la tabla",
            body: (
              <>
                El menú Personas no está para PM. Avisale a Kike para que unifique. La guía está en{" "}
                <HelpLink href="/ayuda/sync-csv">Sync de un CSV</HelpLink>.
              </>
            ),
          },
          {
            title: "Quiero corregir un número a mano",
            body: "En la tabla, “Sí, editar a mano”. El formato es 12:30 o 12.5. PROY es el presupuesto; las columnas del mes son las horas reales. Editar el mes a mano puede pisar lo que después vuelve a traer el CSV.",
          },
        ]}
      />

      <HelpSeeAlso
        links={[
          { href: "/ayuda/sync-csv", label: "Sync de un CSV" },
          { href: "/ayuda/kike", label: "Para Kike" },
        ]}
      />
    </HelpArticle>
  );
}
