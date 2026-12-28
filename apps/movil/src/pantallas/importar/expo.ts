/** El archivo de movimientos desde el selector del sistema. Es lo único de esta pantalla que toca módulos nativos. */
import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import { borrarCopia } from '../estados-cuenta/expo';

/** Los bytes del archivo elegido, o `null` si se canceló. La copia de la caché se borra siempre. */
export async function elegirArchivoBanco(): Promise<Uint8Array | null> {
  const r = await DocumentPicker.getDocumentAsync({
    // Cada teléfono y cada banco le ponen otro tipo al CSV: se deja elegir y lo que no sirva se dice.
    type: '*/*',
    copyToCacheDirectory: true,
    multiple: false,
  });
  const uri = r.canceled ? undefined : r.assets[0]?.uri;
  if (!uri) return null;
  try {
    return await new File(uri).bytes();
  } finally {
    borrarCopia(uri);
  }
}
