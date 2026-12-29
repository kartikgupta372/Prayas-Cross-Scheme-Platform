# PRAYAS public visual reference inventory

**Repository use:** UI research and source traceability for the PRAYAS Scheme Intelligence prototype.  
**Checked:** 29 December 2026.  
**Primary source:** National Informatics Centre (NIC), Government of India, PRAYAS project page: https://www.nic.gov.in/project/prayas/

## Scope and limitations

The public NIC PRAYAS project page exposes the images listed below. The separate live service at https://prayas.nic.in/ was not readable through the public research session used for this work. Its authenticated interactive dashboards, tables, charts, maps and downloadable data were therefore not scraped or copied.

The assets are linked directly from the NIC-hosted public page. The prototype uses hotlinked previews and links to the originals; it does not make local copies of NIC-owned images. If the NIC CDN blocks third-party embedding, users can still open the source file from its link.

The NIC project page describes PRAYAS as consuming aggregated anonymous data from scheme IT systems through APIs and enabling analysis across sector, department, State, district and time. Do not infer individual or household beneficiary overlap from aggregate totals.

## Public NIC image assets

| # | Reference | Type | Original URL |
|---:|---|---|---|
| 1 | Journey of PRAYAS | Timeline PNG | https://cdnbbsr.s3waas.gov.in/s3dcf6070a4ab7f3afbfd2809173e0824b/uploads/2024/11/20241105127158177.png |
| 2 | Real-time performance management | Dashboard/performance PNG | https://cdnbbsr.s3waas.gov.in/s3dcf6070a4ab7f3afbfd2809173e0824b/uploads/2024/11/20241105196468978.png |
| 3 | Data transfer from departments through API | Process SVG | https://cdnbbsr.s3waas.gov.in/s3dcf6070a4ab7f3afbfd2809173e0824b/uploads/2025/01/20250129768367532.svg |
| 4 | Data quality check | Process SVG | https://cdnbbsr.s3waas.gov.in/s3dcf6070a4ab7f3afbfd2809173e0824b/uploads/2025/01/202501291941116927.svg |
| 5 | Analytics | Process SVG | https://cdnbbsr.s3waas.gov.in/s3dcf6070a4ab7f3afbfd2809173e0824b/uploads/2025/01/202501291208674295.svg |
| 6 | Data processing | Process SVG | https://cdnbbsr.s3waas.gov.in/s3dcf6070a4ab7f3afbfd2809173e0824b/uploads/2025/01/202501291743899022.svg |
| 7 | Visualization dashboard | Process SVG | https://cdnbbsr.s3waas.gov.in/s3dcf6070a4ab7f3afbfd2809173e0824b/uploads/2025/01/202501291968053689.svg |
| 8 | Access through Parichay | Process SVG | https://cdnbbsr.s3waas.gov.in/s3dcf6070a4ab7f3afbfd2809173e0824b/uploads/2025/01/202501291157399757.svg |
| 9 | Parichay authentication | Authentication PNG | https://cdnbbsr.s3waas.gov.in/s3dcf6070a4ab7f3afbfd2809173e0824b/uploads/2024/11/20241105923535068.png |
| 10 | Analyze scheme performance | Analyst-workflow PNG | https://cdnbbsr.s3waas.gov.in/s3dcf6070a4ab7f3afbfd2809173e0824b/uploads/2024/11/20241105283514168.png |

## Additional official references

- PRAYAS portal: https://prayas.nic.in/
- NIC PRAYAS project page: https://www.nic.gov.in/project/prayas/
- NIC Informatics article (April 2021): https://informatics.nic.in/uploads/pdfs/0647ac9d_23_26_eps_prayas_compressed.pdf

The Informatics PDF contains historical dashboard and workflow examples. The page-4 collage shows a state map and grouped bars for Deen Dayal Upadhyaya Grameen Kaushalya Yojana, a Beti Bachao Beti Padhao Sex Ratio at Birth indicator and state map, and a partially visible MGNREGA dashboard. Its scheme/KPI/department counts are a historical snapshot, not current portal counters.

The publicly indexed PRAYAS homepage showed 7 sectors, 61 ministries/departments, 197 schemes and 1,261 indicators when checked on 29 December 2026. Treat these as a time-stamped public reference, not static application constants.

## UI patterns extracted for the prototype

The project dashboard should retain or provide clear navigation for:
- Single-window KPI overview and scheme progress.
- Sector/ministry/department views.
- Thematic dashboards.
- State/UT and district leader/laggard comparisons.
- Geographical maps and drill-down where source granularity exists.
- Daily/monthly/quarterly/yearly time-series where supplied.
- Multi-dimensional comparisons across selected schemes, KPIs, states/UTs and periods.
- Data due and quality alerts.
- API ingestion, LGD geographic standardization and scheme/KPI onboarding.
- Secure access through an approved institutional identity provider.

The example dashboard in this repository is built from the existing synthetic API dataset. It is an editable UI pattern, not a pixel-perfect reproduction of a restricted PRAYAS dashboard.
