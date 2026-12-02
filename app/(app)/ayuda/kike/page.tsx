import {
  HelpArticle,
  HelpLink,
  HelpProblems,
  HelpSection,
  HelpSeeAlso,
  HelpSteps,
} from "@/components/ayuda/HelpBits";

export default function KikePage() {
  return (
    <HelpArticle
      kicker="Staff"
      title="Para Enrique (Kike)"
      lede={
        <>
          Sos Staff. Al entrar ves <HelpLink href="/staff">Entregables</HelpLink>. La ficha está dentro de
          cada proyecto. Las horas están en Personas →{" "}
          <HelpLink href="/horas/sync">Sync de horas</HelpLink>.
        </>
      }
    >
      <HelpSection title="La ficha">
        <HelpSteps
          steps={[
            {
              title: "Abrí el proyecto",
              body: "En la ficha, Importar de ficha spreadsheet. También lo ve un PM.",
            },
            {
              title: "Pegá la URL del spreadsheet",
              body: "Tiene que ser un Google Sheets con la pestaña Proyecto. La cuenta conectada en Sync tiene que poder leerlo.",
            },
            {
              title: "Qué trae",
              body: "Datos de contrato, contactos, y el equipo y los entregables. Equipo y entregables caen en el primer workstream.",
            },
          ]}
        />
      </HelpSection>

      <HelpSection title="Las horas">
        <p className="text-sm leading-relaxed text-navy">
          El CSV de cada persona se carga en{" "}
          <HelpLink href="/ayuda/sync-csv">Sync de un CSV</HelpLink>. Si el nombre de Toggl no es el del
          SMS, se unifica en la{" "}
          <HelpLink href="/ayuda/horas-proyecto-nuevo">tabla</HelpLink>.
        </p>
      </HelpSection>

      <HelpProblems
        items={[
          {
            title: "“Esa URL no es de un spreadsheet de Google”",
            body: "Tiene que ser un link de docs.google.com/spreadsheets, no la carpeta de Drive ni un PDF.",
          },
          {
            title: "“La ficha no tiene la pestaña Proyecto”",
            body: "El spreadsheet necesita esa pestaña, con ese nombre.",
          },
          {
            title: "No puedo leer la ficha",
            body: "Compartila con la cuenta de Google conectada en Sync de horas, o usá un link que esa cuenta pueda abrir.",
          },
          {
            title: "“Ese ID de contrato ya está usado por otro proyecto”",
            body: "La ficha trae un ID que ya tiene otro proyecto. Corregilo en el spreadsheet o en el proyecto que ya existe, y volvé a importar.",
          },
          {
            title: "El proyecto es interno y el cliente no cambió",
            body: "El aviso dice que no cambió el cliente. En un interno, el cliente queda como interno.",
          },
          {
            title: "Equipo y entregables fueron a un workstream que no era",
            body: "Si hay más de uno, entran en el primero. Movelos a mano en el workstream que corresponde, o dejá un solo workstream antes de importar.",
          },
          {
            title: "“No está en Personas” o “No está en Roles”",
            body: "Ese nombre se saltea y el resto entra. Si falta la persona, se lo pedís a Ale para que la dé de alta con el mismo apodo. El rol de trabajo se crea en Personas → Roles.",
          },
          {
            title: "No veo “Pisar tabla de horas”",
            body: "Ese botón es de Admin y reemplaza la planilla entera. Para sumar el CSV de una persona usás Cargar.",
          },
          {
            title: "También veo Nuevo proyecto",
            body: "El permiso de Staff lo muestra. El alta del proyecto la hace Ale.",
          },
        ]}
      />

      <HelpSeeAlso
        links={[
          { href: "/ayuda/sync-csv", label: "Sync de un CSV" },
          { href: "/ayuda/horas-proyecto-nuevo", label: "Horas de un proyecto nuevo" },
          { href: "/ayuda/ale", label: "Para Ale" },
        ]}
      />
    </HelpArticle>
  );
}
