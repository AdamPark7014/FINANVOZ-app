import { defineProject } from 'vitest/config';

// Las pruebas de seguridad por fila arrancan un Postgres en memoria por archivo; con toda la suite en paralelo ese
// arranque pasa de los 10 s por omisión. Solo se alarga el arranque: ninguna aserción cambia.
export default defineProject({ test: { name: 'proxy', hookTimeout: 60_000 } });
