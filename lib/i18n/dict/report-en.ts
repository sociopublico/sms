const step = (title: string, body: string) => ({ title, body });
const shot = (src: string, alt: string, caption: string) => ({ src, alt, caption });
const problem = (title: string, body: string) => ({ title, body });

export const reportEn = {
  kicker: "Hours",
  title: "How to report hours in Toggl",
  lede: "You can read this page without signing in. The path is the same for the whole team: finish the month in Toggl, download a CSV, and email it.",
  navLabel: "On this page",
  nav: [
    { href: "#circuito", label: "The path" },
    { href: "#csv", label: "Download the CSV" },
    { href: "#extension", label: "More than one organization" },
    { href: "#mail", label: "The email" },
    { href: "#problemas", label: "Common problems" },
  ],
  circuitTitle: "The path",
  circuit: [
    step("Log hours in Toggl Track", "Go to [track.toggl.com](https://track.toggl.com) with your user. At the top left, the workspace has to be **Sociopúblico**. Every entry needs a project. If a timer is still running, stop it before you export."),
    step("Download the month’s report", "If Toggl lets you, the path is Reports → Detailed → columns → Download CSV. If you belong to more than one organization, Toggl will not let you download the CSV: use the Chrome extension."),
    step("Email it", "To [enrique@sociopublico.com](mailto:enrique@sociopublico.com), with a copy to [sonia@sociopublico.com](mailto:sonia@sociopublico.com) and [ignacio@sociopublico.com](mailto:ignacio@sociopublico.com). One file per month. Subject: “Horas Toggl — your name — month and year”."),
  ],
  csvTitle: "Download the CSV from Reports",
  csvLead: "Use this when Toggl shows Download and CSV is one of the formats. The labels on that screen are in English.",
  csv: [
    {
      ...step("Open Reports and stay on Detailed", "Left menu, Reports. At the top of the screen, the tab is **Detailed**. Summary and Weekly do not work."),
      shot: shot("/report-hours/paso-detailed.svg", "Reports menu with the Detailed tab selected and a one-month range.", "Reports, Detailed tab, and a range of a single month."),
    },
    step("Pick the month", "The date range has to cover that month and nothing else: from the 1st through the last day. A file for the whole year mixes months. Send December in one CSV and November in another."),
    {
      ...step("Keep these columns", "On the report table, open Columns. At least these have to be checked:\n\n**Project**. Without this the hour is not loaded.\n\n**Duration**. We accept 1:30:00 and also 1.5.\n\n**Client**. Better if the column is there.\n\n**Start date**. The date is how the month is known.\n\nDescription, User, Email, and Tags can stay. You don’t need to remove them."),
      shot: shot("/report-hours/paso-columnas.svg", "Column list with Project, Duration, Client, and Start date checked.", "Project and Duration are required. Client and Start date have to travel in the file too."),
    },
    {
      ...step("Download and CSV", "At the top right, Download (sometimes it says Export). Choose **CSV**. PDF and Excel are not loaded. The file is named something like `TogglTrack_Report_Detailed_report_from_12_01_2026_to_12_31_2026.csv`. Don’t rename it and don’t save it again from Excel."),
      shot: shot("/report-hours/paso-csv.svg", "Download menu with CSV selected and PDF and Excel not chosen.", "The format is CSV. The file name keeps the month range."),
    },
  ],
  extTitle: "If you are in more than one organization",
  extLead: [
    "Toggl does not let someone who belongs to more than one organization export the CSV. The extension adds a pink **Export CSV** button on track.toggl.com. It downloads only the Sociopúblico workspace hours, with the same columns: Description, Duration, Project, Client, Tags, and Start date.",
    "It works in Chrome, Edge, and Brave. Install it once, from a folder. It is not in the Chrome Web Store.",
  ],
  download: "Download the extension",
  version: "Version 1.1 · toggl-csv-exporter.zip",
  zip: "/report-hours/toggl-csv-exporter.zip",
  installTitle: "Install it",
  install: [
    step("Download the zip and unzip it", "You get a `toggl-csv-exporter` folder. Inside are `manifest.json` and `content.js`. Don’t move those files somewhere else."),
    step("Open the extensions page", "In the Chrome address bar type `chrome://extensions` and press enter. You can also get there from the Chrome menu → Extensions → Manage Extensions. In Edge it is `edge://extensions`."),
    {
      ...step("Turn on developer mode", "At the top right, **Developer mode**. Turning it on shows Load unpacked, Pack extension, and Update."),
      shot: shot("/report-hours/extensiones.jpg", "chrome://extensions with Developer mode on and the Load unpacked button.", "Developer mode at the top right. Then Load unpacked."),
    },
    {
      ...step("Load the folder, not the zip", "Load unpacked. In the picker, go into the unzipped folder until you see `toggl-csv-exporter` and choose that one. It is the folder that contains manifest.json. Select Folder / Open."),
      shot: shot("/report-hours/elegir-carpeta.jpg", "Chrome folder picker with the toggl-csv-exporter folder selected.", "The folder to choose is named toggl-csv-exporter. Don’t choose the .zip."),
    },
    {
      ...step("Check that it stayed on", "**Toggl CSV Exporter**, version 1.1, has to appear in the list, with the switch in blue. If you see 1.0, that is the old copy: Remove it and repeat the previous step with the new folder. The video below was recorded with 1.0; the buttons are the same."),
      shot: shot("/report-hours/instalada.jpg", "Toggl CSV Exporter card in chrome://extensions, with the switch on.", "This is how it looks once Chrome has it. The one on this page says 1.1; the video shows 1.0."),
    },
    {
      ...step("Open Toggl, on Sociopúblico", "Open [track.toggl.com/timer](https://track.toggl.com/timer). At the top left, open the picker and leave the Sociopúblico workspace. If you have another organization, don’t use it for these hours: the extension ignores them."),
      shot: shot("/report-hours/organizacion.jpg", "Toggl organization picker with the Sociopúblico workspace selected.", "Still from the video. The hours workspace is Sociopúblico, even if your user has another organization."),
    },
    {
      ...step("Export CSV, This month or Last month", "The pink button appears at the bottom right. Pressing it opens two options: **Este mes** (green) and **Mes pasado** (blue). The button changes to “Bajando…” and Chrome downloads a CSV. The name is `TogglTrack_Report_Detailed_report__from_12_01_2026_to_12_31_2026_.csv`, with the month you chose."),
      shot: shot("/report-hours/boton.jpg", "Toggl Track with the pink Export button and the Este mes and Mes pasado options.", "The pink button stays fixed at the bottom right. Este mes or Mes pasado."),
    },
  ],
  videoTitle: "Installation video",
  videoBody: "The video downloads the folder from Drive. The folder is now downloaded from the button on this page. The rest — developer mode, Load unpacked, the folder, and the button in Toggl — is the same.",
  videoSrc: "/report-hours/instrucciones.mp4",
  videoFallback: "Your browser does not show the video. The steps above are enough to install it.",
  mailTitle: "The email",
  mailBody: "Once the CSV is in Downloads, send it. The link opens the message with the recipients and a subject to complete. The file is not attached on its own.",
  mailButton: "Write the email",
  mailItems: [
    "To: **enrique@sociopublico.com**",
    "Copy: **sonia@sociopublico.com** and **ignacio@sociopublico.com**",
    "Subject: Horas Toggl — your name — month and year",
    "Attachment: the CSV, without renaming it",
  ],
  problemsTitle: "Common problems",
  problems: [
    problem("I don’t see Download CSV, only PDF, or the button does nothing", "Toggl hides the CSV when your user is in more than one organization. It is not your mistake. Follow the Chrome extension section below."),
    problem("I downloaded a Summary, a Weekly, a PDF, or an Excel file", "That cannot be loaded. It has to be the Detailed report, as CSV. Go back to Reports, choose Detailed, and Download → CSV."),
    problem("The file has no Project or Duration column", "In Detailed, open Columns and leave Project, Duration, Client, and Start date checked. Without Project and Duration, SMS marks it as incompatible."),
    problem("There are hours but the project is empty", "In Toggl, every entry needs a project before you export. Rows without Project are skipped. If the extension warns that some hours had no project, assign one and download the file again."),
    problem("I left a timer running", "That hour does not go into the file. Stop it in Toggl and export the month again."),
    problem("The pink Export CSV button does not appear", "You have to be on https://track.toggl.com, signed in, with the extension on in chrome://extensions. Reload the page and wait a second. If Chrome is in Spanish, Load unpacked is called Cargar descomprimida. In Edge the address is edge://extensions. It does not work in Firefox."),
    problem("I chose the zip and Chrome will not load it", "Load unpacked asks for a folder, not the .zip file. Unzip it first. You should see manifest.json next to content.js. If there is another folder inside, choose that one."),
    problem("I already had the extension and it still fails", "The one on this page is version 1.1. The video shows 1.0. In chrome://extensions, Remove Toggl CSV Exporter and load the new folder again. Then reload track.toggl.com."),
    problem("It says there are no Sociopúblico hours", "The file only includes the workspace named Sociopúblico or Sociopublico. That workspace has to be selected at the top left. Hours logged in another organization are left out. If the notice lists other names and you did log time in Sociopúblico, forward that text to Enrique."),
    problem("It says the session is not active", "Reload track.toggl.com, sign in again, and press Export CSV once more. Don’t close the Toggl tab before the file downloads."),
    problem("The file’s month is not the one I worked", "This month is your computer’s calendar month. Last month is the previous one. Don’t rename the CSV: the name carries from_MM_DD_YYYY_to_MM_DD_YYYY and that is how the month is known."),
    problem("I opened it in Excel and saved it", "Excel changes commas, dates, and accents. Send the CSV exactly as Toggl or the extension downloaded it, without saving it again."),
    problem("I sent the email and never attached the file", "The email button opens the message with the recipients and the subject. You have to attach the CSV yourself."),
    problem("Toggl opened another app, not track.toggl.com", "The extension and these instructions are for Toggl Track, at https://track.toggl.com. If you open another Toggl product, the button will not be there."),
  ],
};
