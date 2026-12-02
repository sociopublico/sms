import {
  HelpArticle,
  HelpLink,
  HelpProblems,
  HelpSeeAlso,
  HelpSteps,
} from "@/components/ayuda/HelpBits";

export default function SyncCsvPage() {
  return (
    <HelpArticle
      kicker="Guía"
      title="Sincronizar el CSV de alguien"
      lede={
        <>
          Está en Personas → <HelpLink href="/horas/sync">Sync de horas</HelpLink>. Lo ven PMom, Staff y
          Admin. Si no ves el menú Personas, sos PM o Lector: pedile la carga a Kike.
        </>
      }
    >
      <HelpSteps
        steps={[
          {
            title: "Conectá Google, una vez",
            body: "El botón dice Conectar mi cuenta de Google. PMom, Staff y Admin pueden. Esa cuenta tiene que poder leer la carpeta de horas y las fichas.",
          },
          {
            title: "Actualizá el estado",
            body: "Tocá Actualizar estado CSVs. El sitio lee las carpetas de Drive, una por persona.",
          },
          {
            title: "Abrí a la persona",
            body: "Cada archivo muestra el mes y el nombre, y si está cargado, pendiente o no compatible.",
          },
          {
            title: "Cargá el pendiente",
            body: "Tocá Cargar. El aviso dice cuántos proyectos entraron bien y cuáles quedaron “sin nombre conocido”, con la lista.",
          },
          {
            title: "Unificá los que no reconociste",
            body: (
              <>
                Esos nombres se resuelven en la{" "}
                <HelpLink href="/horas">tabla de horas</HelpLink>, con Unificar. La próxima carga del mismo
                nombre entra sola. El paso a paso está en{" "}
                <HelpLink href="/ayuda/horas-proyecto-nuevo">Horas de un proyecto nuevo</HelpLink>.
              </>
            ),
          },
        ]}
      />

      <HelpProblems
        items={[
          {
            title: "El proyecto no existe, o Toggl lo llama distinto",
            body: "Unificá con el proyecto que ya está en el SMS. Crear otro es el alta de Ale, en Nuevo proyecto, y no arregla un nombre mal escrito.",
          },
          {
            title: "“No es un Detailed usable” o “CSV vacío”",
            body: "El archivo tiene que ser el export Detailed de Toggl, con columnas Project y Duration. Si están, también Client y la fecha. Un Summary u otro formato queda en no compatibles.",
          },
          {
            title: "El archivo dice “sin mes”",
            body: "El nombre no deja leer el mes. Hace falta un rango from … to … o una fecha en el nombre. Renombrá el archivo o volvé a exportarlo, y actualizá el estado.",
          },
          {
            title: "“El archivo no tiene persona asignada”",
            body: (
              <>
                La carpeta de Drive no coincide con nadie del catálogo. El nombre de la carpeta tiene que ser
                el de la persona. Si la persona no existe, Ale la da de alta en{" "}
                <HelpLink href="/personas">Lista de personas</HelpLink>.
              </>
            ),
          },
          {
            title: "No puedo leer el archivo o la ficha",
            body: "La cuenta de Google no está conectada, o el archivo no está compartido con esa cuenta. Conectá de nuevo y compartí la carpeta o el spreadsheet.",
          },
          {
            title: "Volví a cargar el mismo mes",
            body: "Pisa las horas de esa persona en ese mes. No las duplica.",
          },
          {
            title: "Un archivo viejo, de julio 2026 para atrás",
            body: "Puede figurar ya cubierto por la planilla histórica. No hace falta recargarlo para completar el pasado.",
          },
          {
            title: "Aparece “Pisar tabla de horas”",
            body: "Solo lo ve Admin. Reemplaza la planilla entera. No es el paso para sumar el CSV de una persona. PMom y Staff no tienen ese botón.",
          },
          {
            title: "Skip",
            body: "Es para un archivo que no corresponde. Un archivo que falló se vuelve a cargar, no se saltea.",
          },
        ]}
      />

      <HelpSeeAlso
        links={[
          { href: "/ayuda/kike", label: "Para Kike" },
          { href: "/ayuda/horas-proyecto-nuevo", label: "Horas de un proyecto nuevo" },
        ]}
      />
    </HelpArticle>
  );
}
