import ExpoModulesCore
import Foundation

/// La base vive en Documentos, que iOS copia al respaldo de iCloud y de la computadora. Va cifrada y su llave no sale
/// del teléfono, así que esa copia nunca abriría en otro: solo estorba y contradice el aviso de privacidad.
public class ProteccionIosModule: Module {
  public func definition() -> ModuleDefinition {
    Name("ProteccionIos")

    /// Marca la carpeta (y con ella todo lo que contiene) para que no entre en los respaldos.
    Function("excluirDeRespaldo") { (ruta: String) -> Bool in
      var carpeta = URL(fileURLWithPath: ruta, isDirectory: true)
      var valores = URLResourceValues()
      valores.isExcludedFromBackup = true
      try carpeta.setResourceValues(valores)
      return try carpeta.resourceValues(forKeys: [.isExcludedFromBackupKey]).isExcludedFromBackup ?? false
    }
  }
}
