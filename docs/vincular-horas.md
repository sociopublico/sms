# Vínculo horas ↔ proyectos

Foto de producción del 3 de diciembre de 2026 (`Sociopublico Management System`). Sirve para repasar qué falta unir.

El vínculo es `time_entries.project_id`. Una fila sin ese id no está en ningún proyecto. Ninguna fila apunta a un proyecto que ya no existe.

De 1012 filas de horas, 463 están vinculadas (27 proyectos) y 549 no (71 etiquetas de Drive, 7.777,46 h). De 51 proyectos, 24 no tienen ni filas ni alias de horas.

## Horas sin proyecto

Cada fila es una etiqueta de Drive (`cliente` + `proyecto` del CSV), no una persona-mes. Al vincular, esas filas pasan al proyecto del SMS.

| Cliente | Etiqueta de horas | Filas | Horas | Desde | Hasta |
| --- | --- | ---: | ---: | --- | --- |
| Sociopúblico | Business Development | 30 | 603,43 | 2025-11 | 2026-11 |
| CAF | Red | 26 | 586,56 | 2025-01 | 2026-10 |
| Sociopúblico | Internas (reunión de equipo) | 69 | 577,16 | 2025-01 | 2026-11 |
| ILDA | GDB | 16 | 446,25 | 2025-01 | 2025-06 |
| Sociopúblico | Aprendizaje - Investigación | 23 | 420,00 | 2025-11 | 2026-11 |
| PEW | Biomed Fellows | 25 | 328,92 | 2025-01 | 2026-02 |
| GWL IV 2025/26 | Flagship - Consolidating influence in volatile times | 18 | 325,31 | 2025-11 | 2026-10 |
| GWL III 2024 | Website y flagship | 5 | 324,37 | 2025-01 | 2025-01 |
| Sociopúblico | Comunicación | 29 | 271,60 | 2025-01 | 2026-11 |
| Bunge | OportunaMENTE - Mantenimiento | 20 | 261,26 | 2025-11 | 2026-10 |
| Soapbox | ICG - AI Program & Business Development | 8 | 257,72 | 2026-03 | 2026-10 |
| OSF | Network Grants | 6 | 245,50 | 2026-03 | 2026-10 |
| Metropolis | Data Visualization Platform | 5 | 210,78 | 2025-01 | 2025-02 |
| Metropolis | Metro Futures | 19 | 208,44 | 2025-05 | 2026-02 |
| Bunge | OportunaMENTE - Plataforma de Desarrollo Temprano | 2 | 168,92 | 2025-01 | 2025-01 |
| ODI | Humanitarian ecosystem | 7 | 165,32 | 2026-07 | 2026-11 |
| Sociopúblico | Mantenimiento Interno | 16 | 159,09 | 2025-12 | 2026-11 |
| R4D | Africa LEEPS | 19 | 154,24 | 2025-01 | 2025-12 |
| Sociopúblico | Sin proyecto específico | 39 | 136,63 | 2025-01 | 2026-10 |
| BID | CMF - Green Coalition knowledge hub | 10 | 132,98 | 2025-11 | 2026-02 |
| GWL | UNGA (data analysis) | 2 | 115,23 | 2026-09 | 2026-10 |
| BID | Finnovation | 7 | 107,75 | 2025-06 | 2025-08 |
| WB IBRD | CHVA - SCFI - CHRI | 6 | 102,75 | 2025-02 | 2026-02 |
| ACED | Strategy 2030 | 7 | 84,68 | 2025-11 | 2026-10 |
| Sociopúblico | AI Think Tanks 3rd Cohort | 7 | 78,20 | 2025-05 | 2025-08 |
| MDIF | Taller IA | 3 | 76,38 | 2026-09 | 2026-10 |
| Soapbox | WRI videos | 6 | 71,17 | 2025-12 | 2026-07 |
| BID | KIC - Diseño piezas SADs | 8 | 68,58 | 2025-01 | 2025-10 |
| Ford Foundation | GREJ capacity building | 4 | 64,17 | 2025-01 | 2025-03 |
| Sociopúblico | Wonkcomms | 10 | 64,07 | 2025-03 | 2026-10 |
| Williams | Comunicación | 5 | 57,40 | 2025-03 | 2025-07 |
| Panorama Global | Feminist Foreign Policy (FFPC) | 7 | 50,08 | 2025-03 | 2025-08 |
| Bofill | Usos punteros | 3 | 49,83 | 2025-01 | 2025-02 |
| R4D | Governance Action Hub | 2 | 48,35 | 2025-01 | 2025-04 |
| OTT | (Mantenimiento 2024-2025) Web Institucional | 10 | 46,11 | 2025-01 | 2025-08 |
| NPA | Sesiones ideacion | 1 | 46,00 | 2026-11 | 2026-11 |
| BID | INE - Serebrisky | 3 | 43,75 | 2025-03 | 2025-05 |
| Sociopúblico | Influectuals - MTI | 6 | 42,67 | 2025-03 | 2026-03 |
| BID | Taller Retiro República Dominicana | 2 | 39,50 | 2026-02 | 2026-03 |
| R Street | AI Learning and Development | 1 | 39,00 | 2026-09 | 2026-09 |
| Sociopúblico | Leads (reuniones+materiales) | 5 | 38,75 | 2026-06 | 2026-10 |
| GSLC | New website | 3 | 34,73 | 2025-01 | 2025-01 |
| (sin cliente) | BID - CMF | 1 | 31,73 | 2026-11 | 2026-11 |
| BID | KLD influence | 3 | 30,50 | 2025-02 | 2025-05 |
| Soapbox | IFS Chancellor | 1 | 30,50 | 2025-05 | 2025-05 |
| EITI | Installation for EITI conference | 3 | 28,75 | 2026-07 | 2026-09 |
| BID | Reporte e-Commerce | 4 | 27,00 | 2026-03 | 2026-06 |
| UNDP | Global Dissability Fund | 1 | 26,50 | 2026-11 | 2026-11 |
| World Bank | Digital Flipbooks | 6 | 24,00 | 2026-06 | 2026-10 |
| Sociopúblico | SMS | 1 | 24,00 | 2026-11 | 2026-11 |
| U Talca | Talleres | 2 | 22,00 | 2025-12 | 2025-12 |
| EITI | Comms toolkit - guidance for countries | 2 | 19,83 | 2025-11 | 2025-12 |
| ACED | New image, online | 2 | 18,23 | 2025-04 | 2025-04 |
| Sociopúblico | #Aprendizaje | 1 | 16,50 | 2026-11 | 2026-11 |
| Cornell University | Migrants rights mantenimiento | 4 | 15,75 | 2025-10 | 2026-12 |
| (sin cliente) | Data Visualisation | 1 | 14,00 | 2026-11 | 2026-11 |
| BID | IDBG AI KLD | 1 | 13,92 | 2025-03 | 2025-03 |
| FIC | Encuesta de salud - Tabaco | 2 | 13,00 | 2025-11 | 2025-12 |
| (sin cliente) | GWL institutional website | 1 | 9,50 | 2026-11 | 2026-11 |
| Sociopúblico | Sociorecursos | 1 | 9,00 | 2026-11 | 2026-11 |
| News Product Alliance | Sesiones ideacion | 1 | 7,50 | 2026-10 | 2026-10 |
| GWL II 2023 | Data flagship | 1 | 7,25 | 2025-06 | 2025-06 |
| Bunge | OportunaMENTE | 1 | 7,00 | 2026-11 | 2026-11 |
| - | AI implementation | 1 | 7,00 | 2026-11 | 2026-11 |
| IFC | Webisodes | 1 | 5,00 | 2026-11 | 2026-11 |
| Women’s Link Worldwide | Rebranding | 1 | 4,20 | 2025-01 | 2025-01 |
| GWL | UNSG Debate | 1 | 4,00 | 2026-07 | 2026-07 |
| - | Migrant Rights | 1 | 3,00 | 2026-11 | 2026-11 |
| Unido | Global Matchmaking | 1 | 2,00 | 2026-11 | 2026-11 |
| Luminate | Evento Buenos Aires | 2 | 1,17 | 2025-01 | 2025-03 |
| New America | Diseño slide deck | 1 | 1,00 | 2026-09 | 2026-09 |

