import { listarPartidas, type PartidaDeclarada } from '../../servicios';
import { useVista } from '../../sesion/ProveedorSesion';
import { Boton } from '../../ui';
import { Fila, Grupo } from '../../ui/componentes/Lista';
import { SeccionAbierta } from '../navegacion/TituloSeccion';
import {
  APOYO_AGREGAR,
  apoyoPartida,
  BTN_AGREGAR,
  BTN_COMPARAR,
  caraDe,
  cifra,
  PISTA_AGREGAR,
  TITULO_DEBES,
  TITULO_SECCION,
  TITULO_TIENES,
} from './textos';

/** Cuentas › Bienes y créditos: lo que tienes y debes fuera de tus cuentas; cada uno se abre para cambiarlo. */
export function BienesYCreditos({
  alAbrir,
  alAgregar,
  alComparar,
}: {
  alAbrir: (partidaId: string) => void;
  alAgregar: () => void;
  alComparar?: () => void;
}) {
  const partidas = useVista(listarPartidas);
  const de = (clase: PartidaDeclarada['clase']) => partidas.filter((p) => p.clase === clase);
  const fila = (p: PartidaDeclarada) => {
    const { icono, familia } = caraDe(p.tipo);
    return (
      <Fila
        key={p.id}
        testID={`bien-${p.id}`}
        icono={icono}
        familia={familia}
        titulo={p.nombre}
        apoyo={apoyoPartida(p)}
        tonoApoyo={p.porActualizar ? 'acento' : 'secundario'}
        valor={cifra(p.monto)}
        tonoValor="normal"
        pista="Abre el detalle para cambiarlo o quitarlo"
        alPresionar={() => alAbrir(p.id)}
      />
    );
  };
  const tienes = de('activo');
  const debes = de('deuda');
  return (
    <SeccionAbierta titulo={TITULO_SECCION} testID="seccion-bienes">
      {partidas.length === 0 ? (
        <Grupo>
          <Fila
            testID="boton-agregar-bien"
            icono="casa"
            familia="casa"
            titulo={BTN_AGREGAR}
            apoyo={APOYO_AGREGAR}
            pista={PISTA_AGREGAR}
            alPresionar={alAgregar}
          />
        </Grupo>
      ) : (
        <>
          {tienes.length > 0 ? <Grupo titulo={TITULO_TIENES}>{tienes.map(fila)}</Grupo> : null}
          {debes.length > 0 ? (
            <Grupo titulo={TITULO_DEBES}>
              {debes.map(fila)}
              {alComparar ? (
                <Fila
                  key="comparar"
                  testID="boton-comparar-deudas"
                  icono="grafica"
                  familia="super"
                  titulo={BTN_COMPARAR}
                  alPresionar={alComparar}
                />
              ) : null}
            </Grupo>
          ) : null}
          <Boton
            testID="boton-agregar-bien"
            variante="texto"
            ancho="contenido"
            etiqueta={BTN_AGREGAR}
            pista={PISTA_AGREGAR}
            alPresionar={alAgregar}
          />
        </>
      )}
    </SeccionAbierta>
  );
}
