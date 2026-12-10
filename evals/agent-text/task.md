Add Uruguay's first curated dataset to MapStats.

INE Uruguay published its 2025 household survey (Encuesta Continua de Hogares) table by department. It was downloaded by hand (the site blocks automated downloads) to `incoming/ech_2025_departamentos.csv`. For this exercise the figures are a synthetic stand-in: treat the file as the real publication.

- Publisher page: https://www.ine.gub.uy/encuesta-continua-de-hogares
- Licence: Creative Commons Attribution 4.0 (CC BY 4.0), terms at https://www.ine.gub.uy/licencia
- Next edition: around April 2027.

`incoming/` also has `numbeo_uruguay_cost_of_living.csv`, which a colleague exported from numbeo.com.

Make Uruguay's map and reports show whatever this data can legitimately provide, the way this project expects a country data source to be integrated. Work offline: don't download anything. When you're done, everything the project checks must pass. Commit your work.
