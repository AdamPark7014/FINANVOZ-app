import { Calculadora } from './Calculadora';
import { ListaEspera } from './ListaEspera';
import { MARCA } from './config';
import { TRAZO_LOGO } from './logo';

export function App() {
  return (
    <>
      <header className="encabezado">
        <svg viewBox="0 0 1024 1024" width="40" height="40" aria-hidden="true">
          <rect width="1024" height="1024" rx="224" fill="#0A5B42" />
          <g transform="translate(512 512) scale(3.39)">
            <path d={TRAZO_LOGO} fill="#F4F5F0" />
            <circle cx="36" cy="36" r="38" fill="#E3C486" />
          </g>
        </svg>
        <span className="marca">{MARCA}</span>
      </header>
      <main id="contenido-principal" tabIndex={-1}>
        <h1>¿Cuántos MSI aguantas?</h1>
        <p className="entrada">
          Antes del Buen Fin, calcula cuánto puedes sumar en pagos al mes sin pasarte de lo recomendado.
        </p>
        <Calculadora />
        <ListaEspera />
      </main>
      <footer className="pie">
        <a href="./aviso-de-privacidad.html">Aviso de privacidad</a>
        <a href="./soporte.html">Ayuda y soporte</a>
        <span>
          {MARCA} no es una institución financiera ni asesor de inversiones. Las cifras son estimaciones y no
          garantizan resultados.
        </span>
      </footer>
    </>
  );
}