Varias etiquetas se parecen a un proyecto que ya existe y está en la lista de abajo, todavía sin alias: Bunge «OportunaMENTE», MDIF «Taller IA», NPA «Sesiones ideacion», ODI «Humanitarian ecosystem», Unido «Global Matchmaking».

## Proyectos sin horas

24 proyectos. Tampoco tienen alias. Si el nombre está vacío en la ficha, figura el `code`.

| Cliente | Proyecto | Estado en timeline |
| --- | --- | --- |
| AI4TT | `SIN-FICHA-ai4tt-capacity-building` | Pausado |
| B&B | Oportunamente 2026: mantenimiento y mejoras | Mantenimiento |
| B&B | `SIN-FICHA-b-b-fractal-mejoras` | Finalizado |
| B&B | `SIN-FICHA-b-b-oportunamente-2026-mejoras` | Mantenimiento |
| BID COF RD | `SIN-FICHA-bid-cof-rd-taller-equipo-pa-s` | Finalizado |
| BID HRD | Diseño Career Management Framework | En curso |
| Capita | `SIN-FICHA-capita-web-institucional-mantenimiento-de-rutina` | Mantenimiento |
| CPI | `SIN-FICHA-cpi-web-institucional` | En curso |
| EITI | Impact stories | En curso |
| GWL | Acompañamiento estratégico | En curso |
| ICG | `SIN-FICHA-icg-ai-implementation` | En curso |
| MDIF | Taller sobre IA para medios de ALC | En curso |
| NPA | Workshops de ideación | En curso |
| ODI | Scrolly humanitarian ecosystem | En curso |
| Openfields | Mejoras web | Mantenimiento |
| Openfields | `SIN-FICHA-openfields-web-brand-refresh` | En curso |
| OSF | Narrative | En curso |
| Pew | Events support | En curso |
| Pew | `SIN-FICHA-pew-funding-practices-lab-web` | En curso |
| TecSalud | `TecSalud_Bolsa-de-horas-UX-Write_2026-04` | En curso |
| UNICEF | `SIN-FICHA-unicef-repositioning-strategy` | Finalizado |
| UNIDO | `SIN-FICHA-unido-global-matchmaking-platform-sistema-de-gesti-n` | En curso |
| UNIDO | `SIN-FICHA-unido-global-matchmaking-platform-media-strategy` | En curso |
| WRI | `SIN-FICHA-wri-speed-videos` | En curso |

