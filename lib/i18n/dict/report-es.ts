const step = (title: string, body: string) => ({ title, body });
const shot = (src: string, alt: string, caption: string) => ({ src, alt, caption });
const problem = (title: string, body: string) => ({ title, body });

export const reportEs = {
  kicker: "Horas",
  title: "Cómo reportar las horas en Toggl",
  lede: "Esta página se puede leer sin entrar al sitio. El circuito es el mismo para todo el equipo: completar el mes en Toggl, bajar un CSV y mandarlo por mail.",
  navLabel: "En esta página",
  nav: [
    { href: "#circuito", label: "El circuito" },
    { href: "#csv", label: "Bajar el CSV" },
    { href: "#extension", label: "Más de una organización" },
    { href: "#mail", label: "El mail" },
    { href: "#problemas", label: "Errores frecuentes" },
  ],
  circuitTitle: "El circuito",
  circuit: [
    step("Cargá las horas en Toggl Track", "Entrá a [track.toggl.com](https://track.toggl.com) con tu usuario. Arriba a la izquierda, el workspace tiene que ser **Sociopúblico**. Cada hora lleva proyecto. Si el timer sigue corriendo, paraló antes de exportar."),
    step("Bajá el reporte del mes", "Si Toggl te deja, el camino es Reports → Detailed → columnas → Download CSV. Si estás en más de una organización, Toggl no te deja bajar el CSV: usá la extensión de Chrome."),
    step("Mandaló por mail", "Para [enrique@sociopublico.com](mailto:enrique@sociopublico.com), con copia a [sonia@sociopublico.com](mailto:sonia@sociopublico.com) y [ignacio@sociopublico.com](mailto:ignacio@sociopublico.com). Un archivo por mes. Asunto: “Horas Toggl — tu nombre — mes y año”."),
  ],
  csvTitle: "Bajar el CSV desde Reports",
  csvLead: "Sirve cuando Toggl te muestra Download y, entre los formatos, está CSV. Los nombres de la pantalla están en inglés.",
  csv: [
    {
      ...step("Abrí Reports y quedate en Detailed", "Menú izquierdo, Reports. Arriba de la pantalla, la pestaña es **Detailed**. Summary y Weekly no sirven."),
      shot: shot("/report-hours/paso-detailed.svg", "Menú Reports con la pestaña Detailed marcada y un rango de un mes.", "Reports, pestaña Detailed, y un rango de un solo mes."),
    },
    step("Elegí el mes", "El selector de fechas tiene que cubrir ese mes y nada más: del 1 al último día. Un archivo de todo el año mezcla meses. Mandá diciembre en un CSV y noviembre en otro."),
    {
      ...step("Dejá estas columnas", "En la tabla del reporte, abrí Columns. Tienen que estar marcadas, como mínimo:\n\n**Project**. Sin esto la hora no se carga.\n\n**Duration**. Aceptamos 1:30:00 y también 1.5.\n\n**Client**. Si la columna está, mejor.\n\n**Start date**. Con la fecha se sabe el mes.\n\nDescription, User, Email y Tags pueden quedar. No hace falta borrarlas."),
      shot: shot("/report-hours/paso-columnas.svg", "Lista de columnas con Project, Duration, Client y Start date marcadas.", "Project y Duration son obligatorias. Client y Start date también tienen que viajar en el archivo."),
    },
    {
      ...step("Download y CSV", "Arriba a la derecha, Download (a veces dice Export). Elegí **CSV**. PDF y Excel no se cargan. El archivo se llama parecido a `TogglTrack_Report_Detailed_report_from_12_01_2026_to_12_31_2026.csv`. No lo renombres y no lo vuelvas a guardar desde Excel."),
      shot: shot("/report-hours/paso-csv.svg", "Menú Download con CSV marcado y PDF y Excel sin elegir.", "El formato es CSV. El nombre del archivo deja el rango del mes."),
    },
  ],
  extTitle: "Si estás en más de una organización",
  extLead: [
    "Toggl no deja exportar el CSV a quien pertenece a más de una organización. La extensión agrega, en track.toggl.com, un botón rosa **Export CSV**. Baja solo las horas del workspace Sociopúblico, con las mismas columnas: Description, Duration, Project, Client, Tags y Start date.",
    "Funciona en Chrome, Edge y Brave. Hay que instalarla una vez, desde una carpeta. No está en la Chrome Web Store.",
  ],
  download: "Descargar la extensión",
  version: "Versión 1.1 · toggl-csv-exporter.zip",
  zip: "/report-hours/toggl-csv-exporter.zip",
  installTitle: "Instalarla",
  install: [
    step("Descargá el zip y descomprimilo", "Queda una carpeta `toggl-csv-exporter`. Adentro están `manifest.json` y `content.js`. No muevas esos archivos a otro lado."),
    step("Abrí la página de extensiones", "En la barra de Chrome escribí `chrome://extensions` y enter. También se llega con el menú de Chrome → Extensions → Manage Extensions. En Edge es `edge://extensions`."),
    {
      ...step("Activá el modo desarrollador", "Arriba a la derecha, **Developer mode** (Modo de desarrollador). Al prenderlo aparecen Load unpacked, Pack extension y Update."),
      shot: shot("/report-hours/extensiones.jpg", "Página chrome://extensions con Developer mode activado y el botón Load unpacked.", "Developer mode arriba a la derecha. Después, Load unpacked."),
    },
    {
      ...step("Cargá la carpeta, no el zip", "Load unpacked (Cargar descomprimida). En el selector, entrá a la carpeta descomprimida hasta ver `toggl-csv-exporter` y elegí esa. Es la que contiene manifest.json. Select Folder / Abrir."),
      shot: shot("/report-hours/elegir-carpeta.jpg", "Selector de carpeta de Chrome con la carpeta toggl-csv-exporter marcada.", "La carpeta a elegir se llama toggl-csv-exporter. No elijas el .zip."),
    },
    {
      ...step("Confirmá que quedó encendida", "En la lista tiene que aparecer **Toggl CSV Exporter**, versión 1.1, con el interruptor en azul. Si ves la 1.0, es la copia vieja: Remove y repetí el paso anterior con la carpeta nueva. El video de abajo se grabó con la 1.0; los botones son los mismos."),
      shot: shot("/report-hours/instalada.jpg", "Tarjeta Toggl CSV Exporter en chrome://extensions, con el interruptor encendido.", "Así se ve cuando Chrome ya la tomó. La de esta página dice 1.1; en el video figura 1.0."),
    },
    {
      ...step("Entrá a Toggl, en Sociopúblico", "Abrí [track.toggl.com/timer](https://track.toggl.com/timer). Arriba a la izquierda, abrí el selector y dejá el workspace Sociopúblico. Si tenés otra organización, no la uses para estas horas: la extensión las ignora."),
      shot: shot("/report-hours/organizacion.jpg", "Selector de organizaciones de Toggl con el workspace Sociopúblico marcado.", "Captura del video. El workspace de las horas es Sociopúblico, aunque tu usuario tenga otra organización."),
    },
    {
      ...step("Export CSV, Este mes o Mes pasado", "Abajo a la derecha aparece el botón rosa. Al tocarlo se abren dos opciones: **Este mes** (verde) y **Mes pasado** (azul). El botón pasa a decir “Bajando…” y Chrome descarga un CSV. El nombre es `TogglTrack_Report_Detailed_report__from_12_01_2026_to_12_31_2026_.csv`, con el mes que elegiste."),
      shot: shot("/report-hours/boton.jpg", "Toggl Track con el botón rosa Export y las opciones Este mes y Mes pasado.", "El botón rosa queda fijo abajo a la derecha. Este mes o Mes pasado."),
    },
  ],
  videoTitle: "Video de la instalación",
  videoBody: "El video baja la carpeta desde Drive. Ahora la carpeta se baja desde el botón de esta página. El resto —modo desarrollador, Load unpacked, la carpeta y el botón en Toggl— es igual.",
  videoSrc: "/report-hours/instrucciones.mp4",
  videoFallback: "Tu navegador no muestra el video. Los pasos de arriba alcanzan para instalarla.",
  mailTitle: "El mail",
  mailBody: "Cuando el CSV ya está en Descargas, mandalo. El enlace abre el mensaje con los destinatarios y un asunto para completar. El archivo no se adjunta solo.",
  mailButton: "Escribir el mail",
  mailItems: [
    "Para: **enrique@sociopublico.com**",
    "Copia: **sonia@sociopublico.com** y **ignacio@sociopublico.com**",
    "Asunto: Horas Toggl — tu nombre — mes y año",
    "Adjunto: el CSV, sin renombrar",
  ],
  problemsTitle: "Errores frecuentes",
  problems: [
    problem("No veo Download CSV, solo PDF, o el botón no hace nada", "Toggl esconde el CSV cuando tu usuario está en más de una organización. No es un error tuyo. Seguí la parte de la extensión de Chrome, más abajo."),
    problem("Bajé un Summary, un Weekly, un PDF o un Excel", "Eso no se puede cargar. Tiene que ser el reporte Detailed, en CSV. Volvé a Reports, elegí Detailed y Download → CSV."),
    problem("El archivo no tiene columna Project o Duration", "En Detailed, abrí Columns y dejá marcadas Project, Duration, Client y Start date. Sin Project y Duration el SMS lo marca como no compatible."),
    problem("Hay horas pero el proyecto está vacío", "En Toggl, cada entrada tiene que tener proyecto antes de exportar. Las filas sin Project se saltean. Si la extensión avisa que quedaron horas sin proyecto, asignales uno y bajá el archivo de nuevo."),
    problem("Dejé un timer corriendo", "Esa hora no entra al archivo. Parala en Toggl y volvé a exportar el mes."),
    problem("No aparece el botón rosa Export CSV", "Tenés que estar en https://track.toggl.com, con la sesión iniciada, y la extensión encendida en chrome://extensions. Recargá la página y esperá un segundo. Si Chrome está en español, Load unpacked se llama Cargar descomprimida. En Edge la dirección es edge://extensions. En Firefox no funciona."),
    problem("Elegí el zip y Chrome no la carga", "Load unpacked pide una carpeta, no el archivo .zip. Descomprimí primero. Adentro tiene que verse manifest.json al lado de content.js. Si hay otra carpeta adentro, elegí esa."),
    problem("Ya tenía la extensión y sigue fallando", "La de esta página es la versión 1.1. En el video se ve la 1.0. En chrome://extensions, Remove sobre Toggl CSV Exporter y volvé a cargar la carpeta nueva. Después recargá track.toggl.com."),
    problem("Dice que no hay horas de Sociopúblico", "El archivo solo incluye el workspace que se llama Sociopúblico o Sociopublico. Arriba a la izquierda tiene que estar ese workspace. Las horas cargadas en otra organización no salen. Si el aviso lista otros nombres y vos sí cargaste en Sociopúblico, reenviá ese texto a Enrique."),
    problem("Dice que la sesión no está activa", "Recargá track.toggl.com, entrá de nuevo y tocá Export CSV otra vez. No cierres la pestaña de Toggl antes de que baje el archivo."),
    problem("El mes del archivo no es el que trabajé", "Este mes es el mes calendario de tu computadora. Mes pasado es el anterior. No renombres el CSV: el nombre trae from_MM_DD_AAAA_to_MM_DD_AAAA y con eso se sabe el mes."),
    problem("Lo abrí con Excel y lo guardé", "Excel cambia comas, fechas y tildes. Mandá el CSV tal como lo bajó Toggl o la extensión, sin volver a guardarlo."),
    problem("Mandé el mail y no llegué a adjuntar el archivo", "El botón de mail abre el mensaje con los destinatarios y el asunto. El CSV hay que adjuntarlo a mano."),
    problem("Toggl me abrió otra aplicación, no track.toggl.com", "La extensión y este instructivo son para Toggl Track, en https://track.toggl.com. Si entrás a otro producto de Toggl, el botón no va a estar."),
  ],
};