## Los que sí están vinculados: timeline vs horas

27 proyectos. El estado del timeline es `projects.status` (En curso, Pausado, Mantenimiento, Finalizado). El de horas es `hours_project_statuses` de cada etiqueta ya unida a ese proyecto (Activo, Terminado o vacío).

Horas no tiene Pausado ni Mantenimiento. Para esta lectura, En curso y Activo van juntos, y Finalizado y Terminado van juntos. El resto queda marcado.

### No coinciden (10)

| Cliente | Proyecto | Timeline | Horas |
| --- | --- | --- | --- |
| B&B | `SIN-FICHA-b-b-fractal-scrollys` | Finalizado | Activo (Bunge · FRACTAL) |
| B&B | `SIN-FICHA-b-b-web-institucional` | Finalizado | Activo (Bunge · Web Institucional). Otra etiqueta, «Web institucional», sin estado |
| BID RELAI | `SIN-FICHA-bid-relai-talleres` | Finalizado | Activo (BID · RELAI) |
| Natura | `Natura_Derechos_y_salud_de_la_mujer_2026-02` | Finalizado | Activo |
| Save The Children | `SIN-FICHA-save-the-children-child-atlas` | Finalizado | Activo (Child Atlas Mantenimiento) |
| UCD | Refugee Protection Index | Pausado | Activo |
| Capita | `Capita_Mantenimiento_2026-06` | Mantenimiento | Activo |
| GWL | `SIN-FICHA-gwl-web-mantenimiento-de-rutina` | Mantenimiento | Activo |
| Capita | `SIN-FICHA-capita-web-institucional-mejoras` | Mantenimiento | Terminado (Capita · Website), Activo (Openfields · Website) y sin estado (CIGI · Website) |
| ITM | CPI - Etapa 4 | En curso | Activo (CPI 2025, CPI Web) y Terminado (CPI Etapa 2) |

### Horas sin estado (5)

El timeline tiene estado. La etiqueta vinculada no tiene fila en `hours_project_statuses`.

| Cliente | Proyecto | Timeline | Etiqueta de horas |
| --- | --- | --- | --- |
| ACED | Web: mantenimiento de rutina | En curso | ACED · Mantenimiento 2026/2027, y también GWL · Mantenimiento 2026/2027 |
| BID BECAL | Evaluación y comunicación | En curso | BID · BECAL |
| Panorama Global | Diplomatica | En curso | FFP · Diplomática |
| Strong Start to Finish | Comms, Strategy & Content | En curso | Soapbox US · Strong Start |
| UNDP | `UNDP_Global-Dissability-Fund_2026-06` | En curso | UNDP · GDF - Global Disability Fund |

### Coinciden (12)

Timeline En curso y horas Activo, una sola etiqueta.

| Cliente | Proyecto | Etiqueta de horas |
| --- | --- | --- |
| B&B | Web institucional, Futurizaje y Fractal: Mantenimiento de rutina | Bunge · Futurizaje |
| BID INT | `SIN-FICHA-bid-int-ceo-summit-videos-y-animaciones` | BID · CEO Summit 2025/26 |
| DDS | IDAC Website Phase 2 (Unicef) | DDS · IDAC (UNICEF) |
| EITI | `EITI_Toolkit-Installation_2026-06` | EITI · Subnational Toolkit |
| FEMSA | `FEMSA_Fase-4-Estrategia-narrativa-Valor-Social-FEMSA_2026-05` | FEMSA · Valor Social 2025 |
| GWL | `SIN-FICHA-gwl-spotlight-clima` | GWL VI · Climate Spotlight |
| IDRC | `SIN-FICHA-idrc-reportes-foresight-y-knowledge` | IDRC · Foresight-Knowledge Reports |
| IFC | `IFC_Healthcare-Webisodes_2026-01` | IFC · Webisodes "Performance Improvement in Healthcare" |
| Pew | `SIN-FICHA-pew-funding-practices-lab-viz` | PEW · Funding Practice Lab |
| SEGIB | `SIN-FICHA-segib-web-legislaci-n-mujeres` | SEGIB · PVLEEMI |
| Tec de Monterrey | `SIN-FICHA-tec-de-monterrey-tec-salud-carga-de-contenido` | TecSalud · UX writing web |
| UNIDO | `UNIDO_Global-Matchmaking-Platform_2025-08` | UNIDO · Global Matchmaking Paltform GMP |

Ningún proyecto vinculado está Finalizado en el timeline y Terminado en horas.

## Plan

Parte del plan es agregar los proyectos internos de Sociopúblico dentro de los proyectos. Esos internos no se muestran en el timeline ni en la vista de workload (`/carga`).
